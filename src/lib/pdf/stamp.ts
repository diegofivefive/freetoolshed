import { degrees, rgb, StandardFonts, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { isolatePage } from "./assemble";
import { getPageBox } from "./document";
import { displaySize, placeCentered, type PageBox, type Point } from "./geometry";
import {
  CAP_HEIGHT,
  pageNumberCenter,
  pageNumberText,
  parseHexColor,
  watermarkLayout,
  type PageNumberOptions,
  type WatermarkOptions,
} from "./stamp-layout";
import type { TextImage } from "./text-image";

/**
 * Writes text on pages. Text that Helvetica's built-in encoding can't show is
 * drawn by the browser and placed as a picture.
 */
export class TextStamper {
  private font: PDFFont | undefined;
  private images = new Map<string, { image: PDFImage; info: TextImage }>();
  private readonly ready = new WeakSet<PDFPage>();

  constructor(
    private readonly doc: PDFDocument,
    /** Swapped out in tests, where there is no canvas. */
    private readonly makeImage: (text: string, color: string) => Promise<TextImage>,
  ) {}

  private async helvetica(): Promise<PDFFont> {
    this.font ??= await this.doc.embedFont(StandardFonts.Helvetica);
    return this.font;
  }

  private async asset(text: string, color: string) {
    const font = await this.helvetica();
    try {
      font.encodeText(text);
      return { font, unitWidth: font.widthOfTextAtSize(text, 1) };
    } catch {
      const key = `${color} ${text}`;
      let entry = this.images.get(key);
      if (!entry) {
        const info = await this.makeImage(text, color);
        entry = { image: await this.doc.embedPng(info.png), info };
        this.images.set(key, entry);
      }
      return { ...entry, unitWidth: entry.info.width };
    }
  }

  async unitWidth(text: string, color: string): Promise<number> {
    return (await this.asset(text, color)).unitWidth;
  }

  /** Draw text whose capitals are centered on `center` (display coordinates). */
  async draw(
    page: PDFPage,
    box: PageBox,
    text: string,
    center: Point,
    { size, color, opacity = 1, tilt = 0 }: { size: number; color: string; opacity?: number; tilt?: number },
  ): Promise<void> {
    if (!text.trim()) return;
    if (!this.ready.has(page)) {
      isolatePage(page);
      this.ready.add(page);
    }
    const asset = await this.asset(text, color);
    if ("font" in asset) {
      const spot = placeCentered(box, center, { width: asset.unitWidth * size, height: CAP_HEIGHT * size }, tilt);
      const [r, g, b] = parseHexColor(color);
      page.drawText(text, {
        x: spot.x,
        y: spot.y,
        size,
        font: asset.font,
        color: rgb(r, g, b),
        opacity,
        rotate: degrees(spot.angle),
      });
      return;
    }
    const { info, image } = asset;
    // The image's middle sits a little off the middle of the capitals.
    const shift = (info.height / 2 - (info.baseline - CAP_HEIGHT / 2)) * size;
    const rad = (tilt * Math.PI) / 180;
    const spot = placeCentered(
      box,
      { x: center.x + shift * Math.sin(rad), y: center.y + shift * Math.cos(rad) },
      { width: info.width * size, height: info.height * size },
      tilt,
    );
    page.drawImage(image, {
      x: spot.x,
      y: spot.y,
      width: spot.width,
      height: spot.height,
      opacity,
      rotate: degrees(spot.angle),
    });
  }
}

export async function stampPages(
  pages: PDFPage[],
  stamper: TextStamper,
  { numbers, watermark }: { numbers?: PageNumberOptions; watermark?: WatermarkOptions },
): Promise<void> {
  for (const [i, page] of pages.entries()) {
    const box = getPageBox(page);
    const size = displaySize(box);
    if (watermark && watermark.text.trim()) {
      const text = watermark.text.trim();
      const layout = watermarkLayout(size, await stamper.unitWidth(text, watermark.color), watermark);
      await stamper.draw(page, box, text, { x: size.width / 2, y: size.height / 2 }, {
        size: layout.size,
        tilt: layout.tilt,
        color: watermark.color,
        opacity: watermark.opacity,
      });
    }
    const label = numbers ? pageNumberText(i, pages.length, numbers) : null;
    if (numbers && label) {
      const width = (await stamper.unitWidth(label, "#222222")) * numbers.size;
      await stamper.draw(page, box, label, pageNumberCenter(size, width, numbers), {
        size: numbers.size,
        color: "#222222",
      });
    }
  }
}

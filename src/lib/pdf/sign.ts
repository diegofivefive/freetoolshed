import { degrees, LineCapStyle, rgb, type PDFDocument, type PDFImage } from "pdf-lib";
import { isolatePage } from "./assemble";
import { getPageBox } from "./document";
import { displayToUser, placeRect } from "./geometry";
import { BASELINE, MARK_LINES, type SignItem } from "./sign-items";
import { TextStamper } from "./stamp";
import { CAP_HEIGHT, parseHexColor } from "./stamp-layout";
import type { TextImage } from "./text-image";

/** Write placed signatures, text and marks into the document. */
export async function applySignItems(
  doc: PDFDocument,
  items: SignItem[],
  makeImage: (text: string, color: string) => Promise<TextImage>,
): Promise<void> {
  const pages = doc.getPages();
  const isolated = new Set<number>();
  const images = new Map<string, PDFImage>();
  const stamper = new TextStamper(doc, makeImage);

  for (const item of items) {
    const page = pages[item.page - 1];
    if (!page) continue;
    if (!isolated.has(item.page)) {
      isolatePage(page);
      isolated.add(item.page);
    }
    const box = getPageBox(page);
    if (item.kind === "image") {
      let image = images.get(item.src);
      if (!image) {
        image = await doc.embedPng(item.src);
        images.set(item.src, image);
      }
      const spot = placeRect(box, item);
      page.drawImage(image, {
        x: spot.x,
        y: spot.y,
        width: spot.width,
        height: spot.height,
        rotate: degrees(spot.angle),
      });
    } else if (item.kind === "mark") {
      const [r, g, b] = parseHexColor(item.color);
      for (const [x1, y1, x2, y2] of MARK_LINES[item.mark]) {
        const at = (x: number, y: number) =>
          displayToUser(box, { x: item.x + x * item.width, y: item.y + y * item.height });
        page.drawLine({
          start: at(x1, y1),
          end: at(x2, y2),
          thickness: item.height * 0.12,
          color: rgb(r, g, b),
          lineCap: LineCapStyle.Round,
        });
      }
    } else if (item.text.trim()) {
      const text = item.text.replace(/\s+/g, " ");
      const width = (await stamper.unitWidth(text, item.color)) * item.size;
      await stamper.draw(
        page,
        box,
        text,
        { x: item.x + width / 2, y: item.y + (BASELINE - CAP_HEIGHT / 2) * item.size },
        { size: item.size, color: item.color },
      );
    }
  }
}

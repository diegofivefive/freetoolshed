import { degrees, PDFDocument, type PDFImage } from "pdf-lib";
import { saveDocument } from "./document";
import { placeCentered } from "./geometry";
import { exifTurn, layoutImage, turnedSize, type ImageLayoutOptions } from "./image-layout";
import { readJpegInfo, stripJpegMetadata } from "./jpeg";
import { canvasToBlob, freeCanvas } from "./view";

export interface PdfImageItem {
  file: File;
  /** Pixel size as the visitor sees it, before `turn`. */
  width: number;
  height: number;
  /** Extra clockwise rotation. */
  turn: number;
}

export type ImageQuality = "original" | "smaller";

/** Longest side of re-encoded images: about 200 dpi on a Letter page. */
const SMALLER_LONGEST = 2200;

/** Decode any image the browser can show, upright. */
export async function decodeImage(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

async function reencode(file: Blob, smaller: boolean): Promise<{ data: Uint8Array; type: "jpg" | "png" }> {
  const bitmap = await decodeImage(file);
  const scale = smaller ? Math.min(1, SMALLER_LONGEST / Math.max(bitmap.width, bitmap.height)) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new RangeError("Canvas is out of memory");
  ctx.imageSmoothingQuality = "high";
  // Paper is white, so transparent parts become white.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const photo = smaller || file.type !== "image/gif";
  const blob = await canvasToBlob(canvas, photo ? "image/jpeg" : "image/png", smaller ? 0.8 : 0.93);
  freeCanvas(canvas);
  return { data: new Uint8Array(await blob.arrayBuffer()), type: photo ? "jpg" : "png" };
}

/** Embed the picture. `turn` is the rotation still needed to make it upright. */
async function embed(doc: PDFDocument, file: File, quality: ImageQuality): Promise<{ image: PDFImage; turn: number }> {
  if (quality === "original") {
    const data = new Uint8Array(await file.arrayBuffer());
    try {
      const jpeg = readJpegInfo(data);
      const turn = jpeg ? exifTurn(jpeg.orientation) : null;
      if (jpeg && jpeg.bits === 8 && turn !== null) {
        return { image: await doc.embedJpg(stripJpegMetadata(data)), turn };
      }
      if (data[0] === 0x89 && data[1] === 0x50) return { image: await doc.embedPng(data), turn: 0 };
    } catch {
      // Unusual files are redrawn by the browser instead.
    }
  }
  const { data, type } = await reencode(file, quality === "smaller");
  return { image: type === "jpg" ? await doc.embedJpg(data) : await doc.embedPng(data), turn: 0 };
}

export async function imagesToPdf(
  items: PdfImageItem[],
  options: ImageLayoutOptions & { quality: ImageQuality },
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const [i, item] of items.entries()) {
    onProgress?.(i, items.length);
    const { image, turn } = await embed(doc, item.file, options.quality);
    const { page: size, rect } = layoutImage(turnedSize(item, item.turn), options);
    const page = doc.addPage([size.width, size.height]);
    const total = turn + item.turn;
    const spot = placeCentered(
      { x: 0, y: 0, ...size, rotate: 0 },
      { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
      turnedSize(rect, total),
      -total,
    );
    page.drawImage(image, {
      x: spot.x,
      y: spot.y,
      width: spot.width,
      height: spot.height,
      rotate: degrees(spot.angle),
    });
    // Embeds now, so the source bytes don't pile up in memory.
    await doc.flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  onProgress?.(items.length, items.length);
  return saveDocument(doc);
}

import { PDFDocument } from "pdf-lib";
import { shrinkDocument, type ImageSettings, type JpegEncoder, type Progress } from "./compress";
import { openForEditing, saveDocument } from "./document";
import { PdfError } from "./errors";
import { canvasToBlob, freeCanvas, openPdf } from "./view";

/** Browser side of the compressor: canvas encoding and page flattening. */

export type CompressMode =
  | { kind: "lossless" }
  | ({ kind: "images" } & ImageSettings)
  | ({ kind: "flatten" } & ImageSettings);

export interface CompressResult {
  /** Null when the result wasn't smaller than the original. */
  bytes: Uint8Array | null;
  size: number;
  imagesChanged: number;
}

const encodeWithCanvas: JpegEncoder = async (source, width, height, quality) => {
  let bitmap: CanvasImageSource & { width: number; height: number };
  let close = () => {};
  if ("jpeg" in source) {
    // Raw values are kept, because the PDF's own color space still applies.
    const decoded = await createImageBitmap(
      new Blob([source.jpeg as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }),
      { colorSpaceConversion: "none" },
    );
    bitmap = decoded;
    close = () => decoded.close();
  } else {
    const raw = document.createElement("canvas");
    raw.width = source.width;
    raw.height = source.height;
    raw.getContext("2d")?.putImageData(new ImageData(source.rgba, source.width, source.height), 0, 0);
    bitmap = raw;
    close = () => freeCanvas(raw);
  }

  // Halving step by step keeps fine lines that one big step would lose.
  let current = bitmap;
  const steps: HTMLCanvasElement[] = [];
  const draw = (w: number, h: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new RangeError("Canvas is out of memory");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(current, 0, 0, w, h);
    steps.push(canvas);
    current = canvas;
    return canvas;
  };
  try {
    while (current.width / 2 > width && current.height / 2 > height) {
      draw(Math.ceil(current.width / 2), Math.ceil(current.height / 2));
    }
    const blob = await canvasToBlob(draw(width, height), "image/jpeg", quality);
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    steps.forEach(freeCanvas);
    close();
  }
};

async function flatten(file: File, { dpi, quality }: ImageSettings, onProgress?: Progress): Promise<Uint8Array> {
  const view = await openPdf(file);
  try {
    const doc = await PDFDocument.create();
    const canvas = document.createElement("canvas");
    for (let n = 1; n <= view.pageCount; n++) {
      onProgress?.(n - 1, view.pageCount, `Page ${n} of ${view.pageCount}`);
      const size = await view.pageSize(n);
      // Posters would need canvases larger than browsers allow.
      const scale = Math.min(dpi / 72, 6000 / Math.max(size.width, size.height));
      await view.render(n, canvas, scale);
      const blob = await canvasToBlob(canvas, "image/jpeg", quality);
      const image = await doc.embedJpg(await blob.arrayBuffer());
      doc.addPage([size.width, size.height]).drawImage(image, { x: 0, y: 0, ...size });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    freeCanvas(canvas);
    return await saveDocument(doc);
  } finally {
    view.destroy();
  }
}

export async function compressPdf(file: File, mode: CompressMode, onProgress?: Progress): Promise<CompressResult> {
  let bytes: Uint8Array;
  let imagesChanged = 0;
  if (mode.kind === "flatten") {
    bytes = await flatten(file, mode, onProgress);
  } else {
    const doc = await openForEditing(file);
    const settings = mode.kind === "images" ? { ...mode, encode: encodeWithCanvas } : null;
    imagesChanged = (await shrinkDocument(doc, settings, onProgress)).images;
    bytes = await saveDocument(doc);
    // Never hand over a file that can't be opened again.
    const check = await PDFDocument.load(bytes, { updateMetadata: false, parseSpeed: 1500 }).catch(() => null);
    if (!check || check.getPageCount() !== doc.getPageCount()) throw new PdfError("damaged", file.name);
  }
  return { bytes: bytes.length < file.size ? bytes : null, size: bytes.length, imagesChanged };
}

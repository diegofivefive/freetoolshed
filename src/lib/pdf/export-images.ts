import { setJpegDpi, setPngDpi } from "./jpeg";
import { canvasToBlob, freeCanvas, type PdfView } from "./view";
import { canvasPixelLimit, safeDpi } from "./export-size";

/** PDF pages as image files. Browser only. */
export async function pageToImage(
  view: PdfView,
  page: number,
  { type, dpi, quality }: { type: "png" | "jpg"; dpi: number; quality: number },
): Promise<{ blob: Blob; dpi: number; width: number; height: number }> {
  const used = safeDpi(await view.pageSize(page), dpi, canvasPixelLimit());
  const canvas = document.createElement("canvas");
  try {
    await view.render(page, canvas, used / 72);
    const { width, height } = canvas;
    const mime = type === "png" ? "image/png" : "image/jpeg";
    const raw = new Uint8Array(await (await canvasToBlob(canvas, mime, quality)).arrayBuffer());
    const data = type === "png" ? setPngDpi(raw, used) : setJpegDpi(raw, used);
    return { blob: new Blob([data as Uint8Array<ArrayBuffer>], { type: mime }), dpi: used, width, height };
  } finally {
    freeCanvas(canvas);
  }
}

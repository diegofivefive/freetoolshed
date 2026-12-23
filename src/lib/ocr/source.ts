import { canvasToBlob, freeCanvas, openPdf, type PdfView } from "@/lib/pdf/view";
import { drawTurned, readingScale } from "./image";

/** About 220 dots per inch for a letter or A4 page. */
const PDF_LONGEST_SIDE = 2600;

export interface PagePicture {
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

/** An added file that can produce a picture of each page. */
export interface OcrSource {
  file: File;
  pageCount: number;
  isPdf: boolean;
  picture: (page: number, turns: number) => Promise<PagePicture>;
  close: () => void;
}

async function toPicture(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg"): Promise<PagePicture> {
  const { width, height } = canvas;
  const blob = await canvasToBlob(canvas, type, 0.92);
  freeCanvas(canvas);
  return { blob, url: URL.createObjectURL(blob), width, height };
}

function pdfSource(file: File, view: PdfView): OcrSource {
  return {
    file,
    pageCount: view.pageCount,
    isPdf: true,
    close: () => view.destroy(),
    picture: async (page, turns) => {
      const size = await view.pageSize(page);
      const canvas = document.createElement("canvas");
      await view.render(page, canvas, PDF_LONGEST_SIDE / Math.max(size.width, size.height));
      if (turns === 0) return toPicture(canvas, "image/png");
      const turned = drawTurned(canvas, canvas.width, canvas.height, turns);
      freeCanvas(canvas);
      return toPicture(turned, "image/png");
    },
  };
}

/** Throws an error worded for the visitor when the file can't be used. */
export async function openSource(file: File): Promise<OcrSource> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return pdfSource(file, await openPdf(file));
  const open = () => createImageBitmap(file);
  try {
    (await open()).close();
  } catch {
    throw new Error(
      `${file.name} couldn't be opened as a picture. It may be damaged, or a kind this browser doesn't support. Save it as PNG or JPG and add it again.`,
    );
  }
  return {
    file,
    pageCount: 1,
    isPdf: false,
    close: () => undefined,
    picture: async (_page, turns) => {
      const bitmap = await open();
      const scale = readingScale(bitmap.width, bitmap.height);
      const canvas = drawTurned(bitmap, bitmap.width * scale, bitmap.height * scale, turns);
      bitmap.close();
      return toPicture(canvas, file.type === "image/jpeg" ? "image/jpeg" : "image/png");
    },
  };
}

import type { PDFDocumentProxy } from "pdfjs-dist";

let ready: Promise<typeof import("pdfjs-dist")> | null = null;

/**
 * pdf.js on the main thread. Bundlers can't resolve its worker file, but it uses
 * globalThis.pdfjsWorker when that is set.
 */
function loadPdfjs() {
  ready ??= (async () => {
    // Used by pdf.js and still missing in some browsers.
    const proto = Map.prototype as unknown as { getOrInsertComputed?: unknown };
    proto.getOrInsertComputed ??= function <K, V>(this: Map<K, V>, key: K, compute: (key: K) => V): V {
      if (!this.has(key)) this.set(key, compute(key));
      return this.get(key) as V;
    };
    const worker = await import("pdfjs-dist/build/pdf.worker.mjs");
    (globalThis as Record<string, unknown>).pdfjsWorker = worker;
    return import("pdfjs-dist");
  })();
  return ready;
}

export interface RasterResult {
  pages: HTMLCanvasElement[];
  pageCount: number;
}

/** Draw the pages of a PDF to canvases, `width` device pixels wide. */
export async function rasterizePdf(
  data: ArrayBuffer,
  { width, maxPages, isCancelled = () => false }: { width: number; maxPages: number; isCancelled?: () => boolean },
): Promise<RasterResult | null> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data, verbosity: 0 });
  try {
    const pdf: PDFDocumentProxy = await task.promise;
    const pages: HTMLCanvasElement[] = [];
    for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++) {
      if (isCancelled()) return null;
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pages.push(canvas);
    }
    return isCancelled() ? null : { pages, pageCount: pdf.numPages };
  } finally {
    void task.destroy();
  }
}

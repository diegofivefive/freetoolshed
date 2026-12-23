import type { PDFDocumentProxy } from "pdfjs-dist";
import { PdfError } from "./errors";
import { displaySize, type PageBox, type Size } from "./geometry";

/** Reading and rendering PDFs with pdf.js. Browser only. */

type Pdfjs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<Pdfjs> | undefined;

/**
 * pdf.js runs on the main thread: the worker module is imported and handed to
 * pdf.js through globalThis, which avoids Worker creation problems in Next.js
 * bundles. The legacy build carries the polyfills that older browsers need.
 */
function loadPdfjs(): Promise<Pdfjs> {
  pdfjsPromise ??= (async () => {
    const worker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
    (globalThis as Record<string, unknown>).pdfjsWorker = worker;
    return (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as Pdfjs;
  })().catch((error) => {
    pdfjsPromise = undefined;
    throw error;
  });
  return pdfjsPromise;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new RangeError("Canvas is out of memory"))),
      type,
      quality,
    );
  });
}

/** Give the canvas memory back at once instead of waiting for garbage collection. */
export function freeCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

// Pages render one at a time, newest request first, so scrolling stays smooth.
const queue: { run: () => Promise<void>; signal?: AbortSignal }[] = [];
let busy = false;

async function pump() {
  if (busy) return;
  busy = true;
  for (let job = queue.pop(); job; job = queue.pop()) {
    if (job.signal?.aborted) continue;
    await job.run();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  busy = false;
}

function enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new DOMException("Skipped", "AbortError")), { once: true });
    queue.push({ run: () => task().then(resolve, reject), signal });
    void pump();
  });
}

const THUMB_SIZE = 360;
let nextId = 1;

/** An open PDF: page count, thumbnails and page rendering. Call destroy() when done. */
export class PdfView {
  readonly id = `pdf-${nextId++}`;
  /** Filled by openPdf when the file will be edited; one per page. */
  boxes: PageBox[] = [];
  /** True when the file carries a certificate-based signature. */
  signed = false;
  private thumbs = new Map<number, string>();
  private destroyed = false;

  constructor(
    readonly file: File,
    private readonly doc: PDFDocumentProxy,
  ) {}

  get pageCount(): number {
    return this.doc.numPages;
  }

  /** Page size in points as displayed, page numbers from 1. */
  async pageSize(page: number): Promise<Size> {
    const box = this.boxes[page - 1];
    if (box) return displaySize(box);
    const { width, height } = (await this.doc.getPage(page)).getViewport({ scale: 1 });
    return { width, height };
  }

  /** Render a page onto a canvas. Width and height are in pixels. */
  async render(page: number, canvas: HTMLCanvasElement, scale: number): Promise<void> {
    const proxy = await this.doc.getPage(page);
    const viewport = proxy.getViewport({ scale });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    await proxy.render({ canvas, viewport, background: "#ffffff" }).promise;
    proxy.cleanup();
  }

  /** Render in the shared queue, so on-screen pages don't compete. */
  renderQueued(page: number, canvas: HTMLCanvasElement, pixelWidth: number, signal: AbortSignal): Promise<void> {
    return enqueue(async () => {
      const proxy = await this.doc.getPage(page);
      const base = proxy.getViewport({ scale: 1 });
      await this.render(page, canvas, pixelWidth / base.width);
    }, signal);
  }

  /** Small preview as an object URL, kept until destroy(). */
  thumbnail(page: number, signal?: AbortSignal): Promise<string> {
    const cached = this.thumbs.get(page);
    if (cached) return Promise.resolve(cached);
    return enqueue(async () => {
      const again = this.thumbs.get(page);
      if (again) return again;
      const proxy = await this.doc.getPage(page);
      const base = proxy.getViewport({ scale: 1 });
      const canvas = document.createElement("canvas");
      try {
        await this.render(page, canvas, THUMB_SIZE / Math.max(base.width, base.height));
        const blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
        if (this.destroyed) throw new DOMException("Closed", "AbortError");
        const url = URL.createObjectURL(blob);
        this.thumbs.set(page, url);
        return url;
      } finally {
        freeCanvas(canvas);
      }
    }, signal);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const url of this.thumbs.values()) URL.revokeObjectURL(url);
    this.thumbs.clear();
    void this.doc.loadingTask.destroy();
  }
}

/**
 * Open a file for viewing. With `edit`, also check that it can be changed and
 * read its page boxes. Throws PdfError with a message for the visitor.
 */
export async function openPdf(
  file: File,
  { password, edit = false }: { password?: string; edit?: boolean } = {},
): Promise<PdfView> {
  const pdfjs = await loadPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  const { looksLikePdf } = await import("./sniff");
  if (!looksLikePdf(data)) throw new PdfError("not-pdf", file.name);

  // Only fetched for PDFs that need them: Asian fonts that aren't embedded and
  // JPEG 2000 or JBIG2 images. Copied to public/ by scripts/copy-pdfjs.mjs.
  const assets = `${window.location.origin}/pdfjs`;
  const task = pdfjs.getDocument({
    data,
    password,
    verbosity: 0,
    useWorkerFetch: false,
    cMapUrl: `${assets}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assets}/standard_fonts/`,
    wasmUrl: `${assets}/wasm/`,
  });
  let doc: PDFDocumentProxy;
  try {
    doc = await task.promise;
  } catch (error) {
    void task.destroy();
    if (error instanceof Error && error.name === "PasswordException") {
      throw new PdfError(password ? "wrong-password" : "password", file.name);
    }
    throw new PdfError("damaged", file.name);
  }

  const view = new PdfView(file, doc);
  if (doc.numPages === 0) {
    view.destroy();
    throw new PdfError("damaged", file.name);
  }
  if (edit) {
    try {
      const { inspectForEditing } = await import("./document");
      const info = await inspectForEditing(file);
      if (info.boxes.length !== doc.numPages) throw new PdfError("damaged", file.name);
      view.boxes = info.boxes;
      view.signed = info.signed;
    } catch (error) {
      view.destroy();
      throw error;
    }
  }
  return view;
}

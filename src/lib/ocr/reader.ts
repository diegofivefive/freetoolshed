import type { Block, PSM, Worker } from "tesseract.js";
import { tidyLine } from "./text";
import type { OcrResult, OcrWord } from "./types";

/** Tesseract's own structure, reduced to what the tool uses. */
export function toResult(blocks: Block[] | null, confidence: number, width: number, height: number): OcrResult {
  const paragraphs: string[][] = [];
  const words: OcrWord[] = [];
  for (const paragraph of (blocks ?? []).flatMap((block) => block.paragraphs)) {
    const lines: string[] = [];
    for (const line of paragraph.lines) {
      const text = tidyLine(line.text);
      if (!text) continue;
      lines.push(text);
      for (const word of line.words) {
        const { x0, y0, x1, y1 } = word.bbox;
        if (word.text.trim()) {
          words.push({
            text: word.text.trim(),
            confidence: word.confidence,
            box: [x0 / width, y0 / height, x1 / width, y1 / height],
          });
        }
      }
    }
    if (lines.length > 0) paragraphs.push(lines);
  }
  return { paragraphs, words, confidence: words.length > 0 ? confidence : 0 };
}

export interface ReadOptions {
  languages: string[];
  width: number;
  height: number;
  /** 0 to 1, or undefined while the reader itself is loading. */
  onProgress: (progress: number | undefined) => void;
  signal: AbortSignal;
}

/** Runs Tesseract in a worker, kept between pages while the languages stay the same. */
export class Reader {
  private worker: Promise<Worker> | null = null;
  private languages = "";
  private onProgress: ReadOptions["onProgress"] = () => undefined;

  private load(languages: string[]): Promise<Worker> {
    const key = languages.join("+");
    if (this.worker && this.languages === key) return this.worker;
    this.stop();
    this.languages = key;
    const worker = (async () => {
      // The browser build of tesseract.js only has a default export; other builds have named ones.
      const library = await import("tesseract.js");
      const { createWorker } = library.default ?? library;
      const created = await createWorker(languages, 1, {
        logger: ({ status, progress }) => {
          if (status === "recognizing text") this.onProgress(progress);
        },
        errorHandler: () => undefined,
      });
      // 3: find columns and blocks automatically. Without a resolution it prints a guess for every page.
      await created.setParameters({ tessedit_pageseg_mode: "3" as PSM, user_defined_dpi: "300" });
      return created;
    })();
    this.worker = worker;
    worker.catch(() => {
      if (this.worker === worker) this.worker = null;
    });
    return worker;
  }

  async read(picture: Blob, options: ReadOptions): Promise<{ result: OcrResult; textPdf: Uint8Array | null }> {
    const { signal } = options;
    signal.throwIfAborted();
    const stopped = new Promise<never>((_, reject) => {
      signal.addEventListener(
        "abort",
        () => {
          this.stop();
          reject(signal.reason);
        },
        { once: true },
      );
    });
    this.onProgress = options.onProgress;
    options.onProgress(undefined);
    const work = async () => {
      let worker: Worker;
      try {
        worker = await this.load(options.languages);
      } catch {
        throw new Error("The text reader couldn't be downloaded. Check your internet connection and try again.");
      }
      const { data } = await worker.recognize(
        picture,
        { pdfTextOnly: true, pdfTitle: "" },
        { text: false, blocks: true, pdf: true },
      );
      const page = data as typeof data & { pdf: number[] | null };
      return {
        result: toResult(page.blocks, page.confidence, options.width, options.height),
        textPdf: page.pdf ? new Uint8Array(page.pdf) : null,
      };
    };
    return Promise.race([work(), stopped]);
  }

  stop(): void {
    this.worker?.then((worker) => worker.terminate()).catch(() => undefined);
    this.worker = null;
  }
}

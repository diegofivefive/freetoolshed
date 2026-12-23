"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { MAX_PDF_PAGES } from "@/lib/ocr/constants";
import { preparePicture } from "@/lib/ocr/image";
import { newPage, pagesReducer } from "@/lib/ocr/pages";
import { Reader } from "@/lib/ocr/reader";
import { openSource, type OcrSource, type PagePicture } from "@/lib/ocr/source";
import type { ImageFilters, OcrPage } from "@/lib/ocr/types";

export interface ReadSettings {
  languages: string[];
  filters: ImageFilters;
}

/** Changes when a page would be read differently. */
export function settingsKey(settings: ReadSettings, page: Pick<OcrPage, "turns">): string {
  return JSON.stringify([settings, page.turns]);
}

/** Things that aren't state: open files, page pictures and the reader. */
class OcrFiles {
  readonly sources = new Map<string, OcrSource>();
  readonly reader = new Reader();
  readonly textLayers = new Map<string, Uint8Array>();
  private pictures = new Map<string, { turns: number; picture: Promise<PagePicture> }>();
  job: { id: string; abort: AbortController } | null = null;
  added = 0;

  picture(page: OcrPage): Promise<PagePicture> {
    const cached = this.pictures.get(page.id);
    if (cached?.turns === page.turns) return cached.picture;
    this.dropPicture(page.id);
    const source = this.sources.get(page.fileId);
    const picture = source ? source.picture(page.number, page.turns) : Promise.reject(new Error("This file was removed."));
    picture.catch(() => this.pictures.delete(page.id));
    this.pictures.set(page.id, { turns: page.turns, picture });
    return picture;
  }

  private dropPicture(id: string) {
    this.pictures.get(id)?.picture.then(
      ({ url }) => URL.revokeObjectURL(url),
      () => undefined,
    );
    this.pictures.delete(id);
  }

  remove(pages: OcrPage[]) {
    for (const page of pages) {
      if (this.job?.id === page.id) this.job.abort.abort();
      this.dropPicture(page.id);
      this.textLayers.delete(page.id);
      this.sources.get(page.fileId)?.close();
      this.sources.delete(page.fileId);
    }
  }

  close() {
    this.job?.abort.abort();
    this.reader.stop();
    for (const id of [...this.pictures.keys()]) this.dropPicture(id);
    for (const source of this.sources.values()) source.close();
    this.sources.clear();
  }
}

/** The list of pages and the queue that reads them one after the other. */
export function useOcr(settings: ReadSettings) {
  const [pages, dispatch] = useReducer(pagesReducer, []);
  const [files] = useState(() => new OcrFiles());
  const [opening, setOpening] = useState(0);
  const [loadingReader, setLoadingReader] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [finished, setFinished] = useState(0);

  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });
  useEffect(() => () => files.close(), [files]);

  useEffect(() => {
    const next = pages.find((page) => page.status === "waiting");
    if (!next || files.job) return;
    const abort = new AbortController();
    files.job = { id: next.id, abort };
    const { id } = next;

    const run = async () => {
      const using = settingsRef.current;
      dispatch({ type: "start", id });
      try {
        const picture = await files.picture(next);
        abort.signal.throwIfAborted();
        dispatch({ type: "image", id, image: { url: picture.url, width: picture.width, height: picture.height } });
        const { result, textPdf } = await files.reader.read(await preparePicture(picture.blob, using.filters), {
          languages: using.languages,
          width: picture.width,
          height: picture.height,
          signal: abort.signal,
          onProgress: (progress) => {
            if (abort.signal.aborted) return;
            setLoadingReader(progress === undefined);
            if (progress !== undefined) dispatch({ type: "progress", id, progress });
          },
        });
        if (textPdf) files.textLayers.set(id, textPdf);
        dispatch({ type: "result", id, result, readWith: settingsKey(using, next) });
      } catch (error) {
        if (!abort.signal.aborted) {
          dispatch({ type: "fail", id, error: error instanceof Error ? error.message : "This page couldn't be read." });
        }
      } finally {
        files.job = null;
        setLoadingReader(false);
        // Look for the next page, also when this one was stopped.
        setFinished((count) => count + 1);
      }
    };
    void run();
  }, [pages, files, finished]);

  const add = async (list: File[]) => {
    setProblems([]);
    setOpening((count) => count + list.length);
    for (const file of list) {
      try {
        const source = await openSource(file);
        const fileId = `file-${++files.added}`;
        files.sources.set(fileId, source);
        const count = Math.min(source.pageCount, MAX_PDF_PAGES);
        if (count < source.pageCount) {
          setProblems((now) => [
            ...now,
            `Only the first ${MAX_PDF_PAGES} of ${source.pageCount} pages of ${file.name} were added. Split the PDF to read the rest.`,
          ]);
        }
        dispatch({ type: "add", pages: Array.from({ length: count }, (_, i) => newPage(fileId, file.name, i + 1)) });
      } catch (error) {
        const text = error instanceof Error ? error.message : `${file.name} couldn't be opened.`;
        setProblems((now) => [...now, text]);
      } finally {
        setOpening((count) => count - 1);
      }
    }
  };

  /** Make sure a page that hasn't been read yet can be looked at. */
  const show = (page: OcrPage) => {
    if (page.image) return;
    files.picture(page).then(
      ({ url, width, height }) => dispatch({ type: "image", id: page.id, image: { url, width, height } }),
      () => undefined,
    );
  };

  return {
    pages,
    files,
    opening: opening > 0,
    loadingReader,
    problems,
    add,
    show,
    dismissProblems: () => setProblems([]),
    read: (ids: string[]) => dispatch({ type: "queue", ids }),
    edit: (id: string, text: string | null) => dispatch({ type: "edit", id, text }),
    turn: (page: OcrPage, by: number) => {
      if (files.job?.id === page.id) files.job.abort.abort();
      dispatch({ type: "turn", id: page.id, by });
    },
    cancel: () => {
      files.job?.abort.abort();
      dispatch({ type: "cancel" });
    },
    removeFile: (fileId: string) => {
      files.remove(pages.filter((page) => page.fileId === fileId));
      dispatch({ type: "removeFile", fileId });
    },
    clear: () => {
      files.remove(pages);
      dispatch({ type: "clear" });
      setProblems([]);
    },
  };
}

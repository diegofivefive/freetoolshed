import type { OcrPage, OcrResult } from "./types";

export type PagesAction =
  | { type: "add"; pages: OcrPage[] }
  | { type: "removeFile"; fileId: string }
  | { type: "clear" }
  | { type: "image"; id: string; image: OcrPage["image"] }
  | { type: "start"; id: string }
  | { type: "progress"; id: string; progress: number }
  | { type: "result"; id: string; result: OcrResult; readWith: string }
  | { type: "fail"; id: string; error: string }
  | { type: "turn"; id: string; by: number }
  | { type: "queue"; ids: string[] }
  | { type: "cancel" }
  | { type: "edit"; id: string; text: string | null };

export function newPage(fileId: string, fileName: string, number: number): OcrPage {
  return {
    id: `${fileId}-${number}`,
    fileId,
    fileName,
    number,
    turns: 0,
    status: "waiting",
    progress: 0,
    result: null,
    edited: null,
    readWith: null,
    error: null,
    image: null,
  };
}

export function pagesReducer(pages: OcrPage[], action: PagesAction): OcrPage[] {
  const change = (id: string, patch: (page: OcrPage) => Partial<OcrPage>) =>
    pages.map((page) => (page.id === id ? { ...page, ...patch(page) } : page));

  switch (action.type) {
    case "add":
      return [...pages, ...action.pages];
    case "removeFile":
      return pages.filter((page) => page.fileId !== action.fileId);
    case "clear":
      return [];
    case "image":
      return change(action.id, () => ({ image: action.image }));
    case "start":
      return change(action.id, () => ({ status: "reading", progress: 0, error: null }));
    case "progress":
      return change(action.id, () => ({ progress: action.progress }));
    case "result":
      // A late result for a page that was turned or cancelled in the meantime is dropped.
      return change(action.id, (page) =>
        page.status === "reading"
          ? { status: "done", result: action.result, readWith: action.readWith, edited: null, error: null }
          : {},
      );
    case "fail":
      return change(action.id, () => ({ status: "error", error: action.error }));
    case "turn":
      return change(action.id, (page) => ({
        turns: (page.turns + action.by + 4) % 4,
        image: null,
        progress: 0,
        error: null,
        // Reading again would replace the visitor's corrections, so that waits until they ask.
        status: page.edited === null ? "waiting" : "done",
      }));
    case "queue":
      return pages.map((page) =>
        action.ids.includes(page.id) && page.status !== "reading" ? { ...page, status: "waiting", error: null } : page,
      );
    case "cancel":
      return pages.map((page) =>
        page.status === "waiting" || page.status === "reading"
          ? { ...page, status: page.result ? "done" : "idle" }
          : page,
      );
    case "edit":
      return change(action.id, () => ({ edited: action.text }));
  }
}

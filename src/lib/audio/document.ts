import { clipDuration, clipLength } from "./clip";
import type { Clip, EditorDoc, HistoryEntry, Region } from "./types";

const MAX_STEPS = 50;
/** Undo steps are full copies of the audio, so cap them by memory too (about 1 GB). */
const MAX_SAMPLES = 250_000_000;

export type DocAction =
  | { type: "open"; name: string; clip: Clip }
  | { type: "close" }
  | { type: "edit"; clip: Clip; label: string; selection: Region | null; cursor: number }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "select"; selection: Region | null }
  | { type: "cursor"; time: number }
  | { type: "saved" };

export function limitHistory(entries: HistoryEntry[], maxSamples = MAX_SAMPLES): HistoryEntry[] {
  const kept: HistoryEntry[] = [];
  let total = 0;
  for (const entry of entries.slice(-MAX_STEPS).reverse()) {
    total += clipLength(entry.clip) * entry.clip.channels.length;
    // Always keep the latest step, however big it is.
    if (kept.length > 0 && total > maxSamples) break;
    kept.unshift(entry);
  }
  return kept;
}

function within(doc: EditorDoc): EditorDoc {
  const duration = clipDuration(doc.clip);
  const { selection } = doc;
  const end = selection ? Math.min(selection.end, duration) : 0;
  return {
    ...doc,
    cursor: Math.min(Math.max(0, doc.cursor), duration),
    selection: selection && end - selection.start > 0.001 ? { start: Math.max(0, selection.start), end } : null,
  };
}

export function docReducer(doc: EditorDoc | null, action: DocAction): EditorDoc | null {
  if (action.type === "open") {
    return { name: action.name, clip: action.clip, selection: null, cursor: 0, undo: [], redo: [], dirty: false };
  }
  if (!doc || action.type === "close") return null;
  switch (action.type) {
    case "edit":
      return within({
        ...doc,
        clip: action.clip,
        selection: action.selection,
        cursor: action.cursor,
        undo: limitHistory([...doc.undo, { clip: doc.clip, label: action.label }]),
        redo: [],
        dirty: true,
      });
    case "undo": {
      const entry = doc.undo.at(-1);
      if (!entry) return doc;
      return within({
        ...doc,
        clip: entry.clip,
        undo: doc.undo.slice(0, -1),
        redo: [...doc.redo, { clip: doc.clip, label: entry.label }],
        dirty: true,
      });
    }
    case "redo": {
      const entry = doc.redo.at(-1);
      if (!entry) return doc;
      return within({
        ...doc,
        clip: entry.clip,
        redo: doc.redo.slice(0, -1),
        undo: [...doc.undo, { clip: doc.clip, label: entry.label }],
        dirty: true,
      });
    }
    case "select":
      return within({ ...doc, selection: action.selection });
    case "cursor":
      return within({ ...doc, cursor: action.time });
    case "saved":
      return { ...doc, dirty: false };
  }
}

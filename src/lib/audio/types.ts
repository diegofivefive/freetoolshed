export type ExportFormat = "mp3" | "wav" | "ogg" | "m4a" | "flac";

/** Decoded audio. Treated as read-only: every edit returns a new clip. */
export interface Clip {
  channels: Float32Array<ArrayBuffer>[];
  sampleRate: number;
}

/** A stretch of time, in seconds. */
export interface Region {
  start: number;
  end: number;
}

export interface HistoryEntry {
  clip: Clip;
  /** What the step did, e.g. "Trim". */
  label: string;
}

export interface EditorDoc {
  name: string;
  clip: Clip;
  selection: Region | null;
  cursor: number;
  undo: HistoryEntry[];
  redo: HistoryEntry[];
  /** Changes since the last download. */
  dirty: boolean;
}

export interface AudioPrefs {
  exportFormat: ExportFormat;
  exportBitrate: number;
}

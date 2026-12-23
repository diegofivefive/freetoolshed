import type { LANGUAGES } from "./constants";

export type ExportFormat = "txt" | "docx" | "pdf";

export type OcrLanguage = keyof typeof LANGUAGES;

/** Adjustments to the picture before it is read. The original is never changed. */
export interface ImageFilters {
  /** 0 to 200, 100 is unchanged. */
  brightness: number;
  /** 0 to 200, 100 is unchanged. */
  contrast: number;
  /** 1 to 255 turns the picture black and white at that level. 0 is off. */
  threshold: number;
}

export interface OcrWord {
  text: string;
  /** 0 to 100. */
  confidence: number;
  /** Left, top, right and bottom as fractions of the page. */
  box: [number, number, number, number];
}

export interface OcrResult {
  /** Paragraphs, each a list of lines as printed. */
  paragraphs: string[][];
  words: OcrWord[];
  /** 0 to 100. */
  confidence: number;
}

/** idle: not read, e.g. after cancelling. */
export type PageStatus = "idle" | "waiting" | "reading" | "done" | "error";

export interface OcrPage {
  id: string;
  fileId: string;
  fileName: string;
  /** Page number in its file, from 1. */
  number: number;
  /** Clockwise quarter turns made by the visitor. */
  turns: number;
  status: PageStatus;
  /** 0 to 1 while reading. */
  progress: number;
  result: OcrResult | null;
  /** Text typed by the visitor, which replaces the result. */
  edited: string | null;
  /** The settings the result was read with. */
  readWith: string | null;
  error: string | null;
  image: { url: string; width: number; height: number } | null;
}

export interface OcrPrefs {
  language: OcrLanguage;
  /** Another language that also appears in the text. */
  secondLanguage: OcrLanguage | "none";
  exportFormat: ExportFormat;
  keepLines: boolean;
}

import { EXPORT_FORMATS, LANGUAGES } from "./constants";
import type { ExportFormat, OcrLanguage, OcrPrefs } from "./types";

const STORAGE_KEY = "freetoolshed:ocr-scanner:prefs";

const DEFAULTS: OcrPrefs = {
  language: "eng",
  secondLanguage: "none",
  exportFormat: "txt",
  keepLines: false,
};

const isLanguage = (value: unknown): value is OcrLanguage =>
  typeof value === "string" && Object.hasOwn(LANGUAGES, value);

const isFormat = (value: unknown): value is ExportFormat => EXPORT_FORMATS.some((format) => format.value === value);

export function readPrefs(raw: string | null): OcrPrefs {
  if (!raw) return DEFAULTS;
  try {
    const saved = JSON.parse(raw) as Record<keyof OcrPrefs, unknown> | null;
    return {
      language: isLanguage(saved?.language) ? saved.language : DEFAULTS.language,
      secondLanguage: isLanguage(saved?.secondLanguage) ? saved.secondLanguage : DEFAULTS.secondLanguage,
      exportFormat: isFormat(saved?.exportFormat) ? saved.exportFormat : DEFAULTS.exportFormat,
      keepLines: saved?.keepLines === true,
    };
  } catch {
    return DEFAULTS;
  }
}

export function loadPrefs(): OcrPrefs {
  try {
    return readPrefs(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULTS;
  }
}

export function savePrefs(prefs: OcrPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage is full or blocked; the choice just isn't remembered.
  }
}

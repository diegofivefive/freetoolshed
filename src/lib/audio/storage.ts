import { BITRATES, EXPORT_FORMATS } from "./constants";
import type { AudioPrefs } from "./types";

const STORAGE_KEY = "freetoolshed:audio-editor:prefs";
const DEFAULTS: AudioPrefs = { exportFormat: "mp3", exportBitrate: 192 };

export function readPrefs(raw: string | null): AudioPrefs {
  try {
    const saved = JSON.parse(raw ?? "{}") as Partial<Record<keyof AudioPrefs, unknown>> | null;
    return {
      exportFormat: EXPORT_FORMATS.find((format) => format.value === saved?.exportFormat)?.value ?? DEFAULTS.exportFormat,
      exportBitrate: BITRATES.find((rate) => rate === saved?.exportBitrate) ?? DEFAULTS.exportBitrate,
    };
  } catch {
    return DEFAULTS;
  }
}

export function loadPrefs(): AudioPrefs {
  try {
    return readPrefs(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULTS;
  }
}

export function savePrefs(prefs: AudioPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage is full or blocked; the settings just won't be remembered.
  }
}

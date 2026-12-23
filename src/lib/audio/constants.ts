import type { ExportFormat } from "./types";

export const IMPORT_ACCEPT = ".mp3,.wav,.ogg,.opus,.m4a,.aac,.flac,.webm,.mp4,audio/*";
export const MAX_FILE_MB = 500;

export const EXPORT_FORMATS: { value: ExportFormat; label: string; hint: string }[] = [
  { value: "mp3", label: "MP3", hint: "Plays everywhere." },
  { value: "wav", label: "WAV", hint: "No quality loss, large. 16-bit." },
  { value: "m4a", label: "M4A (AAC)", hint: "Good quality at small sizes. Apple devices and most players." },
  { value: "ogg", label: "OGG Vorbis", hint: "Open format for games and Linux." },
  { value: "flac", label: "FLAC", hint: "No quality loss, about half the size of WAV. 16-bit." },
];

export const BITRATES = [96, 128, 192, 256, 320] as const;
export const isLossless = (format: ExportFormat) => format === "wav" || format === "flac";
/** These load the 31 MB converter the first time. */
export const needsConverter = (format: ExportFormat) => format === "m4a" || format === "ogg" || format === "flac";

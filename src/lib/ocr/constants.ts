import type { ExportFormat, ImageFilters } from "./types";

/** Tesseract language codes. The names are what the visitor sees. */
export const LANGUAGES = {
  ara: "Arabic",
  ben: "Bengali",
  bul: "Bulgarian",
  cat: "Catalan",
  chi_sim: "Chinese (Simplified)",
  chi_tra: "Chinese (Traditional)",
  hrv: "Croatian",
  ces: "Czech",
  dan: "Danish",
  nld: "Dutch",
  eng: "English",
  est: "Estonian",
  fin: "Finnish",
  fra: "French",
  deu: "German",
  ell: "Greek",
  heb: "Hebrew",
  hin: "Hindi",
  hun: "Hungarian",
  ind: "Indonesian",
  ita: "Italian",
  jpn: "Japanese",
  kor: "Korean",
  lat: "Latin",
  lav: "Latvian",
  lit: "Lithuanian",
  nor: "Norwegian",
  fas: "Persian",
  pol: "Polish",
  por: "Portuguese",
  ron: "Romanian",
  rus: "Russian",
  srp: "Serbian (Cyrillic)",
  slk: "Slovak",
  slv: "Slovenian",
  spa: "Spanish",
  swe: "Swedish",
  tam: "Tamil",
  tha: "Thai",
  tur: "Turkish",
  ukr: "Ukrainian",
  urd: "Urdu",
  vie: "Vietnamese",
} as const;

export const EXPORT_FORMATS: { value: ExportFormat; label: string; hint: string }[] = [
  { value: "txt", label: "Text", hint: "Plain text with your corrections." },
  { value: "docx", label: "Word", hint: "A Word document with your corrections. Each page starts on a new page." },
  {
    value: "pdf",
    label: "PDF",
    hint: "The original pages with invisible text on top, so you can search and copy. It holds the text as it was read, without your corrections.",
  },
];

/** TIFF is missing on purpose: Chrome and Firefox can't open it. */
export const INPUT_ACCEPT = ".png,.jpg,.jpeg,.webp,.bmp,.gif,.avif,.pdf";
export const MAX_FILE_SIZE_MB = 100;
/** Per PDF, to protect the browser's memory. */
export const MAX_PDF_PAGES = 100;

/** Words below this confidence are marked for checking. */
export const UNSURE_BELOW = 75;

export const DEFAULT_FILTERS: ImageFilters = { brightness: 100, contrast: 100, threshold: 0 };

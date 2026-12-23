/** Paper sizes shared by the document tools (invoice, pay stub, resume). */

export type PaperSize = "letter" | "a4";

export const PAPER_OPTIONS: { label: string; value: PaperSize }[] = [
  { label: "US Letter (8.5 × 11 in)", value: "letter" },
  { label: "A4 (210 × 297 mm)", value: "a4" },
];

/** Countries where Letter is the everyday paper size. */
const LETTER_REGIONS = new Set(["US", "CA", "MX", "PH", "PR", "CO", "CL", "VE", "GT", "CR", "PA", "DO"]);

/** "en-US" becomes "US". Undefined when the locale names no country. */
export function localeRegion(locale?: string): string | undefined {
  const value = locale ?? (typeof navigator === "undefined" ? undefined : navigator.language);
  if (!value) return undefined;
  try {
    return new Intl.Locale(value).region;
  } catch {
    return undefined;
  }
}

/** Letter for US dollars or a Letter-paper country, A4 everywhere else. */
export function defaultPaperSize(currency?: string, locale?: string): PaperSize {
  if (currency === "USD") return "letter";
  const region = localeRegion(locale);
  return region && LETTER_REGIONS.has(region) ? "letter" : "a4";
}

export function isPaperSize(value: unknown): value is PaperSize {
  return value === "letter" || value === "a4";
}

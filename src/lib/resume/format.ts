import type { ResumeDateFormat } from "./types";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Dates are kept as "2024-03", or "2024" without a month. Anything else was typed
 * by hand and is printed as it is.
 */
export function formatResumeDate(value: string, format: ResumeDateFormat): string {
  const text = value.trim();
  // A month picked before its year isn't a date yet.
  if (/^-\d{2}$/.test(text)) return "";
  const match = /^(\d{1,4})(?:-(\d{1,2}))?(?:-\d{1,2})?$/.exec(text);
  if (!match) return text;
  const [, year, monthText] = match;
  const month = Number(monthText);
  if (format === "YYYY" || !(month >= 1 && month <= 12)) return year;
  return format === "MM/YYYY" ? `${String(month).padStart(2, "0")}/${year}` : `${MONTHS[month - 1]} ${year}`;
}

export function formatDateRange(start: string, end: string, isCurrent: boolean, format: ResumeDateFormat): string {
  const from = formatResumeDate(start, format);
  const to = isCurrent ? "Present" : formatResumeDate(end, format);
  if (from && to && from !== to) return `${from} – ${to}`;
  return from || to;
}

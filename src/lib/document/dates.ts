/** Calendar dates as "YYYY-MM-DD" strings, with no time zone surprises. */

const pad = (n: number) => String(n).padStart(2, "0");

/** Today in the visitor's own time zone. */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toUtc(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function addDays(iso: string, days: number): string {
  const date = toUtc(iso);
  if (!date || !Number.isFinite(days)) return iso;
  date.setUTCDate(date.getUTCDate() + Math.round(days));
  return date.toISOString().slice(0, 10);
}

/** Same day next month, or the last day when that month is shorter. */
export function addMonths(iso: string, months: number): string {
  const date = toUtc(iso);
  if (!date) return iso;
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number | null {
  const a = toUtc(from);
  const b = toUtc(to);
  return a && b ? Math.round((b.getTime() - a.getTime()) / 86_400_000) : null;
}

export type DateStyle = "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD" | "Month D, YYYY";

/** Empty or broken dates print as nothing instead of "Invalid Date". */
export function formatISODate(iso: string, style: DateStyle): string {
  const date = toUtc(iso);
  if (!date) return "";
  const [y, m, d] = iso.split("-");
  switch (style) {
    case "MM/DD/YYYY":
      return `${m}/${d}/${y}`;
    case "DD/MM/YYYY":
      return `${d}/${m}/${y}`;
    case "YYYY-MM-DD":
      return iso;
    default:
      return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      }).format(date);
  }
}

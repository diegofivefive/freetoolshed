export type TimeUnit = "s" | "ms" | "us" | "ns";

export const UNIT_NAMES: Record<TimeUnit, string> = {
  s: "seconds",
  ms: "milliseconds",
  us: "microseconds",
  ns: "nanoseconds",
};

const PER_MS: Record<TimeUnit, number> = { s: 0.001, ms: 1, us: 1000, ns: 1_000_000 };
/** The range of dates JavaScript can hold. */
const MAX_TIME = 8.64e15;

/** Guess the unit from the size: today is 10 digits in seconds and 13 in milliseconds. */
export function detectUnit(value: number): TimeUnit {
  const size = Math.abs(value);
  if (size < 1e11) return "s";
  if (size < 1e14) return "ms";
  if (size < 1e17) return "us";
  return "ns";
}

export function parseTimestamp(input: string, unit: TimeUnit | "auto"): { time: number; unit: TimeUnit } {
  const text = input.trim().replace(/[,_\s]/g, "");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) throw new Error("A timestamp is a number, such as 1735689600.");
  const value = Number(text);
  const used = unit === "auto" ? detectUnit(value) : unit;
  const time = Math.round(value / PER_MS[used]);
  if (Math.abs(time) > MAX_TIME) throw new Error(`That is too large for a date in ${UNIT_NAMES[used]}. Choose a smaller unit.`);
  return { time, unit: used };
}

const partsCache = new Map<string, Intl.DateTimeFormat>();

/** Minutes a zone is ahead of UTC at a moment. */
export function zoneOffset(time: number, zone: string): number {
  let format = partsCache.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      calendar: "gregory",
      hourCycle: "h23",
      era: "short",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    partsCache.set(zone, format);
  }
  const parts = Object.fromEntries(format.formatToParts(time).map((part) => [part.type, part.value]));
  const year = parts.era === "BC" ? 1 - Number(parts.year) : Number(parts.year);
  const local = new Date(0);
  local.setUTCFullYear(year, Number(parts.month) - 1, Number(parts.day));
  local.setUTCHours(Number(parts.hour), Number(parts.minute), Number(parts.second));
  return (local.getTime() - Math.floor(time / 1000) * 1000) / 60_000;
}

/** "+05:30" */
export function offsetText(minutes: number): string {
  const size = Math.abs(Math.round(minutes));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${minutes < 0 ? "-" : "+"}${pad(Math.floor(size / 60))}:${pad(size % 60)}`;
}

/** ISO 8601 with the zone's own offset. */
export function isoInZone(time: number, zone: string): string {
  const offset = zoneOffset(time, zone);
  const local = new Date(time + offset * 60_000).toISOString().replace("Z", "");
  const trimmed = local.replace(/\.000$/, "");
  return zone === "UTC" ? `${trimmed}Z` : trimmed + offsetText(offset);
}

export interface ZonedTime {
  time: number;
  note: "skipped" | "repeated" | null;
}

/**
 * The moment a clock in `zone` shows a date and time such as "2025-03-30T02:30".
 * When clocks go forward some times never happen, and when they go back some
 * happen twice; the first is used and `note` says so.
 */
export function zonedToTime(local: string, zone: string): ZonedTime {
  const match = /^(\d{4,6})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(local);
  if (!match) throw new Error("Enter a complete date and time.");
  const [year, month, day, hour, minute, second, fraction] = match.slice(1);
  const wall = new Date(0);
  wall.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  wall.setUTCHours(Number(hour), Number(minute), Number(second ?? 0), Number((fraction ?? "0").padEnd(3, "0")));
  const target = wall.getTime();
  const DAY = 86_400_000;
  const offsets = [...new Set([zoneOffset(target - DAY, zone), zoneOffset(target + DAY, zone)])];
  const matches = offsets
    .map((offset) => target - offset * 60_000)
    .filter((time) => zoneOffset(time, zone) === (target - time) / 60_000)
    .sort((a, b) => a - b);
  if (matches.length === 0) {
    // Read it with the offset from before the change, which moves it forward by the gap.
    return { time: target - zoneOffset(target - DAY, zone) * 60_000, note: "skipped" };
  }
  return { time: matches[0], note: matches.length > 1 ? "repeated" : null };
}

/** "3 days ago" or "in 2 hours" */
export function relativeTime(time: number, now: number): string {
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const seconds = (time - now) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_556_952],
    ["month", 2_629_746],
    ["day", 86_400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit);
  }
  return format.format(Math.trunc(seconds), "second");
}

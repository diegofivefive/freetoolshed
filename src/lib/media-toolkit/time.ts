/** Seconds to HH:MM:SS.mmm, the form ffmpeg takes for -ss and -t. */
export function formatTimestamp(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = (ms % 60_000) / 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0")}`;
}

/** Seconds to a clock: 1:05, 1:02:33, or 1:05.25 with decimals. */
export function formatClock(seconds: number, decimals = 0): string {
  const scale = 10 ** decimals;
  const total = Math.max(0, Math.round((Number.isFinite(seconds) ? seconds : 0) * scale));
  const whole = Math.floor(total / scale);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, "0");
  const rest = decimals > 0 ? `.${String(total % scale).padStart(decimals, "0")}` : "";
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}${rest}` : `${m}:${s}${rest}`;
}

/** "90", "1:30", "1:02:30.5" to seconds. Null when it isn't a time. */
export function parseClock(value: string): number | null {
  const parts = value.trim().replace(",", ".").split(":");
  if (parts.length > 3 || !parts.every((part, i) => (i === parts.length - 1 ? /^(\d+\.?\d*|\.\d+)$/ : /^\d+$/).test(part))) {
    return null;
  }
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** A time as part of a file name: 1m05s, 1h02m33s, 0m05.5s. */
export function fileTime(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const h = Math.floor(tenths / 36_000);
  const m = Math.floor((tenths % 36_000) / 600);
  const s = (tenths % 600) / 10;
  const text = `${String(Math.floor(s)).padStart(2, "0")}${s % 1 ? `.${tenths % 10}` : ""}`;
  return `${h > 0 ? `${h}h${String(m).padStart(2, "0")}` : m}m${text}s`;
}

/** Rough wording for time left, or null when it is too early to say. */
export function formatRemaining(elapsedMs: number, progress: number): string | null {
  if (elapsedMs < 3000 || progress < 0.03 || progress >= 1) return null;
  const seconds = (elapsedMs / 1000 / progress) * (1 - progress);
  if (seconds < 10) return "a few seconds left";
  if (seconds < 55) return `about ${Math.ceil(seconds / 10) * 10} seconds left`;
  const minutes = Math.round(seconds / 60);
  if (minutes <= 1) return "about a minute left";
  if (minutes < 60) return `about ${minutes} minutes left`;
  return `about ${(minutes / 60).toFixed(1)} hours left`;
}

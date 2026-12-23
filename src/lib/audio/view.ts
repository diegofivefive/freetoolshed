import type { Region } from "./types";

/** The part of the track on screen, in seconds. */
export interface View {
  start: number;
  span: number;
}

export const MIN_SPAN = 0.02;

export function clampView(view: View, duration: number): View {
  const span = Math.min(duration, Math.max(MIN_SPAN, view.span));
  return { span, start: Math.min(duration - span, Math.max(0, view.start)) };
}

/** Zoom by a factor (above 1 zooms in), keeping `anchor` at the same place on screen. */
export function zoomView(view: View, factor: number, anchor: number, duration: number): View {
  const span = Math.min(duration, Math.max(MIN_SPAN, view.span / factor));
  const ratio = (anchor - view.start) / view.span;
  return clampView({ start: anchor - ratio * span, span }, duration);
}

export function viewRegion(region: Region, duration: number): View {
  const length = region.end - region.start;
  return clampView({ start: region.start - length * 0.05, span: length * 1.1 }, duration);
}

/** Turn the page when the playhead runs off the right edge. */
export function followView(view: View, time: number, duration: number): View {
  if (time >= view.start && time <= view.start + view.span) return view;
  return clampView({ start: time - view.span * 0.05, span: view.span }, duration);
}

const STEPS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];

/** A round time step that leaves at least `minPixels` between ruler labels. */
export function rulerStep(span: number, width: number, minPixels = 80): number {
  const wanted = (span / Math.max(1, width)) * minPixels;
  return STEPS.find((step) => step >= wanted) ?? STEPS[STEPS.length - 1];
}

/** 65.4 becomes "1:05.40". */
export function formatTime(seconds: number, decimals = 2): string {
  const unit = 10 ** decimals;
  const total = Math.max(0, Math.round(seconds * unit));
  const whole = Math.floor(total / unit);
  const h = Math.floor(whole / 3600);
  const m = Math.floor(whole / 60) % 60;
  const s = String(whole % 60).padStart(2, "0");
  const rest = decimals > 0 ? `.${String(total % unit).padStart(decimals, "0")}` : "";
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}${rest}` : `${m}:${s}${rest}`;
}

/** Reads "1:05.4", "65.4" or "1:02:03". Returns null when it isn't a time. */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d+([.,]\d*)?$/.test(part))) return null;
  return parts.reduce((total, part) => total * 60 + Number(part.replace(",", ".")), 0);
}

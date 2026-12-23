import type { CanvasSize, Point, View, Viewport } from "./types";

export function toViewport(view: View, size: CanvasSize): Viewport {
  const halfX = (size.width * view.ux) / 2;
  const halfY = (size.height * view.uy) / 2;
  return { xMin: view.cx - halfX, xMax: view.cx + halfX, yMin: view.cy - halfY, yMax: view.cy + halfY };
}

export function fromViewport(viewport: Viewport, size: CanvasSize): View {
  return {
    cx: (viewport.xMin + viewport.xMax) / 2,
    cy: (viewport.yMin + viewport.yMax) / 2,
    ux: (viewport.xMax - viewport.xMin) / size.width,
    uy: (viewport.yMax - viewport.yMin) / size.height,
  };
}

/** -10 to 10 across the shorter side, with circles that look round. */
export function defaultView(size: CanvasSize): View {
  const unit = 20 / Math.max(1, Math.min(size.width, size.height));
  return { cx: 0, cy: 0, ux: unit, uy: unit };
}

export function worldToCanvas(x: number, y: number, viewport: Viewport, size: CanvasSize): Point {
  return {
    x: ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * size.width,
    y: ((viewport.yMax - y) / (viewport.yMax - viewport.yMin)) * size.height,
  };
}

export function canvasToWorld(px: number, py: number, viewport: Viewport, size: CanvasSize): Point {
  return {
    x: viewport.xMin + (px / size.width) * (viewport.xMax - viewport.xMin),
    y: viewport.yMax - (py / size.height) * (viewport.yMax - viewport.yMin),
  };
}

export function pan(view: View, dx: number, dy: number): View {
  return { ...view, cx: view.cx - dx * view.ux, cy: view.cy + dy * view.uy };
}

const MIN_UNIT = 1e-12;
const MAX_UNIT = 1e12;

/** Zoom by `factor` (below 1 zooms in) and keep the point under (px, py) in place. */
export function zoomAt(
  view: View,
  size: CanvasSize,
  px: number,
  py: number,
  factor: number,
  axis: "both" | "x" | "y" = "both",
): View {
  const fx = axis === "y" ? 1 : factor;
  const fy = axis === "x" ? 1 : factor;
  const ux = view.ux * fx;
  const uy = view.uy * fy;
  // Below this, neighboring pixels would round to the same number.
  const tooSmall =
    ux < Math.max(MIN_UNIT, Math.abs(view.cx) * 1e-12) || uy < Math.max(MIN_UNIT, Math.abs(view.cy) * 1e-12);
  if ((factor < 1 && tooSmall) || ux > MAX_UNIT || uy > MAX_UNIT) return view;
  const offsetX = px - size.width / 2;
  const offsetY = py - size.height / 2;
  return {
    cx: view.cx + offsetX * (view.ux - ux),
    cy: view.cy - offsetY * (view.uy - uy),
    ux,
    uy,
  };
}

/** 1, 2 or 5 times a power of ten, at least `rough`. */
export function niceStep(rough: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  if (normalized <= 1) return magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

export interface Tick {
  value: number;
  label: string;
}

/** Grid lines about `spacing` pixels apart. */
export function axisTicks(min: number, max: number, unit: number, spacing: number, inPi = false): { ticks: Tick[]; step: number } {
  const rough = unit * spacing;
  let step: number;
  if (inPi) {
    const inHalves = rough / Math.PI;
    step = inHalves > 1 ? Math.PI * niceStep(inHalves) : Math.PI / 2 ** Math.floor(Math.log2(1 / inHalves));
  } else {
    step = niceStep(rough);
  }
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  const ticks: Tick[] = [];
  for (let i = first; i <= last && ticks.length < 200; i++) {
    ticks.push({ value: i * step, label: inPi ? piLabel(i, step) : tickLabel(i * step, step) });
  }
  return { ticks, step };
}

function tickLabel(value: number, step: number): string {
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e6 || step < 1e-5) return Number(value.toPrecision(6)).toExponential().replace("e+", "e").replace("-", "−");
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return value.toFixed(decimals).replace("-", "−");
}

function piLabel(i: number, step: number): string {
  if (i === 0) return "0";
  const ratio = step / Math.PI;
  const denominator = ratio >= 1 ? 1 : Math.round(1 / ratio);
  let top = Math.abs(i) * (ratio >= 1 ? Math.round(ratio) : 1);
  let bottom = denominator;
  while (top % 2 === 0 && bottom % 2 === 0) {
    top /= 2;
    bottom /= 2;
  }
  return `${i < 0 ? "−" : ""}${top === 1 ? "" : top}π${bottom === 1 ? "" : `/${bottom}`}`;
}

/** A coordinate with as many digits as the zoom level can tell apart. */
export function formatCoordinate(value: number, unit: number): string {
  if (!Number.isFinite(value)) return "undefined";
  const snapped = Math.abs(value) < unit * 1e-6 ? 0 : value;
  const abs = Math.abs(snapped);
  if (abs !== 0 && (abs >= 1e7 || abs < 1e-5)) return snapped.toExponential(4).replace("-", "−");
  const decimals = Math.min(10, Math.max(0, Math.ceil(-Math.log10(unit)) + 1));
  return Number(snapped.toFixed(decimals)).toString().replace("-", "−");
}

/** An exact result, such as a zero, with rounding noise removed. */
export function formatExact(value: number): string {
  if (!Number.isFinite(value)) return "undefined";
  const rounded = Number(value.toPrecision(8));
  const abs = Math.abs(rounded);
  if (abs < 1e-10) return "0";
  if (abs >= 1e9 || abs < 1e-5) return rounded.toExponential().replace("e+", "e").replace("-", "−");
  return rounded.toString().replace("-", "−");
}

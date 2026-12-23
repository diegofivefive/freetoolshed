import type { Point, Viewport } from "./types";

type Fn = (x: number) => number;

export type KeyPointKind = "zero" | "maximum" | "minimum" | "intersection" | "y-intercept";

export interface KeyPoint extends Point {
  kind: KeyPointKind;
  /** Ids of the rows it belongs to. */
  rows: string[];
}

const SAMPLES = 1200;

/** Narrow a sign change down to a root. Returns null for a jump such as 1/x at 0. */
function refineRoot(f: Fn, a: number, b: number, scale: number): number | null {
  let lo = a;
  let hi = b;
  let flo = f(lo);
  const start = Math.max(Math.abs(flo), Math.abs(f(hi)));
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (mid === lo || mid === hi) break;
    const fm = f(mid);
    if (Number.isNaN(fm)) return null;
    if (fm === 0) return mid;
    if (fm > 0 === flo > 0) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  const root = (lo + hi) / 2;
  const left = Math.abs(f(lo));
  const right = Math.abs(f(hi));
  // At a true root both sides are tiny; at a jump at least one is not.
  return Math.max(left, right) <= Math.max(start, scale) * 1e-6 ? root : null;
}

/** Golden-section search for the extreme of f between a and b. */
function refineExtreme(f: Fn, a: number, b: number, sign: 1 | -1): number {
  const ratio = (Math.sqrt(5) - 1) / 2;
  let lo = a;
  let hi = b;
  let c = hi - ratio * (hi - lo);
  let d = lo + ratio * (hi - lo);
  let fc = sign * f(c);
  let fd = sign * f(d);
  for (let i = 0; i < 80; i++) {
    if (fc > fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - ratio * (hi - lo);
      fc = sign * f(c);
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + ratio * (hi - lo);
      fd = sign * f(d);
    }
  }
  // Values near an extreme are flat, so comparing them only gets half the digits.
  // Fit a parabola through three spread-out points for the rest.
  const x = (lo + hi) / 2;
  const h = (b - a) / 2000;
  const y0 = f(x - h);
  const y1 = f(x);
  const y2 = f(x + h);
  const curvature = y0 - 2 * y1 + y2;
  const shift = curvature === 0 ? 0 : (h * (y0 - y2)) / (2 * curvature);
  return Math.abs(shift) < (b - a) * 1e-3 ? x + shift : x;
}

/** Move a result onto a round number when it is within rounding error of one. */
function snap(value: number, span: number): number {
  for (const digits of [0, 1, 2, 3, 4]) {
    const rounded = Number(value.toFixed(digits));
    if (Math.abs(rounded - value) < span * 1e-9) return rounded === 0 ? 0 : rounded;
  }
  return value;
}

interface Sampled {
  xs: number[];
  ys: number[];
  span: number;
}

function sample(f: Fn, xMin: number, xMax: number): Sampled {
  const span = xMax - xMin;
  const xs: number[] = [];
  const ys: number[] = [];
  // Slightly uneven, so samples don't land exactly on symmetric roots.
  for (let i = 0; i <= SAMPLES; i++) {
    const x = xMin + (span * i) / SAMPLES;
    xs.push(x);
    ys.push(f(x));
  }
  return { xs, ys, span };
}

export function findZeros(f: Fn, xMin: number, xMax: number): number[] {
  const { xs, ys, span } = sample(f, xMin, xMax);
  const finite = ys.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b);
  if (finite.length === 0) return [];
  const scale = finite[Math.floor(finite.length / 2)] || 1;
  // Zero everywhere (or on whole stretches) has no single crossing to report.
  if (ys.filter((y) => y === 0).length > SAMPLES / 20) return [];
  const roots: number[] = [];
  const add = (root: number | null) => {
    if (root === null) return;
    const snapped = snap(root, span);
    if (!roots.some((other) => Math.abs(other - snapped) < span * 1e-6)) roots.push(snapped);
  };
  for (let i = 0; i < xs.length; i++) {
    if (ys[i] === 0) add(xs[i]);
    else if (i > 0 && Number.isFinite(ys[i - 1]) && Number.isFinite(ys[i]) && ys[i - 1] !== 0 && ys[i - 1] > 0 !== ys[i] > 0) {
      add(refineRoot(f, xs[i - 1], xs[i], scale));
    }
  }
  // Curves that touch the axis without crossing it, such as x^2.
  for (const extreme of findExtrema(f, xMin, xMax)) {
    if (Math.abs(extreme.y) < scale * 1e-9) add(extreme.x);
  }
  // The edge of a domain, such as sqrt(x) at 0.
  for (let i = 1; i < xs.length; i++) {
    const leftOk = Number.isFinite(ys[i - 1]);
    const rightOk = Number.isFinite(ys[i]);
    if (leftOk === rightOk) continue;
    let ok = leftOk ? xs[i - 1] : xs[i];
    let bad = leftOk ? xs[i] : xs[i - 1];
    for (let k = 0; k < 60; k++) {
      const mid = (ok + bad) / 2;
      if (Number.isFinite(f(mid))) ok = mid;
      else bad = mid;
    }
    if (Math.abs(f(ok)) < scale * 1e-6) add(ok);
  }
  return roots.sort((a, b) => a - b);
}

export function findExtrema(f: Fn, xMin: number, xMax: number): (Point & { kind: "maximum" | "minimum" })[] {
  const { xs, ys, span } = sample(f, xMin, xMax);
  const found: (Point & { kind: "maximum" | "minimum" })[] = [];
  for (let i = 1; i < xs.length - 1; i++) {
    // Skip over equal neighbors, so an extreme halfway between two samples counts.
    let right = i + 1;
    if (ys[right] === ys[i] && right + 1 < xs.length) right++;
    const [a, b, c] = [ys[i - 1], ys[i], ys[right]];
    if (![a, b, c].every(Number.isFinite)) continue;
    const noise = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) * 1e-13;
    const isMax = b - a > noise && b - c > noise;
    const isMin = a - b > noise && c - b > noise;
    if (!isMax && !isMin) continue;
    const x = snap(refineExtreme(f, xs[i - 1], xs[right], isMax ? 1 : -1), span);
    const y = f(x);
    // An asymptote also looks like a peak, but its height keeps growing.
    const step = (xs[right] - xs[i - 1]) / 2;
    const localRange = Math.max(Math.abs(b - a), Math.abs(b - c));
    if (!Number.isFinite(y) || Math.abs(y - b) > localRange * 4) continue;
    const nearby = Math.max(Math.abs(f(x - step * 1e-4) - y), Math.abs(f(x + step * 1e-4) - y));
    if (nearby > localRange * 0.01) continue;
    if (found.some((other) => Math.abs(other.x - x) < span * 1e-6)) continue;
    found.push({ x, y: Math.abs(y) < localRange * 1e-10 ? 0 : y, kind: isMax ? "maximum" : "minimum" });
  }
  return found;
}

export function findIntersections(f: Fn, g: Fn, xMin: number, xMax: number): Point[] {
  return findZeros((x) => f(x) - g(x), xMin, xMax).flatMap((x) => {
    const y = f(x);
    return Number.isFinite(y) ? [{ x, y: Math.abs(y) < 1e-12 ? 0 : y }] : [];
  });
}

/** More than this and the graph would be covered in dots. */
export const MAX_KEY_POINTS = 80;

export function findKeyPoints(curves: { id: string; f: Fn }[], viewport: Viewport): KeyPoint[] {
  const { xMin, xMax, yMin, yMax } = viewport;
  const inView = (p: Point) => p.y >= yMin && p.y <= yMax && p.x >= xMin && p.x <= xMax;
  const points: KeyPoint[] = [];
  for (const { id, f } of curves) {
    for (const x of findZeros(f, xMin, xMax)) points.push({ x, y: 0, kind: "zero", rows: [id] });
    for (const { x, y, kind } of findExtrema(f, xMin, xMax)) points.push({ x, y, kind, rows: [id] });
    const atZero = xMin <= 0 && xMax >= 0 ? f(0) : NaN;
    if (Number.isFinite(atZero)) points.push({ x: 0, y: atZero, kind: "y-intercept", rows: [id] });
  }
  for (let i = 0; i < curves.length; i++) {
    for (let j = i + 1; j < curves.length; j++) {
      for (const point of findIntersections(curves[i].f, curves[j].f, xMin, xMax)) {
        points.push({ ...point, kind: "intersection", rows: [curves[i].id, curves[j].id] });
      }
    }
  }
  return points.filter(inView);
}

/** A y range that shows the curves well over the given x range. */
export function fitRange(curves: Fn[], xMin: number, xMax: number): [number, number] | null {
  const values = curves
    .flatMap((f) => sample(f, xMin, xMax).ys)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  if (values.length === 0) return null;
  // Leave out the ends of curves with asymptotes.
  const low = values[Math.floor(values.length * 0.02)];
  const high = values[Math.ceil(values.length * 0.98) - 1];
  const full = values[values.length - 1] - values[0];
  const [min, max] = full <= (high - low) * 4 ? [values[0], values[values.length - 1]] : [low, high];
  const padding = (max - min) * 0.08 || Math.max(1, Math.abs(max) * 0.1);
  return [min - padding, max + padding];
}

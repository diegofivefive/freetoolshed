import type { Point, Viewport } from "./types";

/** Points joined into lines. A curve with gaps has several. */
export type Polyline = Point[];

const MAX_DEPTH = 14;

/**
 * Sample y = f(x) across the view. Steep parts get extra points, and the line is
 * cut where the function jumps, is undefined or runs off to infinity.
 */
export function sampleFunction(f: (x: number) => number, viewport: Viewport, steps: number): Polyline[] {
  const { xMin, xMax, yMin, yMax } = viewport;
  const height = yMax - yMin;
  const jump = height / 40;
  const lines: Polyline[] = [];
  let line: Polyline = [];

  const cut = () => {
    if (line.length > 0) lines.push(line);
    line = [];
  };
  const add = (x: number, y: number) => {
    if (Number.isFinite(y)) line.push({ x, y });
    else cut();
  };
  const outside = (a: number, b: number) =>
    (a > yMax + height && b > yMax + height) || (a < yMin - height && b < yMin - height);

  /** Adds everything after (x0, y0) up to and including (x1, y1). */
  const segment = (x0: number, y0: number, x1: number, y1: number, depth: number) => {
    const ok0 = Number.isFinite(y0);
    const ok1 = Number.isFinite(y1);
    const smooth = ok0 && ok1 && (Math.abs(y1 - y0) <= jump || outside(y0, y1));
    if (smooth || (!ok0 && !ok1)) {
      add(x1, y1);
      return;
    }
    if (depth === 0) {
      // Still a big step over a tiny interval: a jump or an asymptote.
      cut();
      add(x1, y1);
      return;
    }
    const xm = (x0 + x1) / 2;
    const ym = f(xm);
    segment(x0, y0, xm, ym, depth - 1);
    segment(xm, ym, x1, y1, depth - 1);
  };

  let x0 = xMin;
  let y0 = f(x0);
  add(x0, y0);
  for (let i = 1; i <= steps; i++) {
    const x1 = xMin + ((xMax - xMin) * i) / steps;
    const y1 = f(x1);
    segment(x0, y0, x1, y1, MAX_DEPTH);
    x0 = x1;
    y0 = y1;
  }
  cut();
  return lines;
}

/** Sample a curve given by a parameter: parametric curves, and polar ones once converted. */
export function sampleParametric(
  point: (t: number) => Point,
  range: [number, number],
  viewport: Viewport,
  steps = 1500,
): Polyline[] {
  const width = viewport.xMax - viewport.xMin;
  const height = viewport.yMax - viewport.yMin;
  const lines: Polyline[] = [];
  let line: Polyline = [];
  const cut = () => {
    if (line.length > 0) lines.push(line);
    line = [];
  };
  const isFinitePoint = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const near = (p: Point) =>
    p.x > viewport.xMin - width && p.x < viewport.xMax + width && p.y > viewport.yMin - height && p.y < viewport.yMax + height;

  const segment = (t0: number, a: Point, t1: number, b: Point, depth: number) => {
    const okA = isFinitePoint(a);
    const okB = isFinitePoint(b);
    if (!okA && !okB) return;
    const close = okA && okB && Math.hypot((b.x - a.x) / width, (b.y - a.y) / height) < 0.01;
    if (close || (okA && okB && !near(a) && !near(b))) {
      line.push(b);
      return;
    }
    if (depth === 0) {
      cut();
      if (okB) line.push(b);
      return;
    }
    const tm = (t0 + t1) / 2;
    const m = point(tm);
    segment(t0, a, tm, m, depth - 1);
    segment(tm, m, t1, b, depth - 1);
  };

  const [start, end] = range;
  let t0 = start;
  let a = point(t0);
  if (isFinitePoint(a)) line.push(a);
  for (let i = 1; i <= steps; i++) {
    const t1 = start + ((end - start) * i) / steps;
    const b = point(t1);
    segment(t0, a, t1, b, 8);
    t0 = t1;
    a = b;
  }
  cut();
  return lines;
}

/** Points where f(x, y) = 0, as short line pieces (marching squares). */
export function sampleImplicit(
  f: (x: number, y: number) => number,
  viewport: Viewport,
  columns: number,
  rows: number,
): Polyline[] {
  const dx = (viewport.xMax - viewport.xMin) / columns;
  const dy = (viewport.yMax - viewport.yMin) / rows;
  const values = new Float64Array((columns + 1) * (rows + 1));
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      values[j * (columns + 1) + i] = f(viewport.xMin + i * dx, viewport.yMin + j * dy);
    }
  }
  const pieces: Polyline[] = [];

  /** Where the curve crosses an edge. Refined, and rejected if it is a jump rather than a crossing. */
  const crossing = (ax: number, ay: number, av: number, bx: number, by: number, bv: number): Point | null => {
    if (av === 0) return { x: ax, y: ay };
    let lo = 0;
    let hi = 1;
    let vlo = av;
    let mid = 0.5;
    for (let k = 0; k < 12; k++) {
      mid = (lo + hi) / 2;
      const v = f(ax + (bx - ax) * mid, ay + (by - ay) * mid);
      if (v === 0) break;
      if (v > 0 === vlo > 0) {
        lo = mid;
        vlo = v;
      } else {
        hi = mid;
      }
    }
    if (Math.abs(vlo) > Math.max(Math.abs(av), Math.abs(bv))) return null;
    return { x: ax + (bx - ax) * mid, y: ay + (by - ay) * mid };
  };

  for (let j = 0; j < rows; j++) {
    const y0 = viewport.yMin + j * dy;
    const y1 = y0 + dy;
    for (let i = 0; i < columns; i++) {
      const base = j * (columns + 1) + i;
      const v00 = values[base];
      const v10 = values[base + 1];
      const v01 = values[base + columns + 1];
      const v11 = values[base + columns + 2];
      if (!(Number.isFinite(v00) && Number.isFinite(v10) && Number.isFinite(v01) && Number.isFinite(v11))) continue;
      const p00 = v00 > 0;
      const p10 = v10 > 0;
      const p01 = v01 > 0;
      const p11 = v11 > 0;
      if (p00 === p10 && p10 === p01 && p01 === p11) continue;
      const x0 = viewport.xMin + i * dx;
      const x1 = x0 + dx;
      const hits: Point[] = [];
      const edge = (hit: Point | null) => hit && hits.push(hit);
      if (p00 !== p10) edge(crossing(x0, y0, v00, x1, y0, v10));
      if (p10 !== p11) edge(crossing(x1, y0, v10, x1, y1, v11));
      if (p01 !== p11) edge(crossing(x0, y1, v01, x1, y1, v11));
      if (p00 !== p01) edge(crossing(x0, y0, v00, x0, y1, v01));
      if (hits.length === 2) pieces.push(hits);
      else if (hits.length === 4) {
        // A saddle: the value in the middle says which corners belong together.
        const middle = f((x0 + x1) / 2, (y0 + y1) / 2) > 0;
        if (middle === p00) pieces.push([hits[0], hits[1]], [hits[2], hits[3]]);
        else pieces.push([hits[0], hits[3]], [hits[1], hits[2]]);
      }
    }
  }
  return pieces;
}

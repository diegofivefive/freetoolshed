/** Signature drawing and clean-up. Pure functions on points and pixels. */

export interface InkPoint {
  x: number;
  y: number;
  /** Milliseconds. */
  t: number;
  /** 0 to 1 from a pen, or null for a mouse or finger. */
  pressure: number | null;
}

export interface InkSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

/**
 * A stroke as short segments along a smooth curve. The line gets thinner when
 * the hand moves fast, or follows the pen's pressure where there is one.
 */
export function strokeSegments(points: InkPoint[], base: number): InkSegment[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    const { x, y } = points[0];
    return [{ x1: x, y1: y, x2: x + 0.01, y2: y, width: base * 1.3 }];
  }
  let width = base;
  const widths = points.map((point, i) => {
    let target = base;
    if (point.pressure !== null) {
      target = base * (0.4 + point.pressure * 1.2);
    } else if (i > 0) {
      const before = points[i - 1];
      const speed = Math.hypot(point.x - before.x, point.y - before.y) / Math.max(1, point.t - before.t);
      target = base * Math.max(0.45, 1.25 - speed * 0.35);
    }
    width += (target - width) * 0.3;
    return width;
  });

  const mid = (a: InkPoint, b: InkPoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const segments: InkSegment[] = [];
  let from = { x: points[0].x, y: points[0].y };
  let fromWidth = widths[0];
  for (let i = 1; i < points.length; i++) {
    const control = points[i - 1];
    const last = i === points.length - 1;
    const to = last ? { x: points[i].x, y: points[i].y } : mid(control, points[i]);
    const toWidth = last ? widths[i] : (widths[i - 1] + widths[i]) / 2;
    const steps = Math.max(1, Math.min(24, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2)));
    let px = from.x;
    let py = from.y;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const k = 1 - t;
      const x = k * k * from.x + 2 * k * t * control.x + t * t * to.x;
      const y = k * k * from.y + 2 * k * t * control.y + t * t * to.y;
      segments.push({ x1: px, y1: py, x2: x, y2: y, width: fromWidth + (toWidth - fromWidth) * t });
      px = x;
      py = y;
    }
    from = to;
    fromWidth = toWidth;
  }
  return segments;
}

/**
 * Make paper transparent. Pixels lighter than `threshold` (0 to 255) vanish,
 * and a soft edge below it keeps the ink smooth. Changes the data.
 */
export function removePaper(data: Uint8ClampedArray, threshold: number): void {
  const soft = 50;
  for (let i = 0; i < data.length; i += 4) {
    // The darkest channel, so colored ink survives.
    const light = Math.min(data[i], data[i + 1], data[i + 2]);
    const keep = Math.min(1, Math.max(0, (threshold - light) / soft));
    data[i + 3] = Math.round(data[i + 3] * keep);
  }
}

/** Smallest rectangle holding every visible pixel, or null when there is none. */
export function inkBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } | null {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * The crop is kept in the coordinates of the turned image: x and y count pixels of
 * the original from the top left, after quarter turns but before straightening.
 * Straightening turns the picture around its center under the crop.
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Orientation {
  /** Quarter turns clockwise, 0 to 3. */
  turns: number;
  flipX: boolean;
  flipY: boolean;
  /** Straightening, in degrees clockwise. */
  angle: number;
}

export const UPRIGHT: Orientation = { turns: 0, flipX: false, flipY: false, angle: 0 };

const EPSILON = 1e-6;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Size of the image after its quarter turns. */
export const frameOf = (image: Size, turns: number): Size =>
  turns % 2 ? { width: image.height, height: image.width } : { width: image.width, height: image.height };

/** Size of the box around the image once it is straightened too. */
export function boundsOf(frame: Size, angle: number): Size {
  const c = Math.abs(Math.cos(radians(angle)));
  const s = Math.abs(Math.sin(radians(angle)));
  return { width: frame.width * c + frame.height * s, height: frame.width * s + frame.height * c };
}

/** Whether every corner of the crop is on the picture. */
export function isInside(rect: Rect, frame: Size, angle: number): boolean {
  const c = Math.cos(radians(angle));
  const s = Math.sin(radians(angle));
  const cx = frame.width / 2;
  const cy = frame.height / 2;
  for (const x of [rect.x, rect.x + rect.width]) {
    for (const y of [rect.y, rect.y + rect.height]) {
      const u = (x - cx) * c + (y - cy) * s;
      const v = -(x - cx) * s + (y - cy) * c;
      if (Math.abs(u) > cx + EPSILON || Math.abs(v) > cy + EPSILON) return false;
    }
  }
  return true;
}

/** The largest centered crop, with a given ratio or that of the image. */
export function largestCrop(frame: Size, angle: number, ratio: number | null): Rect {
  const r = ratio ?? frame.width / frame.height;
  const c = Math.abs(Math.cos(radians(angle)));
  const s = Math.abs(Math.sin(radians(angle)));
  const width = Math.min(frame.width / (c + s / r), frame.height / (s + c / r));
  const height = width / r;
  return { x: (frame.width - width) / 2, y: (frame.height - height) / 2, width, height };
}

const mix = (a: Rect, b: Rect, t: number): Rect => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  width: a.width + (b.width - a.width) * t,
  height: a.height + (b.height - a.height) * t,
});

/** Go from a valid crop toward another one, as far as the picture reaches. */
export function limit(from: Rect, to: Rect, frame: Size, angle: number): Rect {
  if (isInside(to, frame, angle)) return to;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (isInside(mix(from, to, mid), frame, angle)) low = mid;
    else high = mid;
  }
  return mix(from, to, low);
}

/** Move the crop, sliding along an edge instead of stopping at it. */
export function move(rect: Rect, dx: number, dy: number, frame: Size, angle: number): Rect {
  const both = limit(rect, { ...rect, x: rect.x + dx, y: rect.y + dy }, frame, angle);
  const across = limit(both, { ...both, x: rect.x + dx }, frame, angle);
  return limit(across, { ...across, y: rect.y + dy }, frame, angle);
}

/** Which sides a handle moves: -1 for left or top, 1 for right or bottom, 0 for neither. */
export interface Handle {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

export const MIN_SIZE = 8;

/** Drag a handle by (dx, dy). The opposite side stays put. */
export function resize(rect: Rect, handle: Handle, dx: number, dy: number, ratio: number | null, frame: Size, angle: number): Rect {
  let width = Math.max(MIN_SIZE, rect.width + dx * handle.x);
  let height = Math.max(MIN_SIZE, rect.height + dy * handle.y);
  if (ratio) {
    if (handle.x === 0) width = height * ratio;
    else if (handle.y === 0) height = width / ratio;
    else if (width / height > ratio) height = width / ratio;
    else width = height * ratio;
  }
  const anchor = (start: number, before: number, after: number, side: number) =>
    side < 0 ? start + before - after : side > 0 ? start : start + (before - after) / 2;
  const next: Rect = {
    x: anchor(rect.x, rect.width, width, handle.x),
    y: anchor(rect.y, rect.height, height, handle.y),
    width,
    height,
  };
  if (ratio) return limit(rect, next, frame, angle);
  // One side at a time, so a corner can slide along an edge.
  const wide = limit(rect, { ...rect, x: next.x, width: next.width }, frame, angle);
  return limit(wide, { ...wide, y: next.y, height: next.height }, frame, angle);
}

/** Shrink a crop around its center until it fits, for example after straightening. */
export function fitCrop(rect: Rect, frame: Size, angle: number, ratio: number | null): Rect {
  if (isInside(rect, frame, angle)) return rect;
  const center: Rect = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: 0, height: 0 };
  if (!isInside(center, frame, angle)) return largestCrop(frame, angle, ratio);
  const fitted = limit(center, rect, frame, angle);
  return fitted.width < MIN_SIZE || fitted.height < MIN_SIZE ? largestCrop(frame, angle, ratio) : fitted;
}

/** Turn everything by a quarter. `direction` is 1 for clockwise. */
export function quarterTurn(rect: Rect, frame: Size, orientation: Orientation, direction: 1 | -1) {
  const turned: Rect =
    direction === 1
      ? { x: frame.height - rect.y - rect.height, y: rect.x, width: rect.height, height: rect.width }
      : { x: rect.y, y: frame.width - rect.x - rect.width, width: rect.height, height: rect.width };
  return { rect: turned, orientation: { ...orientation, turns: (orientation.turns + direction + 4) % 4 } };
}

/** Mirror what is on screen, including any turns made so far. */
export function mirror(rect: Rect, frame: Size, orientation: Orientation, axis: "x" | "y") {
  const { turns, flipX, flipY, angle } = orientation;
  return {
    rect: axis === "x" ? { ...rect, x: frame.width - rect.x - rect.width } : { ...rect, y: frame.height - rect.y - rect.height },
    orientation: {
      turns: (4 - turns) % 4,
      flipX: axis === "x" ? !flipX : flipX,
      flipY: axis === "y" ? !flipY : flipY,
      angle: angle === 0 ? 0 : -angle,
    },
  };
}

/** Whole pixels, so an unrotated crop copies the original pixels exactly. */
export function toPixels(rect: Rect, frame: Size, angle: number): Rect {
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  if (angle !== 0) return { x: rect.x, y: rect.y, width, height };
  return {
    x: Math.min(frame.width - width, Math.max(0, Math.round(rect.x))),
    y: Math.min(frame.height - height, Math.max(0, Math.round(rect.y))),
    width,
    height,
  };
}

/** Canvas matrix that draws the image, centered on the origin, into the crop. */
export function cropTransform(rect: Rect, frame: Size, { turns, flipX, flipY, angle }: Orientation): [number, number, number, number, number, number] {
  const quarter = [[1, 0], [0, 1], [-1, 0], [0, -1]][turns];
  const c0 = Math.cos(radians(angle));
  const s0 = Math.sin(radians(angle));
  const c = c0 * quarter[0] - s0 * quarter[1];
  const s = s0 * quarter[0] + c0 * quarter[1];
  const fx = flipX ? -1 : 1;
  const fy = flipY ? -1 : 1;
  return [c * fx, s * fx, -s * fy, c * fy, frame.width / 2 - rect.x, frame.height / 2 - rect.y];
}

export interface Preset {
  value: string;
  label: string;
  /** Width divided by height. Null for free. */
  ratio: number | null;
}

export const PRESETS: { group: string; items: Preset[] }[] = [
  {
    group: "Basic",
    items: [
      { value: "free", label: "Free", ratio: null },
      { value: "original", label: "Same as original", ratio: null },
      { value: "custom", label: "Custom ratio", ratio: null },
      { value: "1:1", label: "Square 1:1", ratio: 1 },
      { value: "4:3", label: "Standard 4:3", ratio: 4 / 3 },
      { value: "3:2", label: "Photo 3:2", ratio: 3 / 2 },
      { value: "16:9", label: "Widescreen 16:9", ratio: 16 / 9 },
    ],
  },
  {
    group: "Social media",
    items: [
      { value: "4:5", label: "Portrait post 4:5", ratio: 4 / 5 },
      { value: "9:16", label: "Story or short video 9:16", ratio: 9 / 16 },
      { value: "1.91:1", label: "Link preview 1.91:1", ratio: 1.91 },
      { value: "3:1", label: "Wide banner 3:1", ratio: 3 },
    ],
  },
  {
    group: "Passport and ID",
    items: [
      { value: "passport-us", label: "US 2 × 2 in", ratio: 1 },
      { value: "passport-eu", label: "35 × 45 mm", ratio: 35 / 45 },
      { value: "passport-ca", label: "Canada 50 × 70 mm", ratio: 50 / 70 },
    ],
  },
  {
    group: "Print",
    items: [
      { value: "4x6", label: "4 × 6 in", ratio: 4 / 6 },
      { value: "5x7", label: "5 × 7 in", ratio: 5 / 7 },
      { value: "8x10", label: "8 × 10 in", ratio: 8 / 10 },
      { value: "a4", label: "A4", ratio: 210 / 297 },
    ],
  },
];

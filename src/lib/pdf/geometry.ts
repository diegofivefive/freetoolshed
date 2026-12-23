/**
 * Page geometry. "Display" coordinates are what the reader sees: points from
 * the top-left corner of the visible page after rotation, y down. "User" space
 * is the PDF's own: y up, ignoring rotation, offset by the crop box.
 */

export interface PageBox {
  /** Lower-left corner of the visible (crop) box in user space. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Clockwise display rotation: 0, 90, 180 or 270. */
  rotate: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export function normalizeTurn(angle: number): number {
  return (((Math.round(angle / 90) * 90) % 360) + 360) % 360;
}

/** Corner pairs may come in any order; the crop box is limited to the media box. */
export function boxFromCorners(media: number[], crop: number[] | null, rotate: number): PageBox {
  const norm = ([x1, y1, x2, y2]: number[]) => [
    Math.min(x1, x2),
    Math.min(y1, y2),
    Math.max(x1, x2),
    Math.max(y1, y2),
  ];
  const m = norm(media);
  let box = m;
  if (crop) {
    const c = norm(crop);
    const cut = [
      Math.max(m[0], c[0]),
      Math.max(m[1], c[1]),
      Math.min(m[2], c[2]),
      Math.min(m[3], c[3]),
    ];
    if (cut[2] > cut[0] && cut[3] > cut[1]) box = cut;
  }
  return {
    x: box[0],
    y: box[1],
    width: box[2] - box[0],
    height: box[3] - box[1],
    rotate: normalizeTurn(rotate),
  };
}

export function displaySize(box: PageBox): Size {
  return box.rotate % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width };
}

export function displayToUser(box: PageBox, point: Point): Point {
  const { x, y, width, height } = box;
  switch (box.rotate) {
    case 90:
      return { x: x + point.y, y: y + point.x };
    case 180:
      return { x: x + width - point.x, y: y + point.y };
    case 270:
      return { x: x + width - point.y, y: y + height - point.x };
    default:
      return { x: x + point.x, y: y + height - point.y };
  }
}

export interface Placement extends Size {
  /** Where the object's own lower-left corner goes, in user space. */
  x: number;
  y: number;
  /** Counterclockwise degrees, as pdf-lib's rotate option wants. */
  angle: number;
}

/**
 * Place an object of the given size, centered on a display point and upright
 * for the reader (plus `tilt` degrees counterclockwise).
 */
export function placeCentered(box: PageBox, center: Point, size: Size, tilt = 0): Placement {
  const c = displayToUser(box, center);
  const angle = box.rotate + tilt;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const { width: w, height: h } = size;
  return {
    x: c.x - (w / 2) * cos + (h / 2) * sin,
    y: c.y - (w / 2) * sin - (h / 2) * cos,
    width: w,
    height: h,
    angle,
  };
}

/** The same for a rectangle given by its display top-left corner. */
export function placeRect(box: PageBox, rect: Point & Size): Placement {
  return placeCentered(
    box,
    { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    { width: rect.width, height: rect.height },
  );
}

/** Largest size with the same shape that fits. */
export function fitInside(size: Size, bounds: Size): Size {
  const scale = Math.min(bounds.width / size.width, bounds.height / size.height);
  return { width: size.width * scale, height: size.height * scale };
}

import type { Size } from "./geometry";

/** Things placed on a page. Positions are display points from the page's top-left corner. */

interface Placed {
  id: string;
  /** From 1. */
  page: number;
  x: number;
  y: number;
}

export interface ImageItem extends Placed {
  kind: "image";
  width: number;
  height: number;
  /** PNG data URL. */
  src: string;
}

export interface TextItem extends Placed {
  kind: "text";
  text: string;
  size: number;
  color: string;
}

export type MarkShape = "check" | "cross";

export interface MarkItem extends Placed {
  kind: "mark";
  mark: MarkShape;
  width: number;
  height: number;
  color: string;
}

export type SignItem = ImageItem | TextItem | MarkItem;

/** Lines in a unit square, as x1, y1, x2, y2. */
export const MARK_LINES: Record<MarkShape, [number, number, number, number][]> = {
  check: [
    [0.1, 0.55, 0.38, 0.85],
    [0.38, 0.85, 0.9, 0.15],
  ],
  cross: [
    [0.15, 0.15, 0.85, 0.85],
    [0.85, 0.15, 0.15, 0.85],
  ],
};

/** A text box is 1.3 text sizes tall, with the baseline this far down. */
export const LINE_HEIGHT = 1.3;
export const BASELINE = 0.98;

/** Box of an item. `unitWidth` measures text at size 1. */
export function itemSize(item: SignItem, unitWidth: (text: string) => number): Size {
  if (item.kind !== "text") return { width: item.width, height: item.height };
  return {
    width: Math.max(unitWidth(item.text), 0.6) * item.size,
    height: item.size * LINE_HEIGHT,
  };
}

/** Keep a box on the page. Boxes wider than the page start at its edge. */
export function clampToPage(x: number, y: number, size: Size, page: Size): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(x, page.width - size.width)),
    y: Math.max(0, Math.min(y, page.height - size.height)),
  };
}

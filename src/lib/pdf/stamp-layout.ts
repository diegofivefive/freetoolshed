import type { Point, Size } from "./geometry";

/** Where page numbers and watermarks go. Used for the preview and the file. */

export type NumberPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type NumberFormat = "n" | "page-n" | "n-of-total" | "page-n-of-total";

export interface PageNumberOptions {
  position: NumberPosition;
  format: NumberFormat;
  /** Number printed on the first numbered page. */
  start: number;
  /** Pages at the front that stay without a number. */
  skip: number;
  size: number;
}

export interface WatermarkOptions {
  text: string;
  /** 0 to 1. */
  opacity: number;
  /** Share of the page the text spans, 0 to 1. */
  span: number;
  direction: "diagonal" | "horizontal";
  color: string;
}

/** Text for the page at `index` (from 0), or null when the page is skipped. */
export function pageNumberText(index: number, pageCount: number, options: PageNumberOptions): string | null {
  if (index < options.skip) return null;
  const n = index - options.skip + options.start;
  const last = pageCount - 1 - options.skip + options.start;
  switch (options.format) {
    case "page-n":
      return `Page ${n}`;
    case "n-of-total":
      return `${n} / ${last}`;
    case "page-n-of-total":
      return `Page ${n} of ${last}`;
    default:
      return `${n}`;
  }
}

const EDGE = 28;

/** Center of the page number in display coordinates. */
export function pageNumberCenter(page: Size, textWidth: number, options: PageNumberOptions): Point {
  const edge = Math.min(EDGE, page.width / 8, page.height / 8);
  const [vertical, horizontal] = options.position.split("-");
  const x =
    horizontal === "left"
      ? edge + textWidth / 2
      : horizontal === "right"
        ? page.width - edge - textWidth / 2
        : page.width / 2;
  return { x, y: vertical === "top" ? edge : page.height - edge };
}

/** Text size and counterclockwise tilt for a watermark. `unitWidth` is the text's width at size 1. */
export function watermarkLayout(
  page: Size,
  unitWidth: number,
  options: Pick<WatermarkOptions, "span" | "direction">,
): { size: number; tilt: number } {
  const diagonal = options.direction === "diagonal";
  const tilt = diagonal ? (Math.atan2(page.height, page.width) * 180) / Math.PI : 0;
  const length = diagonal ? Math.hypot(page.width, page.height) : page.width;
  const wanted = (length * options.span) / Math.max(unitWidth, 0.01);
  return { size: Math.min(wanted, Math.min(page.width, page.height) * 0.4), tilt };
}

/** Height of capital letters in Helvetica, relative to the text size. */
export const CAP_HEIGHT = 0.718;

export function parseHexColor(hex: string): [number, number, number] {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return [0, 0, 0];
  return [match[1], match[2], match[3]].map((part) => parseInt(part, 16) / 255) as [number, number, number];
}

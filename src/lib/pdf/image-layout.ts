import { fitInside, normalizeTurn, type Point, type Size } from "./geometry";

/** Page shapes for Image to PDF. All sizes in points. */

export type PageSizeOption = "fit" | "letter" | "a4";
export type OrientationOption = "auto" | "portrait" | "landscape";

export interface ImageLayoutOptions {
  pageSize: PageSizeOption;
  orientation: OrientationOption;
  margin: number;
}

const PAPER: Record<Exclude<PageSizeOption, "fit">, Size> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

/** Longest side of a page that takes the image's shape: 11 inches. */
const FIT_LONGEST = 792;

/** Page size and image rectangle (display coordinates) for an upright image in pixels. */
export function layoutImage(image: Size, options: ImageLayoutOptions): { page: Size; rect: Point & Size } {
  const { margin } = options;
  if (options.pageSize === "fit") {
    // 96 pixels to the inch, as on screen, unless that makes a huge page.
    const scale = Math.min(0.75, FIT_LONGEST / Math.max(image.width, image.height));
    const width = Math.max(1, image.width * scale);
    const height = Math.max(1, image.height * scale);
    return {
      page: { width: width + margin * 2, height: height + margin * 2 },
      rect: { x: margin, y: margin, width, height },
    };
  }
  const paper = PAPER[options.pageSize];
  const landscape =
    options.orientation === "landscape" || (options.orientation === "auto" && image.width > image.height);
  const page = landscape ? { width: paper.height, height: paper.width } : { ...paper };
  const fitted = fitInside(image, { width: page.width - margin * 2, height: page.height - margin * 2 });
  return {
    page,
    rect: { x: (page.width - fitted.width) / 2, y: (page.height - fitted.height) / 2, ...fitted },
  };
}

/** Clockwise turn that makes an EXIF-oriented photo upright, or null when it is mirrored. */
export function exifTurn(orientation: number): number | null {
  return { 1: 0, 3: 180, 6: 90, 8: 270 }[orientation] ?? null;
}

export function turnedSize(size: Size, turn: number): Size {
  return normalizeTurn(turn) % 180 === 0 ? size : { width: size.height, height: size.width };
}

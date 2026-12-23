import type { Size } from "./geometry";

/** Browsers refuse or blank canvases beyond these. */
export const MAX_SIDE = 12000;
export const MAX_PIXELS = 50_000_000;
/** iPhones and iPads allow far less. */
export const MAX_PIXELS_IOS = 16_700_000;

export function canvasPixelLimit(): number {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return ios ? MAX_PIXELS_IOS : MAX_PIXELS;
}

export function pixelSize(page: Size, dpi: number): Size {
  return { width: Math.round((page.width * dpi) / 72), height: Math.round((page.height * dpi) / 72) };
}

/** The resolution asked for, or the highest that still fits in a canvas. */
export function safeDpi(page: Size, dpi: number, maxPixels = MAX_PIXELS): number {
  const width = page.width / 72;
  const height = page.height / 72;
  const limit = Math.min(MAX_SIDE / Math.max(width, height), Math.sqrt(maxPixels / (width * height)));
  return dpi <= limit ? dpi : Math.floor(limit);
}

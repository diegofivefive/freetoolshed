import { canvasToBlob, freeCanvas } from "@/lib/pdf/view";
import { DEFAULT_FILTERS } from "./constants";
import type { ImageFilters } from "./types";

export function filtersAreDefault(filters: ImageFilters): boolean {
  return (
    filters.brightness === DEFAULT_FILTERS.brightness &&
    filters.contrast === DEFAULT_FILTERS.contrast &&
    filters.threshold === DEFAULT_FILTERS.threshold
  );
}

/** Change RGBA pixels in place. Canvas filters would be shorter, but Safari lacks them. */
export function adjustPixels(data: Uint8ClampedArray, { brightness, contrast, threshold }: ImageFilters): void {
  const table = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) table[i] = ((i * brightness) / 100 - 128) * (contrast / 100) + 128;
  for (let i = 0; i < data.length; i += 4) {
    const r = table[data[i]];
    const g = table[data[i + 1]];
    const b = table[data[i + 2]];
    if (threshold > 0) {
      data[i] = data[i + 1] = data[i + 2] = 0.299 * r + 0.587 * g + 0.114 * b >= threshold ? 255 : 0;
    } else {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }
}

/** Small pictures are enlarged, which helps with screenshots; huge photos are reduced. */
export function readingScale(width: number, height: number): number {
  const longest = Math.max(width, height);
  if (longest > 4000) return 4000 / longest;
  return longest < 1500 ? 2 : 1;
}

export function drawTurned(
  source: CanvasImageSource,
  width: number,
  height: number,
  turns: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const sideways = turns % 2 === 1;
  canvas.width = Math.max(1, Math.round(sideways ? height : width));
  canvas.height = Math.max(1, Math.round(sideways ? width : height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new RangeError("Canvas is out of memory");
  context.imageSmoothingQuality = "high";
  // Transparent pictures would otherwise turn black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((turns * Math.PI) / 2);
  context.drawImage(source, -width / 2, -height / 2, width, height);
  return canvas;
}

export function adjustCanvas(canvas: HTMLCanvasElement, filters: ImageFilters): void {
  if (filtersAreDefault(filters)) return;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new RangeError("Canvas is out of memory");
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  adjustPixels(pixels.data, filters);
  context.putImageData(pixels, 0, 0);
}

/** The adjusted picture, ready for the reader. */
export async function preparePicture(picture: Blob, filters: ImageFilters): Promise<Blob> {
  if (filtersAreDefault(filters)) return picture;
  const bitmap = await createImageBitmap(picture);
  const canvas = drawTurned(bitmap, bitmap.width, bitmap.height, 0);
  bitmap.close();
  adjustCanvas(canvas, filters);
  const blob = await canvasToBlob(canvas, "image/png");
  freeCanvas(canvas);
  return blob;
}

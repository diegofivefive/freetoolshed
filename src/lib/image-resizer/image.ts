import { resample } from "./lanczos";
import type { Box, Plan } from "./plan";

export type Decoded = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

export class ImageError extends Error {}

/** Open an image file the right way up. */
export async function decodeImage(file: Blob): Promise<{ image: Decoded; width: number; height: number; release: () => void }> {
  if (file.type !== "image/svg+xml") {
    try {
      const image = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { image, width: image.width, height: image.height, release: () => image.close() };
    } catch {
      // Some browsers open a format only through an image element.
    }
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageError("This browser can't open this image. Save it as JPEG or PNG first.");
  }
  // An SVG without a size of its own.
  const width = image.naturalWidth || 1024;
  const height = image.naturalHeight || 1024;
  return { image, width, height, release: () => URL.revokeObjectURL(url) };
}

function makeCanvas(width: number, height: number, willReadFrequently = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently });
  if (!ctx) throw new ImageError("The browser is out of memory for images. Close other tabs or use a smaller size.");
  return { canvas, ctx };
}

const STRIP = 128;

/** Reads the image a strip at a time, so very large photos don't need one huge canvas. */
function stripReader(image: Decoded, imageWidth: number, imageHeight: number, box: Box) {
  const { ctx } = makeCanvas(box.width, STRIP, true);
  let top = -1;
  let data: Uint8ClampedArray = new Uint8ClampedArray(0);
  return (y: number) => {
    const strip = Math.floor(y / STRIP) * STRIP;
    if (strip !== top) {
      ctx.clearRect(0, 0, box.width, STRIP);
      ctx.drawImage(image, -box.x, -box.y - strip, imageWidth, imageHeight);
      data = ctx.getImageData(0, 0, box.width, STRIP).data;
      top = strip;
    }
    const row = (y - strip) * box.width * 4;
    return data.subarray(row, row + box.width * 4);
  };
}

export async function renderPlan(
  image: Decoded,
  size: { width: number; height: number },
  plan: Plan,
  background: string | null,
  onProgress?: (progress: number) => void,
): Promise<HTMLCanvasElement> {
  const { canvas, ctx } = makeCanvas(plan.width, plan.height);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, plan.width, plan.height);
  }
  const { source, target } = plan;
  if (source.width === target.width && source.height === target.height) {
    ctx.drawImage(image, target.x - source.x, target.y - source.y, size.width, size.height);
    return canvas;
  }
  const pixels = await resample(stripReader(image, size.width, size.height, source), source, target, async (progress) => {
    onProgress?.(progress);
    await new Promise((resolve) => setTimeout(resolve));
  });
  // Through a second canvas, because putImageData would replace the background.
  const layer = makeCanvas(target.width, target.height);
  layer.ctx.putImageData(new ImageData(pixels, target.width, target.height), 0, 0);
  ctx.drawImage(layer.canvas, target.x, target.y);
  return canvas;
}

export async function encodeCanvas(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new ImageError("The browser couldn't save an image this large. Choose a smaller size.");
  if (blob.type !== type) {
    throw new ImageError(`This browser can't save ${type === "image/webp" ? "WebP" : type} files. Choose JPEG or PNG.`);
  }
  return blob;
}

/** JPEG has no transparency, so something has to go behind the image. */
export const needsBackground = (type: string) => type === "image/jpeg";

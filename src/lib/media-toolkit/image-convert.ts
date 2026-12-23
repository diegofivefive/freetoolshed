export type ImageFormat = "jpg" | "png" | "webp" | "avif";

export const IMAGE_FORMATS: Record<ImageFormat, { label: string; mime: string; lossy: boolean; hint: string }> = {
  jpg: { label: "JPG", mime: "image/jpeg", lossy: true, hint: "Opens everywhere. No transparency." },
  png: { label: "PNG", mime: "image/png", lossy: false, hint: "Lossless with transparency. Large for photos." },
  webp: { label: "WebP", mime: "image/webp", lossy: true, hint: "Smaller than JPG, with transparency. All current browsers show it." },
  avif: { label: "AVIF", mime: "image/avif", lossy: true, hint: "The smallest files. Older software can't open it." },
};

export const ACCEPT_IMAGE = "image/*,.heic,.heif,.avif,.tif,.tiff,.svg,.bmp,.ico";

export type ResizeMode = "none" | "longest" | "width" | "height" | "percent";

export interface ImageOptions {
  format: ImageFormat;
  /** 1 to 100, for lossy formats. */
  quality: number;
  resize: ResizeMode;
  /** Pixels, or percent for "percent". */
  amount: number;
  /** Fills transparent areas in formats without transparency. */
  background: string;
}

/** Output size in pixels. Pixel modes shrink but never enlarge. */
export function targetSize(width: number, height: number, mode: ResizeMode, amount: number): { width: number; height: number } {
  if (mode === "none" || !(amount > 0)) return { width, height };
  const wanted =
    mode === "percent" ? amount / 100 : amount / (mode === "width" ? width : mode === "height" ? height : Math.max(width, height));
  const scale = mode === "percent" ? wanted : Math.min(1, wanted);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isHeic(file: { name: string; type: string }): boolean {
  return /\.(heic|heif)$/i.test(file.name) || /^image\/hei[cf]/.test(file.type);
}

export function isTiff(file: { name: string; type: string }): boolean {
  return /\.tiff?$/i.test(file.name) || file.type === "image/tiff";
}

/**
 * Formats this browser can save. Canvas silently falls back to PNG for types
 * it can't encode, so the only honest check is to encode one and look.
 */
export async function detectImageFormats(): Promise<Record<ImageFormat, boolean>> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2;
  canvas.getContext("2d")?.fillRect(0, 0, 2, 2);
  const check = (mime: string) =>
    new Promise<boolean>((resolve) => canvas.toBlob((blob) => resolve(blob?.type === mime), mime, 0.8));
  const [webp, avif] = await Promise.all([check("image/webp"), check("image/avif")]);
  return { jpg: true, png: true, webp, avif };
}

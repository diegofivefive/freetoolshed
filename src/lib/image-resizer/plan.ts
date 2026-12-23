export type SizeMode = "original" | "pixels" | "percent";
export type FitMode = "inside" | "fill" | "pad" | "stretch";
export type OutputFormat = "same" | "image/jpeg" | "image/png" | "image/webp";

export interface SizeSettings {
  mode: SizeMode;
  /** NaN means "leave it to the other side". */
  width: number;
  height: number;
  percent: number;
  fit: FitMode;
  /** Keep images that are already smaller at their own size. */
  noEnlarge: boolean;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where pixels come from and where they go. */
export interface Plan {
  width: number;
  height: number;
  source: Box;
  target: Box;
}

const px = (value: number) => Math.max(1, Math.round(value));

export function planResize(sourceWidth: number, sourceHeight: number, settings: SizeSettings): Plan {
  const all: Box = { x: 0, y: 0, width: sourceWidth, height: sourceHeight };
  const whole = (width: number, height: number): Plan => ({
    width: px(width),
    height: px(height),
    source: all,
    target: { x: 0, y: 0, width: px(width), height: px(height) },
  });
  if (settings.mode === "original") return whole(sourceWidth, sourceHeight);
  if (settings.mode === "percent") {
    const scale = settings.percent / 100;
    return whole(sourceWidth * scale, sourceHeight * scale);
  }

  const hasWidth = settings.width > 0;
  const hasHeight = settings.height > 0;
  if (!hasWidth && !hasHeight) return whole(sourceWidth, sourceHeight);
  const boxWidth = hasWidth ? settings.width : (sourceWidth * settings.height) / sourceHeight;
  const boxHeight = hasHeight ? settings.height : (sourceHeight * settings.width) / sourceWidth;
  const both = hasWidth && hasHeight;

  if (!both || settings.fit === "inside") {
    let scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight);
    if (settings.noEnlarge) scale = Math.min(1, scale);
    return whole(sourceWidth * scale, sourceHeight * scale);
  }
  if (settings.fit === "stretch") {
    if (settings.noEnlarge) return whole(Math.min(boxWidth, sourceWidth), Math.min(boxHeight, sourceHeight));
    return whole(boxWidth, boxHeight);
  }
  if (settings.fit === "fill") {
    let scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight);
    let [width, height] = [boxWidth, boxHeight];
    if (settings.noEnlarge && scale > 1) {
      // Keep the shape that was asked for, at the largest size the image can fill.
      width /= scale;
      height /= scale;
      scale = 1;
    }
    const cropWidth = Math.min(sourceWidth, px(width / scale));
    const cropHeight = Math.min(sourceHeight, px(height / scale));
    return {
      ...whole(width, height),
      source: {
        x: Math.floor((sourceWidth - cropWidth) / 2),
        y: Math.floor((sourceHeight - cropHeight) / 2),
        width: cropWidth,
        height: cropHeight,
      },
    };
  }
  // Pad: the canvas is always the size that was asked for.
  let scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight);
  if (settings.noEnlarge) scale = Math.min(1, scale);
  const width = Math.min(px(boxWidth), px(sourceWidth * scale));
  const height = Math.min(px(boxHeight), px(sourceHeight * scale));
  return {
    width: px(boxWidth),
    height: px(boxHeight),
    source: all,
    target: { x: Math.floor((px(boxWidth) - width) / 2), y: Math.floor((px(boxHeight) - height) / 2), width, height },
  };
}

export interface Encoded {
  size: number;
}

/**
 * Get a file at or under `target` bytes: first by lowering quality, then, when even the
 * lowest acceptable quality is too big, by shrinking the image.
 * `encode(scale, quality)` makes one attempt.
 */
export async function encodeToTarget<T extends Encoded>(
  target: number,
  encode: (scale: number, quality: number) => Promise<T>,
  hasQuality: boolean,
): Promise<{ result: T; scale: number; quality: number; reached: boolean }> {
  const lowest = 0.4;
  const highest = 0.95;
  let scale = 1;
  let smallest: { result: T; scale: number; quality: number } | null = null;
  for (let round = 0; round < 12; round++) {
    const top = await encode(scale, highest);
    if (top.size <= target) return { result: top, scale, quality: highest, reached: true };
    let floor = top;
    if (hasQuality) {
      floor = await encode(scale, lowest);
      if (floor.size <= target) {
        let best = { result: floor, quality: lowest };
        let [low, high] = [lowest, highest];
        for (let i = 0; i < 6; i++) {
          const quality = (low + high) / 2;
          const attempt = await encode(scale, quality);
          if (attempt.size <= target) {
            best = { result: attempt, quality };
            low = quality;
          } else high = quality;
        }
        return { ...best, scale, reached: true };
      }
    }
    if (!smallest || floor.size < smallest.result.size) smallest = { result: floor, scale, quality: lowest };
    // File size follows the pixel count, roughly.
    scale *= Math.min(0.9, Math.max(0.25, Math.sqrt(target / floor.size) * 0.97));
    if (scale < 0.01) break;
  }
  return { ...(smallest as { result: T; scale: number; quality: number }), reached: false };
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** The type to save as. Formats browsers can't write become PNG. */
export function outputType(format: OutputFormat, inputType: string): string {
  if (format !== "same") return format;
  return inputType in EXTENSIONS ? inputType : "image/png";
}

export function outputName(name: string, type: string, width: number, height: number): string {
  const stem = name.replace(/\.[^.]+$/, "") || "image";
  return `${stem}-${width}x${height}.${EXTENSIONS[type] ?? "png"}`;
}

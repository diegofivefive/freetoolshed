/** Measuring and drawing text with the browser's own fonts. Browser only. */

export const SANS_STACK = 'Helvetica, Arial, "Liberation Sans", sans-serif';

let measurer: CanvasRenderingContext2D | null = null;

/** Width of the text at size 1. */
export function measureUnitWidth(text: string, family = SANS_STACK, style = ""): number {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return text.length * 0.5;
  measurer.font = `${style} 100px ${family}`.trim();
  return measurer.measureText(text).width / 100;
}

export interface TextImage {
  png: Uint8Array;
  /** Size relative to the text size. */
  width: number;
  height: number;
  /** Distance from the top to the baseline, relative to the text size. */
  baseline: number;
}

/**
 * Text as a transparent PNG, for scripts the built-in PDF fonts can't write.
 * The box is always 1.6 text sizes tall with the baseline at 1.1.
 */
export async function textToImage(text: string, color: string, pixelSize = 96): Promise<TextImage> {
  const width = Math.max(measureUnitWidth(text), 0.1) + 0.2;
  const height = 1.6;
  const baseline = 1.1;
  const px = Math.min(pixelSize, 8000 / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * px);
  canvas.height = Math.ceil(height * px);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new RangeError("Canvas is out of memory");
  ctx.font = `${px}px ${SANS_STACK}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, canvas.width / 2, baseline * px);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  canvas.width = 0;
  if (!blob) throw new RangeError("Canvas is out of memory");
  return { png: new Uint8Array(await blob.arrayBuffer()), width, height, baseline };
}

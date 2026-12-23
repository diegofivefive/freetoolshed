import { canvasToBlob, freeCanvas } from "@/lib/pdf/view";
import { inkBounds, removePaper, strokeSegments, type InkPoint } from "@/lib/pdf/signature";

/** A finished signature: transparent PNG as a data URL, trimmed to the ink. */
export interface Signature {
  id: string;
  src: string;
  width: number;
  height: number;
  /** Kept in this browser. */
  saved: boolean;
}

export type SignatureImage = Pick<Signature, "src" | "width" | "height">;

export const INKS = [
  { value: "#111827", label: "Black" },
  { value: "#1d3fbb", label: "Blue" },
];

/** Drawing area in CSS pixels. */
export const PAD = { width: 560, height: 210 };

const SCRIPT_FONTS = [
  "Snell Roundhand",
  "Segoe Script",
  "Savoye LET",
  "Brush Script MT",
  "Bradley Hand",
  "Lucida Handwriting",
  "Ink Free",
  "Apple Chancery",
  "Dancing Script",
];

/** Script-like styles that exist on this device, as CSS font values without the size. */
export function findScriptFonts(): string[] {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return ["cursive"];
  const width = (family: string) => {
    ctx.font = `60px ${family}`;
    return ctx.measureText("Signature Qy").width;
  };
  const found = SCRIPT_FONTS.filter((font) =>
    ["monospace", "serif"].every((base) => Math.abs(width(`"${font}", ${base}`) - width(base)) > 0.5),
  ).map((font) => `"${font}", cursive`);
  const styles = found.slice(0, 5);
  if (styles.length < 3) styles.push("cursive");
  return [...styles, 'Georgia, "Times New Roman", serif'];
}

export function fontCss(family: string, size: number): string {
  // The plain serif is slanted so that it still looks like handwriting.
  return `${family.startsWith("Georgia") ? "italic " : ""}${size}px ${family}`;
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: InkPoint[][], color: string, scale: number): void {
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (const stroke of strokes) {
    for (const s of strokeSegments(stroke, 3.2)) {
      ctx.lineWidth = s.width * scale;
      ctx.beginPath();
      ctx.moveTo(s.x1 * scale, s.y1 * scale);
      ctx.lineTo(s.x2 * scale, s.y2 * scale);
      ctx.stroke();
    }
  }
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new RangeError("Canvas is out of memory");
  return [canvas, ctx];
}

/** Cut away the empty border. Null when nothing is visible. */
async function trim(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): Promise<SignatureImage | null> {
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const ink = inkBounds(data, canvas.width, canvas.height);
  if (!ink) return null;
  const [out, outCtx] = makeCanvas(ink.width + 8, ink.height + 8);
  outCtx.drawImage(canvas, 4 - ink.x, 4 - ink.y);
  const { width, height } = out;
  const blob = await canvasToBlob(out, "image/png");
  freeCanvas(out);
  freeCanvas(canvas);
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return { src, width, height };
}

export function imageFromStrokes(strokes: InkPoint[][], color: string): Promise<SignatureImage | null> {
  const scale = 2.5;
  const [canvas, ctx] = makeCanvas(PAD.width * scale, PAD.height * scale);
  drawStrokes(ctx, strokes, color, scale);
  return trim(canvas, ctx);
}

export function imageFromName(name: string, family: string, color: string): Promise<SignatureImage | null> {
  const size = 160;
  const [probe, probeCtx] = makeCanvas(1, 1);
  probeCtx.font = fontCss(family, size);
  const { width } = probeCtx.measureText(name);
  freeCanvas(probe);
  // Script letters reach far outside their measured box.
  const [canvas, ctx] = makeCanvas(Math.min(6000, width + size * 2), size * 3);
  ctx.font = fontCss(family, size);
  ctx.fillStyle = color;
  ctx.fillText(name, size, size * 1.8, canvas.width - size * 2);
  return trim(canvas, ctx);
}

/** `paper` from 0 to 255 is how light a pixel must be to vanish; null keeps the background. */
export async function imageFromFile(file: File, paper: number | null): Promise<SignatureImage | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const [canvas, ctx] = makeCanvas(bitmap.width * scale, bitmap.height * scale);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (paper !== null) {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    removePaper(pixels.data, paper);
    ctx.putImageData(pixels, 0, 0);
  }
  return trim(canvas, ctx);
}

const STORAGE_KEY = "fts-sign-pdf-signatures";

export function loadSaved(): Signature[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((entry: Partial<Signature> | null) =>
      entry && typeof entry.src === "string" && entry.src.startsWith("data:image/png") && Number(entry.width) > 0 && Number(entry.height) > 0
        ? [{ id: crypto.randomUUID(), src: entry.src, width: Number(entry.width), height: Number(entry.height), saved: true }]
        : [],
    );
  } catch {
    return [];
  }
}

/** Returns false when the browser refused to store them. */
export function storeSaved(signatures: Signature[]): boolean {
  try {
    const kept = signatures.filter((s) => s.saved).map(({ src, width, height }) => ({ src, width, height }));
    if (kept.length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
    return true;
  } catch {
    return false;
  }
}

import type { jsPDF } from "jspdf";
import type { PaperSize } from "./paper";

/** Drawing helpers shared by the invoice, pay stub and resume templates. */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export const INK: Rgb = { r: 30, g: 30, b: 30 };
export const BODY: Rgb = { r: 60, g: 60, b: 60 };
export const SOFT: Rgb = { r: 100, g: 100, b: 100 };
export const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export function hexToRgb(hex: string): Rgb {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) h = "2348dc";
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

/** Mix with white. 0.08 is a faint wash, 1 is the full color. */
export function tint(color: Rgb, strength: number): Rgb {
  const mix = (v: number) => Math.round(255 + (v - 255) * strength);
  return { r: mix(color.r), g: mix(color.g), b: mix(color.b) };
}

function luminance(color: Rgb): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** White or near-black, whichever reads better on the given background. */
export function readableOn(color: Rgb): Rgb {
  return luminance(color) > 0.42 ? INK : WHITE;
}

/** The color, darkened if needed until it can be read as text on white. */
export function textAccent(color: Rgb): Rgb {
  let current = color;
  while (luminance(current) > 0.3) {
    current = { r: Math.round(current.r * 0.9), g: Math.round(current.g * 0.9), b: Math.round(current.b * 0.9) };
  }
  return current;
}

export const rgbArray = ({ r, g, b }: Rgb): [number, number, number] => [r, g, b];

export async function createPdf(paper: PaperSize, title: string): Promise<jsPDF> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: paper, compress: true });
  doc.setProperties({ title, creator: "Free Tool Shed" });
  return doc;
}

export const pageWidth = (doc: jsPDF) => doc.internal.pageSize.getWidth();
export const pageHeight = (doc: jsPDF) => doc.internal.pageSize.getHeight();

/** Height of one line of text in mm. */
export const lineHeight = (pt: number, spacing = 1.3) => pt * 0.3528 * spacing;

interface TextOptions {
  size: number;
  color?: Rgb;
  bold?: boolean;
  font?: string;
  /** Wrap to this width in mm. */
  width?: number;
  align?: "left" | "right" | "center";
  spacing?: number;
  /** Called before each line; returns the y to use, e.g. after adding a page. */
  breakPage?: (y: number, needed: number) => number;
}

/** Draw wrapped text with the first baseline at y. Returns the next baseline. */
export function drawText(doc: jsPDF, text: string, x: number, y: number, options: TextOptions): number {
  const { size, color = BODY, bold = false, font = "helvetica", width, align = "left", spacing = 1.3 } = options;
  const apply = () => {
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color.r, color.g, color.b);
  };
  apply();
  const step = lineHeight(size, spacing);
  const lines: string[] = width
    ? (doc.splitTextToSize(text, width) as string[])
    : text.split("\n");
  let nextY = y;
  for (const line of lines) {
    if (options.breakPage) {
      nextY = options.breakPage(nextY, step);
      apply();
    }
    if (line) doc.text(line, x, nextY, { align });
    nextY += step;
  }
  return nextY;
}

/** How tall drawText would be, in mm. */
export function measureText(doc: jsPDF, text: string, width: number, size: number, bold = false, spacing = 1.3): number {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(size);
  return (doc.splitTextToSize(text, width) as string[]).length * lineHeight(size, spacing);
}

/** Largest size, down to a floor, at which the text fits on one line. */
export function fitFontSize(doc: jsPDF, text: string, width: number, size: number, min: number, font = "helvetica", style = "bold"): number {
  doc.setFont(font, style);
  let current = size;
  doc.setFontSize(current);
  while (current > min && doc.getTextWidth(text) > width) {
    current -= 0.5;
    doc.setFontSize(current);
  }
  return current;
}

/** Place an image inside a box without stretching it. Null if it can't be read. */
export function drawImage(
  doc: jsPDF,
  dataUrl: string | null,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } | null {
  if (!dataUrl) return null;
  try {
    const props = doc.getImageProperties(dataUrl);
    const scale = Math.min(maxWidth / props.width, maxHeight / props.height);
    const width = props.width * scale;
    const height = props.height * scale;
    doc.addImage(dataUrl, props.fileType, x, y, width, height);
    return { width, height };
  } catch {
    return null;
  }
}

/** Where the last jspdf-autotable table ended. */
export function tableEnd(doc: jsPDF): number {
  return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

/** "INV-0001 · Page 1 of 3" at the foot of each page, when there is more than one. */
export function drawPageNumbers(doc: jsPDF, label: string, firstPage = 1): void {
  const last = doc.getNumberOfPages();
  const count = last - firstPage + 1;
  if (count < 2) return;
  for (let page = firstPage; page <= last; page++) {
    doc.setPage(page);
    const text = `Page ${page - firstPage + 1} of ${count}`;
    drawText(doc, label ? `${label}  ·  ${text}` : text, pageWidth(doc) / 2, pageHeight(doc) - 9, {
      size: 7.5,
      color: { r: 130, g: 130, b: 130 },
      align: "center",
    });
  }
}

import { FONT_FAMILY } from "./constants";
import type { FlowchartNode } from "./types";

let context: CanvasRenderingContext2D | null | undefined;

export function textWidth(text: string, size: number, bold: boolean): number {
  if (context === undefined) {
    context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  }
  // Without a canvas (in tests), half the font size per character is close enough.
  if (!context) return text.length * size * 0.5;
  context.font = `${bold ? "bold " : ""}${size}px ${FONT_FAMILY}`;
  return context.measureText(text).width;
}

/** Split text into lines that fit, breaking words only when they are too long by themselves. */
export function wrapText(text: string, maxWidth: number, width: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (let word of paragraph.split(" ")) {
      const joined = line ? `${line} ${word}` : word;
      if (width(joined) <= maxWidth) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      while (width(word) > maxWidth && [...word].length > 1) {
        const letters = [...word];
        let count = letters.length - 1;
        while (count > 1 && width(letters.slice(0, count).join("")) > maxWidth) count--;
        lines.push(letters.slice(0, count).join(""));
        word = letters.slice(count).join("");
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

/** The part of a shape that text may use, relative to its top-left corner. */
export function textArea({ shape, width, height }: Pick<FlowchartNode, "shape" | "width" | "height">) {
  const inset = (x: number, top = 0, bottom = 0) => ({
    x,
    y: top,
    width: Math.max(10, width - x * 2),
    height: Math.max(10, height - top - bottom),
  });
  switch (shape) {
    case "decision":
      return inset(width * 0.2);
    case "io":
    case "preparation":
      return inset(width * 0.15 + 2);
    case "predefined-process":
      return inset(width * 0.1 + 6);
    case "database":
      return inset(8, height * 0.24);
    case "document":
      return inset(10, 0, height * 0.15);
    case "manual-input":
      return inset(10, height * 0.15);
    case "connector":
      return inset(2);
    default:
      return inset(12);
  }
}

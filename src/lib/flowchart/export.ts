import { FONT_FAMILY } from "./constants";
import type { Box } from "./geometry";
import { diagramBounds, drawDiagram, type Drawing, type PathPart, type TextPart } from "./scene";
import type { FlowchartDiagram } from "./types";

const MARGIN = 24;
/** Browsers refuse larger canvases, or run out of memory. */
const MAX_PIXELS = 100_000_000;
const MAX_SIDE = 16000;

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const n = (value: number) => String(Math.round(value * 100) / 100);

function pageBox(diagram: FlowchartDiagram): Box {
  const bounds = diagramBounds(diagram) ?? { x: 0, y: 0, width: 200, height: 100 };
  return {
    x: Math.floor(bounds.x - MARGIN),
    y: Math.floor(bounds.y - MARGIN),
    width: Math.ceil(bounds.width + MARGIN * 2),
    height: Math.ceil(bounds.height + MARGIN * 2),
  };
}

export const ANCHOR_FOR = { left: "start", center: "middle", right: "end" } as const;

function partToSvg(part: PathPart | TextPart): string {
  const opacity = part.opacity < 1 ? ` opacity="${part.opacity}"` : "";
  if (part.kind === "path") {
    const move = part.x || part.y ? ` transform="translate(${n(part.x)} ${n(part.y)})"` : "";
    const stroke = part.stroke
      ? ` stroke="${escapeXml(part.stroke)}" stroke-width="${n(part.width)}" stroke-linejoin="round"`
      : "";
    const dash = part.dash.length > 0 ? ` stroke-dasharray="${part.dash.map(n).join(" ")}"` : "";
    return `<path d="${part.d}"${move} fill="${escapeXml(part.fill ?? "none")}"${stroke}${dash}${opacity}/>`;
  }
  const lines = part.lines
    .map((line, i) => `<tspan x="${n(part.x)}" y="${n(part.y + i * part.lineHeight)}">${escapeXml(line)}</tspan>`)
    .join("");
  return `<text font-family="${FONT_FAMILY}" font-size="${part.size}"${part.bold ? ' font-weight="bold"' : ""} fill="${escapeXml(part.color)}" text-anchor="${ANCHOR_FOR[part.align]}"${opacity}>${lines}</text>`;
}

/** A standalone SVG file. */
export function toSvg(diagram: FlowchartDiagram, transparent = false): { svg: string; width: number; height: number } {
  const box = pageBox(diagram);
  const paper = diagram.backgroundColor;
  const drawings = drawDiagram(diagram, transparent ? null : paper).map(({ parts, rotation, center }) => {
    const turn = rotation ? ` transform="rotate(${n(rotation)} ${n(center.x)} ${n(center.y)})"` : "";
    return `<g${turn}>${parts.map(partToSvg).join("")}</g>`;
  });
  const background = transparent
    ? ""
    : `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="${escapeXml(paper)}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}"><title>${escapeXml(diagram.name)}</title>${background}${drawings.join("")}</svg>`;
  return { svg, width: box.width, height: box.height };
}

/** Pixel size of a PNG, reduced when the browser couldn't make it. */
export function pngSize(width: number, height: number, scale: number): { width: number; height: number; scale: number } {
  const fit = Math.min(scale, MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)));
  return { width: Math.round(width * fit), height: Math.round(height * fit), scale: fit };
}

export async function toPng(diagram: FlowchartDiagram, scale: number, transparent = false): Promise<Blob> {
  const { svg, width, height } = toSvg(diagram, transparent);
  const size = pngSize(width, height, scale);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")?.drawImage(image, 0, 0, size.width, size.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture is too large."))), "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type PaperSize = "a4" | "letter" | "fit";
const PAPER: Record<Exclude<PaperSize, "fit">, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };

/**
 * A PDF made of shapes and real text, sharp at any size. The built-in PDF font
 * only covers western European letters; `picture` is used for anything else.
 */
export async function toPdf(
  diagram: FlowchartDiagram,
  paper: PaperSize,
  picture: () => Promise<Blob>,
): Promise<Blob> {
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  doc.setTitle(diagram.name);
  const box = pageBox(diagram);
  // Screen pixels are 1/96 inch, PDF points 1/72.
  let size: [number, number] = [box.width * 0.75, box.height * 0.75];
  let scale = 0.75;
  if (paper !== "fit") {
    const [short, long] = PAPER[paper];
    size = box.width > box.height ? [long, short] : [short, long];
    scale = Math.min(0.75, (size[0] - 40) / box.width, (size[1] - 40) / box.height);
  }
  const page = doc.addPage(size);
  const left = (size[0] - box.width * scale) / 2;
  const bottom = (size[1] - box.height * scale) / 2;
  const regular = await doc.embedFont(lib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(lib.StandardFonts.HelveticaBold);

  const drawings = drawDiagram(diagram, diagram.backgroundColor);
  const encodable = (text: string) => {
    try {
      regular.encodeText(text);
      return true;
    } catch {
      return false;
    }
  };
  const texts = drawings.flatMap(({ parts }) => parts.flatMap((part) => (part.kind === "text" ? part.lines : [])));
  if (!texts.every(encodable)) {
    const image = await doc.embedPng(await (await picture()).arrayBuffer());
    page.drawImage(image, { x: left, y: bottom, width: box.width * scale, height: box.height * scale });
  } else {
    const colorOf = (value: string) => {
      const [r, g, b] = parseColor(value);
      return lib.rgb(r / 255, g / 255, b / 255);
    };
    page.drawRectangle({ x: 0, y: 0, width: size[0], height: size[1], color: colorOf(diagram.backgroundColor) });
    // From here on, draw in diagram coordinates with y pointing up.
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.concatTransformationMatrix(scale, 0, 0, scale, left - box.x * scale, bottom + (box.y + box.height) * scale),
      lib.setLineJoin(lib.LineJoinStyle.Round),
    );
    for (const drawing of drawings) drawForPdf(drawing);
    page.pushOperators(lib.popGraphicsState());

    function drawForPdf({ parts, rotation, center }: Drawing) {
      page.pushOperators(lib.pushGraphicsState());
      if (rotation) {
        page.pushOperators(
          lib.translate(center.x, -center.y),
          lib.rotateDegrees(-rotation),
          lib.translate(-center.x, center.y),
        );
      }
      for (const part of parts) {
        if (part.kind === "path") {
          page.drawSvgPath(part.d, {
            x: part.x,
            y: -part.y,
            color: part.fill ? colorOf(part.fill) : undefined,
            opacity: part.opacity,
            borderColor: part.stroke ? colorOf(part.stroke) : undefined,
            borderWidth: part.stroke ? part.width : 0,
            borderDashArray: part.dash.length > 0 ? part.dash : undefined,
            borderOpacity: part.opacity,
          });
          continue;
        }
        const font = part.bold ? bold : regular;
        for (const [i, line] of part.lines.entries()) {
          const width = font.widthOfTextAtSize(line, part.size);
          const shift = part.align === "left" ? 0 : part.align === "right" ? width : width / 2;
          page.drawText(line, {
            x: part.x - shift,
            y: -(part.y + i * part.lineHeight),
            size: part.size,
            font,
            color: colorOf(part.color),
            opacity: part.opacity,
          });
        }
      }
      page.pushOperators(lib.popGraphicsState());
    }
  }
  return new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}

const NAMED: Record<string, string> = { black: "#000000", white: "#ffffff", gray: "#808080", red: "#ff0000", green: "#008000", blue: "#0000ff" };

/** Red, green and blue from 0 to 255. Unknown names count as black. */
export function parseColor(value: string): [number, number, number] {
  let hex = (NAMED[value.toLowerCase()] ?? value).replace("#", "");
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((digit) => digit + digit).join("");
  const number = /^[0-9a-f]{6}/i.test(hex) ? parseInt(hex.slice(0, 6), 16) : 0;
  return [number >> 16, (number >> 8) & 255, number & 255];
}

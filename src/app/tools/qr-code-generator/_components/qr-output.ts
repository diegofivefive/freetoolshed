import type { QrMatrix } from "@/lib/qr-code-generator/matrix";
import {
  buildPath,
  placeLogo,
  type LogoImage,
  type QrDesign,
} from "@/lib/qr-code-generator/render";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image couldn't be opened."));
    image.src = url;
  });
}

/** Redraw any picture the browser can open as a PNG no larger than 640 pixels. */
export async function readLogo(file: File): Promise<LogoImage> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    // SVG files without a size report 0 in some browsers.
    const width = image.naturalWidth || 640;
    const height = image.naturalHeight || 640;
    const vector = file.type === "image/svg+xml";
    const scale = vector ? 640 / Math.max(width, height) : Math.min(1, 640 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser couldn't draw the logo.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { url: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function renderPng(
  matrix: QrMatrix,
  design: QrDesign,
  logo: LogoImage | null,
  pixels: number,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = pixels;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser couldn't draw the image.");
  if (design.background) {
    context.fillStyle = design.background;
    context.fillRect(0, 0, pixels, pixels);
  }
  // Whole pixels per module keep the edges sharp; what is left over widens the margin.
  const total = matrix.size + design.quietZone * 2;
  const scale = Math.max(1, Math.floor(pixels / total));
  const offset = Math.floor((pixels - scale * total) / 2);
  context.setTransform(scale, 0, 0, scale, offset, offset);
  context.fillStyle = design.foreground;
  context.fill(new Path2D(buildPath(matrix, design)));
  const place = logo && placeLogo(matrix, design, logo);
  if (logo && place) {
    context.imageSmoothingQuality = "high";
    context.drawImage(await loadImage(logo.url), place.x, place.y, place.width, place.height);
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The image couldn't be saved. Try a smaller size."))),
      "image/png",
    ),
  );
}

import type { QrMatrix } from "./matrix";

export type ModuleStyle = "square" | "rounded" | "dots";

export interface QrDesign {
  style: ModuleStyle;
  foreground: string;
  /** null for a transparent background. */
  background: string | null;
  /** Empty modules around the code. The standard asks for 4. */
  quietZone: number;
  /** Logo width as a share of the code's width, or 0 for none. */
  logoShare: number;
}

export interface LogoBox {
  /** Position and size in modules, measured from the code's corner. */
  start: number;
  size: number;
}

/** The centered square of modules left blank for a logo. */
export function getLogoBox(moduleCount: number, share: number): LogoBox | null {
  if (share <= 0) return null;
  // Same parity as the code, so the box is exactly centered on whole modules.
  let size = Math.round(moduleCount * share);
  if (size % 2 !== moduleCount % 2) size += 1;
  return { start: (moduleCount - size) / 2, size };
}

const n = (value: number) => String(Math.round(value * 1000) / 1000);

function roundedRect(x: number, y: number, size: number, radii: [number, number, number, number]) {
  const [tl, tr, br, bl] = radii;
  const corner = (r: number, dx: number, dy: number) =>
    r > 0 ? `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}` : "";
  return (
    `M${n(x + tl)} ${n(y)}h${n(size - tl - tr)}${corner(tr, tr, tr)}` +
    `v${n(size - tr - br)}${corner(br, -br, br)}` +
    `h${n(-(size - br - bl))}${corner(bl, -bl, -bl)}` +
    `v${n(-(size - bl - tl))}${corner(tl, tl, -tl)}z`
  );
}

/** Same square drawn the other way round, which cuts a hole in the shape around it. */
function hole(x: number, y: number, size: number, r: number) {
  const corner = (dx: number, dy: number) => (r > 0 ? `a${n(r)} ${n(r)} 0 0 0 ${n(dx)} ${n(dy)}` : "");
  const side = n(size - 2 * r);
  return (
    `M${n(x + r)} ${n(y)}${corner(-r, r)}v${side}${corner(r, r)}` +
    `h${side}${corner(r, -r)}v-${side}${corner(-r, -r)}z`
  );
}

/** One SVG path for every dark module, in module units, including the quiet zone offset. */
export function buildPath(matrix: QrMatrix, design: QrDesign): string {
  const { size } = matrix;
  const q = design.quietZone;
  const box = getLogoBox(size, design.logoShare);
  const inLogo = (row: number, col: number) =>
    box !== null &&
    row >= box.start &&
    row < box.start + box.size &&
    col >= box.start &&
    col < box.start + box.size;
  const inFinder = (row: number, col: number) =>
    (row < 7 && (col < 7 || col >= size - 7)) || (row >= size - 7 && col < 7);
  const dark = (row: number, col: number) =>
    row >= 0 &&
    col >= 0 &&
    row < size &&
    col < size &&
    matrix.isDark(row, col) &&
    !inLogo(row, col);

  const parts: string[] = [];
  if (design.style === "square") {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (!dark(row, col)) continue;
        const from = col;
        while (dark(row, col + 1)) col++;
        parts.push(`M${from + q} ${row + q}h${col - from + 1}v1h-${col - from + 1}z`);
      }
    }
    return parts.join("");
  }

  // The three corner squares stay solid in every style: scanners look for them first.
  const eye = design.style === "dots" ? 2 : 1.6;
  for (const [row, col] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    const x = col + q;
    const y = row + q;
    parts.push(roundedRect(x, y, 7, [eye, eye, eye, eye]));
    parts.push(hole(x + 1, y + 1, 5, eye - 0.8));
    const pupil = design.style === "dots" ? 1.2 : 0.8;
    parts.push(roundedRect(x + 2, y + 2, 3, [pupil, pupil, pupil, pupil]));
  }

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!dark(row, col) || inFinder(row, col)) continue;
      if (design.style === "dots") {
        const r = 0.46;
        parts.push(roundedRect(col + q + 0.5 - r, row + q + 0.5 - r, r * 2, [r, r, r, r]));
        continue;
      }
      const up = dark(row - 1, col);
      const down = dark(row + 1, col);
      const left = dark(row, col - 1);
      const right = dark(row, col + 1);
      const r = 0.5;
      parts.push(
        roundedRect(col + q, row + q, 1, [
          up || left ? 0 : r,
          up || right ? 0 : r,
          down || right ? 0 : r,
          down || left ? 0 : r,
        ]),
      );
    }
  }
  return parts.join("");
}

export interface LogoImage {
  /** data: URL of a PNG */
  url: string;
  width: number;
  height: number;
}

/** Where the logo goes, in module units, keeping its shape and a small gap around it. */
export function placeLogo(matrix: QrMatrix, design: QrDesign, logo: LogoImage) {
  const box = getLogoBox(matrix.size, design.logoShare);
  if (!box) return null;
  const room = box.size - 1;
  const scale = room / Math.max(logo.width, logo.height);
  const width = logo.width * scale;
  const height = logo.height * scale;
  const middle = design.quietZone + matrix.size / 2;
  return { x: middle - width / 2, y: middle - height / 2, width, height };
}

export function buildSvg(
  matrix: QrMatrix,
  design: QrDesign,
  logo: LogoImage | null,
  pixels: number,
): string {
  const total = matrix.size + design.quietZone * 2;
  const place = logo ? placeLogo(matrix, design, logo) : null;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${total} ${total}">`,
    design.background ? `<rect width="${total}" height="${total}" fill="${design.background}"/>` : "",
    `<path fill="${design.foreground}"${design.style === "square" ? ' shape-rendering="crispEdges"' : ""} d="${buildPath(matrix, design)}"/>`,
    logo && place
      ? `<image x="${n(place.x)}" y="${n(place.y)}" width="${n(place.width)}" height="${n(place.height)}" href="${logo.url}"/>`
      : "",
    "</svg>",
  ].join("");
}

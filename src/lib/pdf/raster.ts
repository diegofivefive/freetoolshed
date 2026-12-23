/** Raw PDF image data: undoing predictors and expanding to RGBA. */

export interface PredictorParams {
  predictor: number;
  colors: number;
  bits: number;
  columns: number;
}

/** Undo a PNG or TIFF predictor. Returns null for combinations that aren't supported. */
export function undoPredictor(data: Uint8Array, params: PredictorParams): Uint8Array | null {
  const { predictor, colors, bits, columns } = params;
  if (predictor <= 1) return data;
  const bpp = Math.max(1, (colors * bits) >> 3);
  const row = Math.ceil((colors * bits * columns) / 8);
  if (predictor === 2) {
    if (bits !== 8) return null;
    const out = data.slice();
    for (let start = 0; start < out.length; start += row) {
      const end = Math.min(start + row, out.length);
      for (let i = start + bpp; i < end; i++) out[i] = (out[i] + out[i - bpp]) & 255;
    }
    return out;
  }
  const rows = Math.floor(data.length / (row + 1));
  const out = new Uint8Array(rows * row);
  for (let y = 0; y < rows; y++) {
    const type = data[y * (row + 1)];
    const from = y * (row + 1) + 1;
    const to = y * row;
    for (let x = 0; x < row; x++) {
      const left = x >= bpp ? out[to + x - bpp] : 0;
      const up = y > 0 ? out[to + x - row] : 0;
      const corner = x >= bpp && y > 0 ? out[to + x - row - bpp] : 0;
      let add = 0;
      if (type === 1) add = left;
      else if (type === 2) add = up;
      else if (type === 3) add = (left + up) >> 1;
      else if (type === 4) {
        const p = left + up - corner;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        add = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      } else if (type !== 0) return null;
      out[to + x] = (data[from + x] + add) & 255;
    }
  }
  return out;
}

/** 8-bit gray, RGB or palette samples to opaque RGBA. Null when there is too little data. */
export function samplesToRgba(
  data: Uint8Array,
  width: number,
  height: number,
  components: 1 | 3,
  palette?: { data: Uint8Array; components: 1 | 3 },
): Uint8ClampedArray<ArrayBuffer> | null {
  const count = width * height;
  if (data.length < count * components) return null;
  const out = new Uint8ClampedArray(count * 4);
  for (let i = 0, j = 0; i < count; i++, j += 4) {
    let source = data;
    let at = i * components;
    let gray = components === 1;
    if (palette) {
      source = palette.data;
      at = data[i] * palette.components;
      gray = palette.components === 1;
    }
    out[j] = source[at];
    out[j + 1] = source[gray ? at : at + 1];
    out[j + 2] = source[gray ? at : at + 2];
    out[j + 3] = 255;
  }
  return out;
}

/** Average blocks of an 8-bit single-channel image. For soft masks. */
export function shrinkGray(
  data: Uint8Array,
  width: number,
  height: number,
  toWidth: number,
  toHeight: number,
): Uint8Array {
  const out = new Uint8Array(toWidth * toHeight);
  for (let y = 0; y < toHeight; y++) {
    const y0 = Math.floor((y * height) / toHeight);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / toHeight));
    for (let x = 0; x < toWidth; x++) {
      const x0 = Math.floor((x * width) / toWidth);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / toWidth));
      let sum = 0;
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) sum += data[sy * width + sx];
      out[y * toWidth + x] = Math.round(sum / ((y1 - y0) * (x1 - x0)));
    }
  }
  return out;
}

/** Pixels needed to show `pixels` across `points` at `dpi`. Never more than there are. */
export function targetPixels(pixels: number, points: number | undefined, dpi: number): number {
  if (!points) return pixels;
  return Math.min(pixels, Math.max(1, Math.ceil((points / 72) * dpi)));
}

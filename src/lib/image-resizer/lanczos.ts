/** Gives one source row at a time as RGBA bytes. Rows are asked for in increasing order. */
export type RowReader = (y: number) => Uint8ClampedArray;

interface Weights {
  /** First source pixel for each output pixel. */
  start: Int32Array;
  count: Int32Array;
  values: Float32Array;
  /** Most source pixels any output pixel uses. */
  size: number;
}

const RADIUS = 3;

function lanczos(x: number): number {
  if (x === 0) return 1;
  if (Math.abs(x) >= RADIUS) return 0;
  const a = Math.PI * x;
  return (RADIUS * Math.sin(a) * Math.sin(a / RADIUS)) / (a * a);
}

/** When shrinking, the kernel widens so that every source pixel counts. That avoids jagged, shimmering detail. */
export function buildWeights(source: number, target: number): Weights {
  const ratio = source / target;
  const stretch = Math.max(1, ratio);
  const support = RADIUS * stretch;
  const size = Math.min(source, Math.ceil(support * 2) + 2);
  const start = new Int32Array(target);
  const count = new Int32Array(target);
  const values = new Float32Array(target * size);
  for (let i = 0; i < target; i++) {
    const center = (i + 0.5) * ratio - 0.5;
    const first = Math.max(0, Math.ceil(center - support));
    const last = Math.min(source - 1, Math.floor(center + support));
    let total = 0;
    for (let j = first; j <= last; j++) total += lanczos((j - center) / stretch);
    start[i] = first;
    count[i] = last - first + 1;
    for (let j = first; j <= last; j++) values[i * size + j - first] = lanczos((j - center) / stretch) / total;
  }
  return { start, count, values, size };
}

/**
 * Lanczos resampling with colors weighted by opacity, so transparent edges don't
 * pick up dark fringes. Only the rows in use are kept in memory.
 */
export async function resample(
  read: RowReader,
  source: { width: number; height: number },
  target: { width: number; height: number },
  /** Called now and then, to let the page breathe and to report progress from 0 to 1. */
  pause?: (progress: number) => Promise<void>,
): Promise<Uint8ClampedArray<ArrayBuffer>> {
  const { width, height } = target;
  const out = new Uint8ClampedArray(width * height * 4);
  const across = buildWeights(source.width, width);
  const down = buildWeights(source.height, height);
  const ring: Float32Array[] = Array.from({ length: down.size }, () => new Float32Array(width * 4));
  let nextRow = 0;
  let last = performance.now();
  const sums = new Float32Array(width * 4);

  for (let y = 0; y < height; y++) {
    const first = down.start[y];
    const end = first + down.count[y];
    // Rows that no output row needs are still read, to keep the reader in order.
    for (; nextRow < end; nextRow++) {
      if (nextRow >= first) resampleRow(read(nextRow), ring[nextRow % down.size], across, width);
    }
    sums.fill(0);
    for (let row = first; row < end; row++) {
      const weight = down.values[y * down.size + row - first];
      const line = ring[row % down.size];
      for (let i = 0; i < sums.length; i++) sums[i] += line[i] * weight;
    }
    const offset = y * width * 4;
    for (let i = 0; i < sums.length; i += 4) {
      const alpha = Math.min(255, sums[i + 3]);
      if (alpha <= 0) continue;
      const scale = 255 / alpha;
      out[offset + i] = sums[i] * scale;
      out[offset + i + 1] = sums[i + 1] * scale;
      out[offset + i + 2] = sums[i + 2] * scale;
      out[offset + i + 3] = alpha;
    }
    if (pause && performance.now() - last > 40) {
      await pause((y + 1) / height);
      last = performance.now();
    }
  }
  return out;
}

function resampleRow(row: Uint8ClampedArray, line: Float32Array, { start, count, values, size }: Weights, width: number) {
  for (let x = 0; x < width; x++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    let from = start[x] * 4;
    const base = x * size;
    for (let j = 0; j < count[x]; j++, from += 4) {
      const alpha = row[from + 3] * values[base + j];
      a += alpha;
      r += row[from] * alpha;
      g += row[from + 1] * alpha;
      b += row[from + 2] * alpha;
    }
    const i = x * 4;
    line[i] = r / 255;
    line[i + 1] = g / 255;
    line[i + 2] = b / 255;
    line[i + 3] = a;
  }
}

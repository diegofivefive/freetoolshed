/** Lowest and highest samples per block, so long tracks draw quickly at any zoom. */
export interface Peaks {
  block: number;
  min: Float32Array;
  max: Float32Array;
}

export function buildPeaks(data: Float32Array, block = 256): Peaks {
  const count = Math.ceil(data.length / block);
  const min = new Float32Array(count);
  const max = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let lo = 1;
    let hi = -1;
    const end = Math.min(data.length, (i + 1) * block);
    for (let j = i * block; j < end; j++) {
      if (data[j] < lo) lo = data[j];
      if (data[j] > hi) hi = data[j];
    }
    min[i] = lo;
    max[i] = hi;
  }
  return { block, min, max };
}

/** Lowest and highest sample between two positions. */
export function peakBetween(data: Float32Array, peaks: Peaks, from: number, to: number): [number, number] {
  const start = Math.max(0, Math.floor(from));
  const end = Math.min(data.length, Math.max(start + 1, Math.ceil(to)));
  let lo = 1;
  let hi = -1;
  if (end - start > peaks.block * 4) {
    const last = Math.ceil(end / peaks.block);
    for (let i = Math.floor(start / peaks.block); i < last; i++) {
      if (peaks.min[i] < lo) lo = peaks.min[i];
      if (peaks.max[i] > hi) hi = peaks.max[i];
    }
  } else {
    for (let i = start; i < end; i++) {
      if (data[i] < lo) lo = data[i];
      if (data[i] > hi) hi = data[i];
    }
  }
  return lo > hi ? [0, 0] : [lo, hi];
}

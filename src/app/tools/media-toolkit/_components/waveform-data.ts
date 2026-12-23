import type { JobOptions } from "@/lib/media-toolkit/engine";
import { decodeForWaveform } from "@/lib/media-toolkit/jobs";

export interface Peaks {
  /** Loudest sample in each slice, 0 to 1. */
  data: Float32Array;
  perSecond: number;
  duration: number;
}

const NATIVE_RATE = 8000;
const ENGINE_RATE = 4000;

function reduce(length: number, rate: number, duration: number, level: (i: number) => number): Peaks {
  const perSecond = duration > 1200 ? 50 : 200;
  const size = rate / perSecond;
  const data = new Float32Array(Math.ceil(length / size));
  let loudest = 0;
  for (let i = 0; i < length; i++) {
    const v = level(i);
    const slot = Math.floor(i / size);
    if (v > data[slot]) data[slot] = v;
    if (v > loudest) loudest = v;
  }
  // Quiet recordings are scaled up so their shape can be seen.
  if (loudest > 0.01) for (let i = 0; i < data.length; i++) data[i] /= loudest;
  return { data, perSecond, duration };
}

/** Peaks for drawing. Uses the browser's decoder, or ffmpeg for long files and formats it can't open. */
export async function loadPeaks(file: File, duration: number | undefined, job: JobOptions): Promise<Peaks> {
  if (duration && duration < 3600 && file.size < 300 * 1024 * 1024) {
    try {
      const context = new OfflineAudioContext(1, 1, NATIVE_RATE);
      const audio = await context.decodeAudioData(await file.arrayBuffer());
      const channels = Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, c) => audio.getChannelData(c));
      return reduce(audio.length, NATIVE_RATE, audio.duration, (i) => Math.max(...channels.map((c) => Math.abs(c[i]))));
    } catch {
      job.signal?.throwIfAborted();
    }
  }
  const { samples, duration: length } = await decodeForWaveform(file, ENGINE_RATE, job);
  return reduce(samples.length, ENGINE_RATE, length, (i) => Math.abs(samples[i] - 128) / 128);
}

import { clipDuration, clipLength, fromAudioBuffer, render, sliceClip, spliceClip, toAudioBuffer } from "./clip";
import { fft } from "./fft";
import type { Clip, Region } from "./types";

export interface EqBand {
  type: BiquadFilterType;
  frequency: number;
  gain: number;
  Q: number;
}

export interface CompressorSettings {
  threshold: number;
  knee: number;
  ratio: number;
  attack: number;
  release: number;
}

export type Effect =
  | { id: "fadeIn" }
  | { id: "fadeOut" }
  | { id: "reverse" }
  | { id: "volume"; db: number }
  | { id: "normalize"; db: number }
  | { id: "denoise"; strength: number }
  | { id: "speed"; rate: number; keepPitch: boolean }
  | { id: "eq"; bands: EqBand[] }
  | { id: "compress"; settings: CompressorSettings };

const fromDb = (db: number) => 10 ** (db / 20);

function mapSamples(clip: Clip, change: (sample: number, index: number, length: number) => number): Clip {
  return {
    ...clip,
    channels: clip.channels.map((data) => {
      const out = new Float32Array(data.length);
      for (let i = 0; i < data.length; i++) out[i] = change(data[i], i, data.length);
      return out;
    }),
  };
}

export function clipPeak(clip: Clip): number {
  let peak = 0;
  for (const data of clip.channels) {
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  }
  return peak;
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const FRAME = 2048;
const HOP = FRAME / 4;

/**
 * Spectral noise reduction: learns the steady background in each frequency band
 * from its quietest moments, then turns down whatever is close to that level.
 */
async function denoiseChannel(data: Float32Array<ArrayBuffer>, strength: number): Promise<Float32Array<ArrayBuffer>> {
  if (data.length < FRAME || strength <= 0) return data;
  const window = Float32Array.from({ length: FRAME }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FRAME)));
  const padded = new Float32Array(data.length + FRAME * 2);
  padded.set(data, FRAME);
  const frames = Math.floor((padded.length - FRAME) / HOP) + 1;
  const bins = FRAME / 2 + 1;
  const re = new Float32Array(FRAME);
  const im = new Float32Array(FRAME);
  const load = (frame: number) => {
    for (let i = 0; i < FRAME; i++) re[i] = padded[frame * HOP + i] * window[i];
    im.fill(0);
    fft(re, im);
  };

  // Sample up to 400 frames that lie fully inside the audio for the noise level.
  const firstFull = FRAME / HOP;
  const lastFull = Math.max(firstFull, Math.floor(data.length / HOP));
  const step = Math.max(1, Math.floor((lastFull - firstFull + 1) / 400));
  const levels: number[][] = Array.from({ length: bins }, () => []);
  for (let f = firstFull; f <= lastFull; f += step) {
    load(f);
    for (let k = 0; k < bins; k++) levels[k].push(Math.hypot(re[k], im[k]));
  }
  const noise = levels.map((values) => {
    values.sort((a, b) => a - b);
    return values[Math.floor(values.length * 0.2)] ?? 0;
  });

  const out = new Float32Array(padded.length);
  const gains = new Float32Array(bins).fill(1);
  const floor = 1 - strength * 0.95;
  for (let f = 0; f < frames; f++) {
    if (f % 500 === 499) await pause();
    load(f);
    for (let k = 0; k < bins; k++) {
      const level = Math.hypot(re[k], im[k]);
      const wanted = level > 0 ? Math.max(floor, 1 - (noise[k] * (1 + 2 * strength)) / level) : floor;
      // Open quickly, close slowly, so quiet word endings aren't chopped.
      gains[k] = wanted > gains[k] ? wanted : gains[k] * 0.7 + wanted * 0.3;
      re[k] *= gains[k];
      im[k] *= gains[k];
      if (k > 0 && k < FRAME / 2) {
        re[FRAME - k] = re[k];
        im[FRAME - k] = -im[k];
      }
    }
    fft(re, im, true);
    // Squared window at 75% overlap adds up to 2.
    for (let i = 0; i < FRAME; i++) out[f * HOP + i] += (re[i] * window[i]) / 2;
  }
  return out.slice(FRAME, FRAME + data.length);
}

/** Change speed without changing pitch, by overlapping short pieces that line up (WSOLA). */
export function stretchClip(clip: Clip, rate: number): Clip {
  const length = clipLength(clip);
  const size = Math.round(clip.sampleRate * 0.05) & ~1;
  const hop = size / 2;
  const search = Math.round(clip.sampleRate * 0.012);
  const outLength = Math.round(length / rate);
  if (length < size * 3) return clip;

  const mix = new Float32Array(length);
  for (const data of clip.channels) for (let i = 0; i < length; i++) mix[i] += data[i];
  const window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const outs = clip.channels.map(() => new Float32Array(outLength + size));
  const weight = new Float32Array(outLength + size);

  let previous = 0;
  for (let at = 0; at < outLength; at += hop) {
    const ideal = Math.round(at * rate);
    let from = Math.min(ideal, length - size);
    if (at > 0) {
      // Find the piece that best continues the previous one.
      const target = previous + hop;
      let best = -Infinity;
      const low = Math.max(0, ideal - search);
      const high = Math.min(length - size, ideal + search);
      for (let candidate = low; candidate <= high; candidate += 4) {
        let score = 0;
        let energy = 1e-9;
        for (let i = 0; i < hop; i += 4) {
          const b = mix[candidate + i];
          score += (mix[target + i] ?? 0) * b;
          energy += b * b;
        }
        score /= Math.sqrt(energy);
        if (score > best) {
          best = score;
          from = candidate;
        }
      }
    }
    for (let i = 0; i < size; i++) weight[at + i] += window[i];
    clip.channels.forEach((data, c) => {
      for (let i = 0; i < size; i++) outs[c][at + i] += (data[from + i] ?? 0) * window[i];
    });
    previous = from;
  }
  return {
    ...clip,
    channels: outs.map((out) => {
      for (let i = 0; i < outLength; i++) out[i] = weight[i] > 1e-3 ? out[i] / weight[i] : out[i];
      return out.slice(0, outLength);
    }),
  };
}

async function runEffect(clip: Clip, effect: Effect): Promise<Clip> {
  switch (effect.id) {
    case "fadeIn":
      return mapSamples(clip, (sample, i, length) => sample * (i / length));
    case "fadeOut":
      return mapSamples(clip, (sample, i, length) => sample * (1 - i / length));
    case "reverse":
      return { ...clip, channels: clip.channels.map((data) => data.slice().reverse()) };
    case "volume": {
      const gain = fromDb(effect.db);
      return mapSamples(clip, (sample) => Math.max(-1, Math.min(1, sample * gain)));
    }
    case "normalize": {
      const peak = clipPeak(clip);
      if (peak === 0) return clip;
      const gain = fromDb(effect.db) / peak;
      return mapSamples(clip, (sample) => sample * gain);
    }
    case "denoise": {
      const channels: Float32Array<ArrayBuffer>[] = [];
      for (const data of clip.channels) channels.push(await denoiseChannel(data, effect.strength));
      return { ...clip, channels };
    }
    case "speed":
      if (effect.rate === 1) return clip;
      if (effect.keepPitch) return stretchClip(clip, effect.rate);
      return fromAudioBuffer(
        await render(
          toAudioBuffer(clip),
          clip.channels.length,
          clipLength(clip) / effect.rate,
          clip.sampleRate,
          (_, source) => {
            source.playbackRate.value = effect.rate;
            return source;
          },
        ),
      );
    case "eq":
      return throughNodes(clip, (context) =>
        effect.bands.map((band) => {
          const filter = context.createBiquadFilter();
          filter.type = band.type;
          filter.frequency.value = band.frequency;
          filter.Q.value = band.Q;
          filter.gain.value = band.gain;
          return filter;
        }),
      );
    case "compress":
      return throughNodes(clip, (context) => {
        const node = context.createDynamicsCompressor();
        for (const key of ["threshold", "knee", "ratio", "attack", "release"] as const) {
          node[key].value = effect.settings[key];
        }
        return [node];
      });
  }
}

async function throughNodes(clip: Clip, build: (context: OfflineAudioContext) => AudioNode[]): Promise<Clip> {
  const output = await render(
    toAudioBuffer(clip),
    clip.channels.length,
    clipLength(clip),
    clip.sampleRate,
    (context, source) => build(context).reduce<AudioNode>((from, node) => from.connect(node), source),
  );
  return fromAudioBuffer(output);
}

export interface EffectResult {
  clip: Clip;
  /** Where the changed part ended up. */
  region: Region;
}

/** Apply an effect to a region, leaving the rest of the clip alone. */
export async function applyEffect(clip: Clip, region: Region | null, effect: Effect): Promise<EffectResult> {
  const whole = { start: 0, end: clipDuration(clip) };
  const target = region ?? whole;
  const processed = await runEffect(sliceClip(clip, target), effect);
  const out = region ? spliceClip(clip, target, processed) : processed;
  return { clip: out, region: { start: target.start, end: target.start + clipDuration(processed) } };
}

/** Common EQ presets */
export const EQ_PRESETS: Record<string, { label: string; bands: EqBand[] }> = {
  bassBoost: {
    label: "More bass",
    bands: [
      { type: "lowshelf", frequency: 200, gain: 6, Q: 1 },
    ],
  },
  bassCut: {
    label: "Less bass",
    bands: [
      { type: "lowshelf", frequency: 200, gain: -6, Q: 1 },
    ],
  },
  trebleBoost: {
    label: "More treble",
    bands: [
      { type: "highshelf", frequency: 4000, gain: 6, Q: 1 },
    ],
  },
  trebleCut: {
    label: "Less treble",
    bands: [
      { type: "highshelf", frequency: 4000, gain: -6, Q: 1 },
    ],
  },
  midScoop: {
    label: "Less middle",
    bands: [
      { type: "peaking", frequency: 1000, gain: -6, Q: 1.5 },
    ],
  },
  midBoost: {
    label: "More middle",
    bands: [
      { type: "peaking", frequency: 1000, gain: 6, Q: 1.5 },
    ],
  },
  warmth: {
    label: "Warmth",
    bands: [
      { type: "lowshelf", frequency: 250, gain: 3, Q: 1 },
      { type: "highshelf", frequency: 6000, gain: -2, Q: 1 },
    ],
  },
  brightness: {
    label: "Brightness",
    bands: [
      { type: "highshelf", frequency: 3000, gain: 4, Q: 1 },
      { type: "peaking", frequency: 8000, gain: 2, Q: 1 },
    ],
  },
  voiceClarity: {
    label: "Clearer voice",
    bands: [
      { type: "highpass", frequency: 80, gain: 0, Q: 0.7 },
      { type: "peaking", frequency: 2500, gain: 4, Q: 1.5 },
      { type: "highshelf", frequency: 6000, gain: 2, Q: 1 },
    ],
  },
};

/** Common compressor presets */
export const COMPRESSOR_PRESETS: Record<string, { label: string; settings: CompressorSettings }> = {
  gentle: {
    label: "Gentle",
    settings: { threshold: -24, knee: 30, ratio: 2, attack: 0.01, release: 0.25 },
  },
  medium: {
    label: "Medium",
    settings: { threshold: -18, knee: 12, ratio: 4, attack: 0.005, release: 0.15 },
  },
  heavy: {
    label: "Heavy",
    settings: { threshold: -12, knee: 6, ratio: 8, attack: 0.003, release: 0.1 },
  },
  limiter: {
    label: "Limiter",
    settings: { threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.05 },
  },
  voice: {
    label: "Voice",
    settings: { threshold: -20, knee: 10, ratio: 3, attack: 0.01, release: 0.2 },
  },
  podcast: {
    label: "Podcast",
    settings: { threshold: -16, knee: 8, ratio: 4, attack: 0.005, release: 0.15 },
  },
};

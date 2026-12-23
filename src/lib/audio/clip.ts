import type { Clip, Region } from "./types";

export function clipLength(clip: Clip): number {
  return clip.channels[0]?.length ?? 0;
}

export function clipDuration(clip: Clip): number {
  return clipLength(clip) / clip.sampleRate;
}

function toSamples(clip: Clip, region: Region): [number, number] {
  const length = clipLength(clip);
  const start = Math.min(length, Math.max(0, Math.round(region.start * clip.sampleRate)));
  const end = Math.min(length, Math.max(start, Math.round(region.end * clip.sampleRate)));
  return [start, end];
}

export function sliceClip(clip: Clip, region: Region): Clip {
  const [start, end] = toSamples(clip, region);
  return { ...clip, channels: clip.channels.map((data) => data.slice(start, end)) };
}

/** Mono becomes stereo by copying; extra channels are dropped. */
function withChannels(clip: Clip, count: number): Clip {
  if (clip.channels.length === count) return clip;
  const channels = Array.from({ length: count }, (_, i) => clip.channels[i] ?? clip.channels[0]);
  return { ...clip, channels };
}

/** Replace a region with another clip (or with nothing). Sample rates must match. */
export function spliceClip(clip: Clip, region: Region, insert: Clip | null): Clip {
  const [start, end] = toSamples(clip, region);
  const count = Math.max(clip.channels.length, insert?.channels.length ?? 0);
  const base = withChannels(clip, count);
  const added = insert && withChannels(insert, count);
  const addedLength = added ? clipLength(added) : 0;
  return {
    sampleRate: clip.sampleRate,
    channels: base.channels.map((data, i) => {
      const out = new Float32Array(data.length - (end - start) + addedLength);
      out.set(data.subarray(0, start));
      if (added) out.set(added.channels[i], start);
      out.set(data.subarray(end), start + addedLength);
      return out;
    }),
  };
}

export function silenceRegion(clip: Clip, region: Region): Clip {
  const [start, end] = toSamples(clip, region);
  return {
    ...clip,
    channels: clip.channels.map((data) => {
      const out = data.slice();
      out.fill(0, start, end);
      return out;
    }),
  };
}

export function toAudioBuffer(clip: Clip): AudioBuffer {
  const buffer = new AudioBuffer({
    length: Math.max(1, clipLength(clip)),
    numberOfChannels: clip.channels.length,
    sampleRate: clip.sampleRate,
  });
  clip.channels.forEach((data, i) => buffer.copyToChannel(data, i));
  return buffer;
}

/** Surround files are mixed down to stereo. */
export async function fromAudioBuffer(buffer: AudioBuffer): Promise<Clip> {
  const source = buffer.numberOfChannels > 2 ? await render(buffer, 2, buffer.length, buffer.sampleRate) : buffer;
  return {
    sampleRate: source.sampleRate,
    channels: Array.from({ length: source.numberOfChannels }, (_, i) => source.getChannelData(i).slice()),
  };
}

/** Run a buffer through optional nodes offline. */
export async function render(
  buffer: AudioBuffer,
  channels: number,
  length: number,
  sampleRate: number,
  connect?: (context: OfflineAudioContext, source: AudioBufferSourceNode) => AudioNode,
): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(channels, Math.max(1, Math.round(length)), sampleRate);
  const source = context.createBufferSource();
  source.buffer = buffer;
  (connect ? connect(context, source) : source).connect(context.destination);
  source.start();
  return context.startRendering();
}

export async function resampleClip(clip: Clip, sampleRate: number): Promise<Clip> {
  if (clip.sampleRate === sampleRate) return clip;
  const length = Math.ceil(clipDuration(clip) * sampleRate);
  return fromAudioBuffer(await render(toAudioBuffer(clip), clip.channels.length, length, sampleRate));
}

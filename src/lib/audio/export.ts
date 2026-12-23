import { loadFFmpeg, resetFFmpeg } from "@/lib/ffmpeg";
import { clipDuration, clipLength, resampleClip } from "./clip";
import { isLossless } from "./constants";
import type { Mp3Encoder } from "lamejs";
import type { Clip, ExportFormat } from "./types";

export interface EncodeOptions {
  format: ExportFormat;
  bitrate: number;
  /** 0 to 1, or undefined while loading. */
  onProgress?: (value: number | undefined) => void;
  signal?: AbortSignal;
}

const MIME: Record<ExportFormat, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  flac: "audio/flac",
};

/** Rates MP3 supports. Anything else is resampled first. */
const MP3_RATES = [48000, 44100, 32000, 24000, 22050, 16000];

function to16Bit(data: Float32Array): Int16Array<ArrayBuffer> {
  const out = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const sample = Math.max(-1, Math.min(1, data[i]));
    out[i] = Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff);
  }
  return out;
}

export function encodeWav(clip: Clip): Uint8Array<ArrayBuffer> {
  const count = clip.channels.length;
  const length = clipLength(clip);
  const dataBytes = length * count * 2;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, clip.sampleRate, true);
  view.setUint32(28, clip.sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, dataBytes, true);
  const samples = new Int16Array(bytes.buffer, 44);
  clip.channels.forEach((data, c) => {
    const ints = to16Bit(data);
    for (let i = 0; i < length; i++) samples[i * count + c] = ints[i];
  });
  return bytes;
}

/**
 * lamejs 1.2.1 uses three of its own modules without importing them, so it
 * fails with "MPEGMode is not defined" unless they exist as globals.
 */
async function loadMp3Encoder() {
  const [mode, lame, bits] = await Promise.all([
    import("lamejs/src/js/MPEGMode.js"),
    import("lamejs/src/js/Lame.js"),
    import("lamejs/src/js/BitStream.js"),
  ]);
  Object.assign(globalThis, { MPEGMode: mode.default, Lame: lame.default, BitStream: bits.default });
  // Depending on the bundler, a CommonJS package's exports sit on the module or on its default.
  const library: { Mp3Encoder?: typeof Mp3Encoder; default?: { Mp3Encoder: typeof Mp3Encoder } } = await import("lamejs");
  const Encoder = library.Mp3Encoder ?? library.default?.Mp3Encoder;
  if (!Encoder) throw new Error("The MP3 encoder didn't load.");
  return Encoder;
}

async function encodeMp3(clip: Clip, { bitrate, onProgress, signal }: EncodeOptions): Promise<Blob> {
  const source = MP3_RATES.includes(clip.sampleRate) ? clip : await resampleClip(clip, 44100);
  const Encoder = await loadMp3Encoder();
  // MP3 allows at most 160 kbps below 32 kHz.
  const rate = source.sampleRate < 32000 ? Math.min(bitrate, 160) : bitrate;
  const encoder = new Encoder(source.channels.length, source.sampleRate, rate);
  const [left, right] = source.channels.map(to16Bit);
  const parts: BlobPart[] = [];
  const add = (chunk: Int8Array | Uint8Array) => {
    if (chunk.length > 0) parts.push(new Uint8Array(chunk));
  };
  const FRAME = 1152;
  let lastBreak = performance.now();
  for (let i = 0; i < left.length; i += FRAME) {
    const l = left.subarray(i, i + FRAME);
    add(right ? encoder.encodeBuffer(l, right.subarray(i, i + FRAME)) : encoder.encodeBuffer(l));
    if (performance.now() - lastBreak > 40) {
      onProgress?.(i / left.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      lastBreak = performance.now();
    }
  }
  add(encoder.flush());
  return new Blob(parts, { type: MIME.mp3 });
}

export function converterArgs(format: ExportFormat, bitrate: number, channels: number): string[] {
  if (format === "flac") return ["-c:a", "flac"];
  if (format === "m4a") return ["-c:a", "aac", "-b:a", `${bitrate}k`, "-movflags", "+faststart"];
  // Vorbis can't reach high bitrates with one channel.
  return ["-c:a", "libvorbis", "-b:a", `${channels === 1 ? Math.min(bitrate, 128) : bitrate}k`];
}

async function encodeWithConverter(clip: Clip, { format, bitrate, onProgress, signal }: EncodeOptions): Promise<Blob> {
  onProgress?.(undefined);
  // The converter's Vorbis and AAC encoders stop at 48 kHz.
  const source = clip.sampleRate > 48000 && !isLossless(format) ? await resampleClip(clip, 48000) : clip;
  const ffmpeg = await loadFFmpeg();
  signal?.throwIfAborted();
  const report = ({ progress }: { progress: number }) => onProgress?.(Math.min(1, Math.max(0, progress || 0)));
  const stop = () => {
    ffmpeg.terminate();
    resetFFmpeg();
  };
  const output = `out.${format}`;
  ffmpeg.on("progress", report);
  signal?.addEventListener("abort", stop);
  try {
    await ffmpeg.writeFile("in.wav", encodeWav(source));
    const code = await ffmpeg.exec(["-i", "in.wav", ...converterArgs(format, bitrate, source.channels.length), "-y", output]);
    if (code !== 0) throw new Error(`Converter ended with code ${code}`);
    const data = await ffmpeg.readFile(output);
    await ffmpeg.deleteFile("in.wav");
    await ffmpeg.deleteFile(output);
    return new Blob([data as Uint8Array<ArrayBuffer>], { type: MIME[format] });
  } catch (error) {
    signal?.throwIfAborted();
    stop();
    throw error;
  } finally {
    ffmpeg.off("progress", report);
    signal?.removeEventListener("abort", stop);
  }
}

export async function encodeClip(clip: Clip, options: EncodeOptions): Promise<Blob> {
  if (options.format === "wav") return new Blob([encodeWav(clip)], { type: MIME.wav });
  if (options.format === "mp3") return encodeMp3(clip, options);
  return encodeWithConverter(clip, options);
}

/** Rough file size in bytes, or null when it depends on the sound. */
export function estimateBytes(clip: Clip, format: ExportFormat, bitrate: number): number | null {
  if (format === "wav") return 44 + clipLength(clip) * clip.channels.length * 2;
  if (format === "flac") return null;
  return (clipDuration(clip) * bitrate * 1000) / 8;
}

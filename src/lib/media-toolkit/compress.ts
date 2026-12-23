import type { Quality } from "./video";
import { scaleFilter } from "./video";

export type Speed = "fast" | "normal" | "thorough";

export const SPEEDS: Record<Speed, { label: string; preset: string }> = {
  fast: { label: "Fast", preset: "ultrafast" },
  normal: { label: "Normal", preset: "veryfast" },
  thorough: { label: "Thorough", preset: "medium" },
};

export const QUALITY_PRESETS: Record<Quality, { label: string; hint: string; crf: number }> = {
  high: { label: "High", hint: "Hard to tell from the original", crf: 21 },
  balanced: { label: "Balanced", hint: "Good for sharing and watching on a screen", crf: 26 },
  small: { label: "Small", hint: "Visible softness in busy scenes", crf: 31 },
};

/** Limits people run into. Decimal megabytes, so results land under either way of counting. */
export const SIZE_PRESETS = [
  { mb: 10, label: "10 MB", hint: "Discord without Nitro" },
  { mb: 16, label: "16 MB", hint: "Many messaging apps" },
  { mb: 25, label: "25 MB", hint: "Gmail attachments" },
  { mb: 50, label: "50 MB", hint: "" },
];

export interface SourceVideo {
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
}

export interface TargetPlan {
  videoKbps: number;
  audioKbps: number;
  /** 0 keeps the original height. */
  height: number;
  /** The target is so tight that the result will look rough. */
  rough: boolean;
}

/** Bits per pixel per frame below which H.264 starts to fall apart. */
const MIN_BPP = 0.035;
const LADDER = [2160, 1440, 1080, 720, 540, 480, 360, 240];

/**
 * Split a size budget between picture and sound, and pick a resolution the
 * picture budget can carry. Null when the target can't be met at all.
 */
export function planTargetSize(source: SourceVideo, targetBytes: number, maxHeight = 0): TargetPlan | null {
  if (!(source.duration > 0)) return null;
  // Leave room for the container and for the encoder missing slightly.
  const totalKbps = (targetBytes * 8 * 0.96) / source.duration / 1000;
  const audioKbps = !source.hasAudio ? 0 : totalKbps > 1200 ? 128 : totalKbps > 500 ? 96 : totalKbps > 200 ? 64 : 32;
  const videoKbps = Math.floor(totalKbps - audioKbps);
  if (videoKbps < 40) return null;

  const aspect = source.width / source.height;
  const fps = Math.min(source.fps, 60);
  const bpp = (height: number) => (videoKbps * 1000) / (height * height * aspect * fps);
  const limit = maxHeight > 0 ? Math.min(maxHeight, source.height) : source.height;
  let height = limit;
  if (bpp(limit) < MIN_BPP) height = LADDER.find((h) => h < limit && bpp(h) >= MIN_BPP) ?? Math.min(240, limit);
  return {
    // More than this adds size without visible gain.
    videoKbps: Math.min(videoKbps, 40_000),
    audioKbps,
    height: height === source.height ? 0 : height,
    rough: bpp(height) < MIN_BPP,
  };
}

/** A rough size range for a quality setting. Real results depend on how much moves. */
export function estimateQualityBytes(
  source: SourceVideo,
  quality: Quality,
  maxHeight: number,
  sourceBytes: number,
): { low: number; high: number } {
  const height = maxHeight > 0 ? Math.min(maxHeight, source.height) : source.height;
  const width = (source.width / source.height) * height;
  // About 0.075 bits per pixel at CRF 23, halving every 6 steps.
  const bpp = 0.075 * 2 ** ((23 - QUALITY_PRESETS[quality].crf) / 6);
  const video = (width * height * Math.min(source.fps, 60) * bpp * source.duration) / 8;
  const audio = source.hasAudio ? (128_000 * source.duration) / 8 : 0;
  const high = Math.min(video * 1.8 + audio, sourceBytes);
  return { low: Math.min(video * 0.45 + audio, high * 0.6), high };
}

interface EncodeOptions {
  audioIndex?: number;
  videoIndex: number;
  height: number;
  speed: Speed;
  audioKbps: number;
}

function videoArgs({ videoIndex, height, speed }: EncodeOptions): string[] {
  return ["-map", `0:${videoIndex}`, "-vf", scaleFilter(height), "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", SPEEDS[speed].preset];
}

function audioArgs({ audioIndex, audioKbps }: EncodeOptions): string[] {
  return audioIndex === undefined || audioKbps === 0
    ? ["-an"]
    : ["-map", `0:${audioIndex}`, "-c:a", "aac", "-b:a", `${audioKbps}k`, "-ac", audioKbps < 64 ? "1" : "2"];
}

export function qualityArgs(input: string, output: string, quality: Quality, options: EncodeOptions): string[] {
  return ["-i", input, ...videoArgs(options), "-crf", String(QUALITY_PRESETS[quality].crf), ...audioArgs(options), "-movflags", "+faststart", output];
}

/** Two passes: the first measures the video, the second spends the budget where it is needed. */
export function targetArgs(input: string, output: string, videoKbps: number, options: EncodeOptions): [string[], string[]] {
  const common = ["-i", input, ...videoArgs(options), "-b:v", `${videoKbps}k`];
  return [
    [...common, "-pass", "1", "-an", "-f", "null", "-"],
    [...common, "-pass", "2", ...audioArgs(options), "-movflags", "+faststart", output],
  ];
}
export const PASS_LOGS = ["ffmpeg2pass-0.log", "ffmpeg2pass-0.log.mbtree"];

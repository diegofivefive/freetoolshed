import type { ProbeInfo } from "./probe";
import { audioStream, videoStream, keyframeBefore } from "./probe";
import { AUDIO_FORMATS, audioEncodeArgs, type AudioFormat } from "./formats";
import { formatTimestamp } from "./time";

export interface Range {
  start: number;
  end: number;
}

/** Cut points inside the file, sorted, without duplicates or slivers. */
export function cleanMarkers(markers: number[], duration: number, minGap = 0.05): number[] {
  const result: number[] = [];
  for (const m of [...markers].sort((a, b) => a - b)) {
    if (m < minGap || m > duration - minGap) continue;
    if (result.length > 0 && m - result[result.length - 1] < minGap) continue;
    result.push(m);
  }
  return result;
}

/** Markers to the parts between them. */
export function segmentsFrom(markers: number[], duration: number): Range[] {
  const points = [0, ...cleanMarkers(markers, duration), duration];
  return points.slice(1).map((end, i) => ({ start: points[i], end }));
}

/** Markers that cut a file into equal parts. */
export function equalMarkers(parts: number, duration: number): number[] {
  return Array.from({ length: Math.max(0, parts - 1) }, (_, i) => ((i + 1) * duration) / parts);
}

/** Move a range to where a copied cut can really start. */
export function snapRange(range: Range, keyframes: number[]): Range {
  return { start: keyframeBefore(keyframes, range.start), end: range.end };
}

/** Parts snapped to keyframes so that each one starts where the last one ended. */
export function snapSegments(segments: Range[], keyframes: number[]): Range[] {
  return segments
    .map((s, i) => ({
      start: keyframeBefore(keyframes, s.start),
      end: i === segments.length - 1 ? s.end : keyframeBefore(keyframes, s.end),
    }))
    .filter((s) => s.end - s.start > 0.01);
}

export interface AudioTrimOptions {
  /** "same" keeps the source format. */
  format: AudioFormat | "same";
  kbps: string;
  fadeIn: number;
  fadeOut: number;
}

export interface AudioTrimPlan {
  extension: string;
  /** True when the audio is copied without re-encoding. */
  copied: boolean;
  args: (input: string, output: string) => string[];
}

const COPYABLE: Record<string, string> = { mp3: "mp3", aac: "m4a", vorbis: "ogg", opus: "opus", alac: "m4a" };

function formatForCodec(codec: string): AudioFormat {
  if (codec.startsWith("pcm_")) return "wav";
  if (codec === "flac" || codec === "alac") return "flac";
  if (codec === "mp3") return "mp3";
  if (codec === "vorbis") return "ogg";
  if (codec === "opus") return "opus";
  return "m4a";
}

/** How to save parts of an audio file. More than one range joins them into one file. */
export function planAudioTrim(info: ProbeInfo, ranges: Range[], options: AudioTrimOptions): AudioTrimPlan {
  const source = audioStream(info);
  const codec = source?.codec ?? "";
  const index = source?.index ?? 0;
  const { format, kbps, fadeIn, fadeOut } = options;
  const copied = format === "same" && fadeIn === 0 && fadeOut === 0 && ranges.length === 1 && codec in COPYABLE;

  if (copied) {
    const [{ start, end }] = ranges;
    return {
      copied,
      extension: COPYABLE[codec],
      // Seeking on the output side reads every packet, so variable-bitrate files cut in the right place.
      args: (input, output) => [
        "-i", input, "-map", `0:${index}`, "-ss", formatTimestamp(start), "-t", formatTimestamp(end - start),
        "-c", "copy", "-map_chapters", "-1", output,
      ],
    };
  }

  const target = format === "same" ? formatForCodec(codec) : format;
  const rate = format === "same" ? String(Math.min(320, Math.max(64, Math.round((source?.bitRate ?? 192_000) / 1000)))) : kbps;
  const total = ranges.reduce((sum, r) => sum + r.end - r.start, 0);
  const fades = [
    fadeIn > 0 ? `afade=t=in:d=${Math.min(fadeIn, total)}` : "",
    fadeOut > 0 ? `afade=t=out:st=${Math.max(0, total - fadeOut).toFixed(3)}:d=${Math.min(fadeOut, total)}` : "",
  ].filter(Boolean);
  const cut = (r: Range) => `atrim=${r.start.toFixed(3)}:${r.end.toFixed(3)},asetpts=PTS-STARTPTS`;
  const graph =
    ranges.length === 1
      ? `[0:${index}]${[cut(ranges[0]), ...fades].join(",")}[out]`
      : [
          `[0:${index}]asplit=${ranges.length}${ranges.map((_, i) => `[s${i}]`).join("")}`,
          ...ranges.map((r, i) => `[s${i}]${cut(r)}[p${i}]`),
          `${ranges.map((_, i) => `[p${i}]`).join("")}concat=n=${ranges.length}:v=0:a=1${fades.map((f) => `,${f}`).join("")}[out]`,
        ].join(";");
  return {
    copied: false,
    extension: target,
    args: (input, output) => [
      "-i", input, "-filter_complex", graph, "-map", "[out]", "-map_chapters", "-1",
      ...(target === "wav" && format === "same" && codec !== "pcm_u8" ? ["-c:a", codec.endsWith("le") ? codec : "pcm_s16le"] : audioEncodeArgs(target, rate)),
      output,
    ],
  };
}

export function audioFormatLabel(format: AudioFormat | "same"): string {
  return format === "same" ? "Same as original" : AUDIO_FORMATS[format].label;
}

/** Fast cut: tracks are copied, so the start has to be a keyframe. */
export function videoCopyArgs(input: string, output: string, range: Range, info: ProbeInfo): string[] {
  const video = videoStream(info);
  const audio = audioStream(info);
  return [
    "-ss", formatTimestamp(range.start), "-i", input, "-t", formatTimestamp(range.end - range.start),
    "-map", `0:${video?.index ?? 0}`, ...(audio ? ["-map", `0:${audio.index}`] : []),
    "-c", "copy", "-avoid_negative_ts", "make_zero", "-map_chapters", "-1",
    ...(/\.(mp4|mov|m4v)$/.test(output) ? ["-movflags", "+faststart"] : []),
    output,
  ];
}

/** Exact cut: the clip is encoded again as H.264 MP4. */
export function videoExactArgs(input: string, output: string, range: Range, info: ProbeInfo): string[] {
  const video = videoStream(info);
  const audio = audioStream(info);
  return [
    "-ss", formatTimestamp(range.start), "-i", input, "-t", formatTimestamp(range.end - range.start),
    "-map", `0:${video?.index ?? 0}`, ...(audio ? ["-map", `0:${audio.index}`] : []),
    "-vf", "scale='2*trunc(iw/2)':'2*trunc(ih/2)'", "-pix_fmt", "yuv420p",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-c:a", "aac", "-b:a", "192k",
    "-map_chapters", "-1", "-movflags", "+faststart", output,
  ];
}

/** Containers a copied cut can be written to; anything else becomes MKV. */
export function copyExtension(extension: string): string {
  return ["mp4", "mov", "m4v", "webm", "mkv", "avi", "ts"].includes(extension) ? extension : "mkv";
}

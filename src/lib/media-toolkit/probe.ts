export interface ProbeStream {
  index: number;
  type: "video" | "audio" | "subtitle" | "other";
  codec: string;
  codecName: string;
  language?: string;
  title?: string;
  width?: number;
  height?: number;
  fps?: number;
  sampleRate?: number;
  channels?: number;
  bitRate?: number;
  /** Cover art stored as a one-frame video stream. */
  isCover: boolean;
  isDefault: boolean;
  tags: Record<string, string>;
}

export interface ProbeInfo {
  container: string;
  duration?: number;
  startTime: number;
  bitRate?: number;
  tags: Record<string, string>;
  streams: ProbeStream[];
  chapters: { start: number; end: number; title: string }[];
}

type Json = Record<string, unknown>;

const num = (value: unknown): number | undefined => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number.parseFloat(value) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const list = (value: unknown): Json[] => (Array.isArray(value) ? (value as Json[]) : []);

/** Tag names come in any case (ENCODER, encoder), so they are lowercased. */
function readTags(value: unknown): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const [key, tag] of Object.entries((value ?? {}) as Json)) tags[key.toLowerCase()] = String(tag);
  return tags;
}

/** "30000/1001" to 29.97. */
function rate(value: unknown): number | undefined {
  const [a, b = 1] = text(value).split("/").map(Number);
  const fps = a / b;
  return Number.isFinite(fps) && fps > 0 && fps <= 1000 ? fps : undefined;
}

/** Turn `ffprobe -show_format -show_streams -show_chapters -of json` output into ProbeInfo. */
export function parseProbe(json: string): ProbeInfo {
  const data = JSON.parse(json) as Json;
  const format = (data.format ?? {}) as Json;
  const streams = list(data.streams).map((stream): ProbeStream => {
    const tags = readTags(stream.tags);
    const disposition = (stream.disposition ?? {}) as Json;
    const type = text(stream.codec_type);
    return {
      index: num(stream.index) ?? 0,
      type: type === "video" || type === "audio" || type === "subtitle" ? type : "other",
      codec: text(stream.codec_name) || "unknown",
      codecName: text(stream.codec_long_name),
      language: tags.language && tags.language !== "und" ? tags.language : undefined,
      title: tags.title || undefined,
      width: num(stream.width),
      height: num(stream.height),
      fps: rate(stream.avg_frame_rate) ?? rate(stream.r_frame_rate),
      sampleRate: num(stream.sample_rate),
      channels: num(stream.channels),
      bitRate: num(stream.bit_rate),
      isCover: disposition.attached_pic === 1,
      isDefault: disposition.default === 1,
      tags,
    };
  });
  const duration = num(format.duration) ?? Math.max(0, ...list(data.streams).map((s) => num(s.duration) ?? 0));
  return {
    container: text(format.format_name),
    duration: duration > 0 ? duration : undefined,
    startTime: num(format.start_time) ?? 0,
    bitRate: num(format.bit_rate),
    tags: readTags(format.tags),
    streams,
    chapters: list(data.chapters).map((chapter, i) => ({
      start: num(chapter.start_time) ?? 0,
      end: num(chapter.end_time) ?? 0,
      title: readTags(chapter.tags).title ?? `Chapter ${i + 1}`,
    })),
  };
}

/** The picture track, ignoring cover art. */
export function videoStream(info: ProbeInfo): ProbeStream | undefined {
  return info.streams.find((s) => s.type === "video" && !s.isCover);
}

export function audioStream(info: ProbeInfo): ProbeStream | undefined {
  const audio = info.streams.filter((s) => s.type === "audio");
  return audio.find((s) => s.isDefault) ?? audio[0];
}

export function coverStream(info: ProbeInfo): ProbeStream | undefined {
  return info.streams.find((s) => s.isCover);
}

/** Keyframe times from `ffprobe -show_entries packet=pts_time,flags -of csv=p=0`. */
export function parseKeyframes(csv: string, startTime = 0): number[] {
  const times: number[] = [];
  for (const line of csv.split("\n")) {
    const [time, flags] = line.split(",");
    const t = Number.parseFloat(time);
    if (flags?.includes("K") && Number.isFinite(t)) times.push(Math.max(0, t - startTime));
  }
  return times.sort((a, b) => a - b);
}

/** Last keyframe at or before `time`. A copied cut can only start there. */
export function keyframeBefore(keyframes: number[], time: number): number {
  let found = 0;
  for (const k of keyframes) {
    if (k > time + 0.002) break;
    found = k;
  }
  return found;
}

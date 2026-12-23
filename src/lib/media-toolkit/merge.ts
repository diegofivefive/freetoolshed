import { AUDIO_FORMATS, NORMALIZE_FILTER, audioEncodeArgs, type AudioFormat } from "./formats";
import { audioStream, type ProbeInfo } from "./probe";

export type MergeFormat = AudioFormat | "m4b" | "copy";

export interface MergeOptions {
  format: MergeFormat;
  kbps: string;
  /** Seconds of silence between files. */
  gap: number;
  normalize: boolean;
  chapters: boolean;
  title: string;
}

export const MERGE_FORMAT_ITEMS: { value: MergeFormat; label: string }[] = [
  { value: "mp3", label: "MP3" },
  { value: "m4a", label: "M4A (AAC)" },
  { value: "m4b", label: "M4B audiobook" },
  { value: "wav", label: "WAV" },
  { value: "flac", label: "FLAC" },
  { value: "ogg", label: "OGG (Vorbis)" },
  { value: "opus", label: "Opus" },
  { value: "copy", label: "Same as files, no re-encoding" },
];

export function supportsChapters(format: MergeFormat): boolean {
  return format === "mp3" || format === "m4a" || format === "m4b" || format === "copy";
}

const escapeMeta = (value: string) => value.replace(/[\\=;#\n]/g, (c) => `\\${c}`);

/** An FFMETADATA file with the title and one chapter per input. */
export function chapterMetadata(titles: string[], durations: number[], gap: number, title: string, chapters: boolean): string {
  let text = ";FFMETADATA1\n";
  if (title) text += `title=${escapeMeta(title)}\n`;
  if (!chapters) return text;
  let start = 0;
  titles.forEach((name, i) => {
    const end = start + durations[i] + (i < titles.length - 1 ? gap : 0);
    text += `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(start * 1000)}\nEND=${Math.round(end * 1000)}\ntitle=${escapeMeta(name)}\n`;
    start = end;
  });
  return text;
}

export function mergeArgs(inputs: string[], infos: ProbeInfo[], metadata: string, output: string, options: MergeOptions): string[] {
  const { format, kbps, gap, normalize } = options;
  const encode: AudioFormat = format === "m4b" || format === "copy" ? "m4a" : format;
  // One rate and layout for the whole file: the best any input has, within reason.
  const sources = infos.map(audioStream);
  const best = Math.max(...sources.map((s) => s?.sampleRate ?? 44100));
  const rate = encode === "opus" ? 48000 : best > 48000 && AUDIO_FORMATS[encode].lossless ? best : best >= 48000 ? 48000 : best > 32000 ? 44100 : Math.max(best, 22050);
  const layout = sources.every((s) => s?.channels === 1) ? "mono" : "stereo";
  const n = inputs.length;
  const parts = inputs.map((_, i) => {
    const filters = [
      normalize ? NORMALIZE_FILTER : "",
      `aresample=${rate}`,
      `aformat=sample_fmts=fltp:channel_layouts=${layout}`,
      gap > 0 && i < n - 1 ? `apad=pad_dur=${gap}` : "",
    ].filter(Boolean);
    return `[${i}:${sources[i]?.index ?? 0}]${filters.join(",")}[a${i}]`;
  });
  const graph = `${parts.join(";")};${inputs.map((_, i) => `[a${i}]`).join("")}concat=n=${n}:v=0:a=1[out]`;
  return [
    ...inputs.flatMap((input) => ["-i", input]),
    "-f", "ffmetadata", "-i", metadata,
    "-filter_complex", graph, "-map", "[out]", "-map_metadata", String(n), "-map_chapters", String(n),
    ...audioEncodeArgs(encode, kbps), output,
  ];
}

const COPY_EXT: Record<string, string> = { mp3: "mp3", aac: "m4a", flac: "flac", vorbis: "ogg", opus: "opus" };

/** File type for a join without re-encoding, or the reason it can't be done. */
export function copyMergeFormat(infos: ProbeInfo[]): { extension: string } | { problem: string } {
  const streams = infos.map(audioStream);
  const [first] = streams;
  const extension = first && (first.codec.startsWith("pcm_") ? "wav" : COPY_EXT[first.codec]);
  if (!first || !extension) return { problem: "These files can't be joined without re-encoding. Choose MP3 or M4A instead." };
  const odd = streams.findIndex(
    (s) => s?.codec !== first.codec || s.sampleRate !== first.sampleRate || s.channels !== first.channels,
  );
  if (odd > 0) {
    return { problem: `Joining without re-encoding needs files of one kind. File ${odd + 1} has a different format, sample rate or channel count than file 1. Choose MP3 or M4A instead.` };
  }
  return { extension };
}

export function copyMergeArgs(list: string, metadata: string, output: string): string[] {
  return [
    "-f", "concat", "-safe", "0", "-i", list, "-f", "ffmetadata", "-i", metadata,
    "-map", "0:a:0", "-map_metadata", "1", "-map_chapters", "1", "-c", "copy", output,
  ];
}

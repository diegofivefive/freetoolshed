import type { ProbeStream } from "./probe";
import { languageName } from "./formats";

export type SubtitleFormat = "srt" | "vtt" | "ass" | "txt";

export const SUBTITLE_FORMATS: { value: SubtitleFormat; label: string; hint: string }[] = [
  { value: "srt", label: "SRT", hint: "Works in nearly every player and editor." },
  { value: "vtt", label: "VTT", hint: "For HTML video on web pages." },
  { value: "ass", label: "ASS", hint: "Keeps fonts, colors and positions when the track has them." },
  { value: "txt", label: "Text", hint: "Only the words, without timings. Good for transcripts." },
];

const CODEC_LABEL: Record<string, string> = {
  subrip: "SRT text",
  ass: "ASS, styled text",
  ssa: "SSA, styled text",
  webvtt: "WebVTT text",
  mov_text: "MP4 text",
  text: "Plain text",
  hdmv_pgs_subtitle: "Blu-ray pictures (PGS)",
  dvd_subtitle: "DVD pictures (VobSub)",
  dvb_subtitle: "Broadcast pictures (DVB)",
  xsub: "DivX pictures",
  eia_608: "Closed captions (CEA-608)",
};
const PICTURES = new Set(["hdmv_pgs_subtitle", "dvd_subtitle", "dvb_subtitle", "xsub"]);

export function subtitleCodecLabel(codec: string): string {
  return CODEC_LABEL[codec] ?? codec;
}

/** Disc and broadcast subtitles are images, so there is no text to save. */
export function isPictureSubtitle(codec: string): boolean {
  return PICTURES.has(codec);
}

export function trackLabel(stream: ProbeStream, position: number): string {
  const language = languageName(stream.language);
  if (language && stream.title) return `${language}, ${stream.title}`;
  return language ?? stream.title ?? `Track ${position + 1}`;
}

/** SRT to plain text: no numbers, timings, tags or repeated lines. */
export function srtToText(srt: string): string {
  const blocks = srt.replace(/\r/g, "").trim().split(/\n{2,}/);
  const lines: string[] = [];
  for (const block of blocks) {
    const text = block
      .split("\n")
      .filter((line, i) => !(i === 0 && /^\d+$/.test(line.trim())) && !/-->/.test(line))
      .map((line) => line.replace(/<[^>]+>|\{\\[^}]*\}/g, "").trim())
      .filter(Boolean)
      .join(" ");
    if (text && text !== lines[lines.length - 1]) lines.push(text);
  }
  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

export function countCues(srt: string): number {
  return srt.match(/-->/g)?.length ?? 0;
}

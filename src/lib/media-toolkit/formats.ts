import type { ProbeInfo } from "./probe";
import { audioStream, coverStream } from "./probe";

export type AudioFormat = "mp3" | "m4a" | "wav" | "flac" | "ogg" | "opus";

interface AudioFormatInfo {
  label: string;
  hint: string;
  mime: string;
  codec: string[];
  lossless: boolean;
  /** Whether cover art can be stored alongside the audio. */
  cover: boolean;
}

export const AUDIO_FORMATS: Record<AudioFormat, AudioFormatInfo> = {
  mp3: { label: "MP3", hint: "Plays on everything", mime: "audio/mpeg", codec: ["-c:a", "libmp3lame"], lossless: false, cover: true },
  m4a: { label: "M4A (AAC)", hint: "Better sound than MP3 at the same size; suits Apple devices", mime: "audio/mp4", codec: ["-c:a", "aac"], lossless: false, cover: true },
  wav: { label: "WAV", hint: "Uncompressed, large, opens in every editor", mime: "audio/wav", codec: ["-c:a", "pcm_s16le"], lossless: true, cover: false },
  flac: { label: "FLAC", hint: "Lossless, about half the size of WAV", mime: "audio/flac", codec: ["-c:a", "flac"], lossless: true, cover: true },
  ogg: { label: "OGG (Vorbis)", hint: "Open format, common in games", mime: "audio/ogg", codec: ["-c:a", "libvorbis"], lossless: false, cover: false },
  // Effort 7 and above, the default included, crashes this ffmpeg build.
  opus: { label: "Opus", hint: "Smallest files for speech and streaming", mime: "audio/ogg", codec: ["-c:a", "libopus", "-compression_level", "4"], lossless: false, cover: false },
};

export const AUDIO_FORMAT_ITEMS = (Object.keys(AUDIO_FORMATS) as AudioFormat[]).map((value) => ({
  value,
  label: AUDIO_FORMATS[value].label,
}));

export const BITRATES = [
  { value: "64", label: "64 kbps, speech" },
  { value: "96", label: "96 kbps" },
  { value: "128", label: "128 kbps, standard" },
  { value: "192", label: "192 kbps, high" },
  { value: "256", label: "256 kbps, very high" },
  { value: "320", label: "320 kbps, maximum" },
];

const AUDIO_EXT = ".mp3,.m4a,.m4b,.aac,.wav,.flac,.ogg,.oga,.opus,.wma,.aif,.aiff,.amr,.weba,.ac3,.caf,.mka";
const VIDEO_EXT = ".mp4,.m4v,.mov,.webm,.mkv,.avi,.wmv,.flv,.mpg,.mpeg,.ts,.mts,.m2ts,.3gp,.ogv,.vob";
export const ACCEPT_AUDIO = `audio/*,${AUDIO_EXT}`;
export const ACCEPT_VIDEO = `video/*,${VIDEO_EXT}`;
export const ACCEPT_MEDIA = `${ACCEPT_AUDIO},${ACCEPT_VIDEO}`;

/** Largest file the tools take. Input is read from disk, so this can be generous. */
export const MAX_INPUT_MB = 4096;
/** Results are held in memory, so a copy-type job above this may fail. */
export const LARGE_INPUT_BYTES = 1.5 * 1024 ** 3;

const MIME: Record<string, string> = {
  mp3: "audio/mpeg", m4a: "audio/mp4", m4b: "audio/mp4", aac: "audio/aac", wav: "audio/wav", flac: "audio/flac",
  ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", weba: "audio/webm", wma: "audio/x-ms-wma", mka: "audio/x-matroska",
  ac3: "audio/ac3", eac3: "audio/eac3", aif: "audio/aiff", aiff: "audio/aiff",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska",
  avi: "video/x-msvideo", ts: "video/mp2t", mts: "video/mp2t", m2ts: "video/mp2t", "3gp": "video/3gpp", gif: "image/gif",
  srt: "application/x-subrip", vtt: "text/vtt", ass: "text/x-ssa", txt: "text/plain",
};

export function mimeFor(extension: string): string {
  return MIME[extension.toLowerCase()] ?? "application/octet-stream";
}

export function extensionOf(name: string): string {
  return /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? "";
}

export function audioEncodeArgs(format: AudioFormat, kbps: string): string[] {
  const { codec, lossless } = AUDIO_FORMATS[format];
  const args = [...codec];
  if (!lossless) args.push("-b:a", `${kbps}k`);
  if (format === "m4a") args.push("-movflags", "+faststart");
  if (format === "mp3") args.push("-id3v2_version", "3");
  return args;
}

export interface AudioConvertOptions {
  format: AudioFormat;
  kbps: string;
  channels: "keep" | "mono" | "stereo";
  sampleRate: "keep" | "22050" | "44100" | "48000";
  /** Bring every file to the same loudness (EBU R128, -16 LUFS). */
  normalize: boolean;
}

export const NORMALIZE_FILTER = "loudnorm=I=-16:TP=-1.5:LRA=11";

/** Arguments to convert one audio file, keeping tags and, where possible, cover art. */
export function audioConvertArgs(input: string, output: string, info: ProbeInfo, options: AudioConvertOptions): string[] {
  const { format, kbps, channels, sampleRate, normalize } = options;
  const source = audioStream(info);
  const cover = AUDIO_FORMATS[format].cover ? coverStream(info) : undefined;
  const args = ["-i", input, "-map", `0:${source?.index ?? "a:0"}`];
  if (cover) args.push("-map", `0:${cover.index}`, "-c:v", "copy", "-disposition:v:0", "attached_pic");
  if (normalize) args.push("-af", NORMALIZE_FILTER);
  args.push(...audioEncodeArgs(format, kbps));
  if (channels !== "keep") args.push("-ac", channels === "mono" ? "1" : "2");
  // loudnorm works at 192 kHz, so the rate has to be set back afterwards.
  if (sampleRate !== "keep") args.push("-ar", sampleRate);
  else if (normalize && format !== "opus") args.push("-ar", String(Math.min(source?.sampleRate ?? 44100, 48000)));
  args.push(output);
  return args;
}

/** File type that holds a copied audio track, by codec. */
export function containerForCodec(codec: string): string {
  if (codec === "aac" || codec === "alac") return "m4a";
  if (codec === "vorbis") return "ogg";
  if (codec.startsWith("pcm_")) return "wav";
  if (["mp3", "opus", "flac", "ac3", "eac3"].includes(codec)) return codec;
  return "mka";
}

/** Bytes an encoded audio file will take, or null when it can't be told in advance. */
export function estimateAudioBytes(format: AudioFormat, kbps: string, seconds: number | undefined): number | null {
  if (!seconds || format === "flac") return null;
  if (format === "wav") return seconds * 44100 * 2 * 2;
  return (seconds * Number(kbps) * 1000) / 8;
}

/** Languages by the three-letter codes media files use. */
export function languageName(code: string | undefined): string | null {
  if (!code || code === "und") return null;
  // Older files use the bibliographic codes, which Intl doesn't know.
  const alias: Record<string, string> = { fre: "fr", ger: "de", dut: "nl", chi: "zh", cze: "cs", gre: "el", rum: "ro", slo: "sk", ice: "is", per: "fa", may: "ms", alb: "sq", arm: "hy", baq: "eu", bur: "my", geo: "ka", mac: "mk", wel: "cy" };
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(alias[code] ?? code) ?? code;
  } catch {
    return code;
  }
}

export function channelName(channels: number | undefined): string | null {
  if (!channels) return null;
  return channels === 1 ? "mono" : channels === 2 ? "stereo" : channels === 6 ? "5.1" : channels === 8 ? "7.1" : `${channels} channels`;
}

import type { ProbeInfo } from "./probe";
import { audioStream, videoStream } from "./probe";
import { MediaError } from "./errors";

export type VideoFormat = "mp4" | "mov" | "webm" | "mkv" | "avi" | "gif";
export type Quality = "high" | "balanced" | "small";

export const VIDEO_FORMATS: Record<VideoFormat, { label: string; hint: string }> = {
  mp4: { label: "MP4 (H.264)", hint: "Plays on phones, TVs, computers and the web." },
  mov: { label: "MOV (H.264)", hint: "For Final Cut, iMovie and other Apple editors." },
  webm: { label: "WebM (VP8)", hint: "Open format for web pages. The slowest to make here." },
  mkv: { label: "MKV (H.264)", hint: "Holds almost any track. Good for archiving." },
  avi: { label: "AVI (MPEG-4)", hint: "For older players and software." },
  gif: { label: "GIF", hint: "A silent looping animation. Best under 15 seconds." },
};

export const VIDEO_FORMAT_ITEMS = (Object.keys(VIDEO_FORMATS) as VideoFormat[]).map((value) => ({
  value,
  label: VIDEO_FORMATS[value].label,
}));

export const HEIGHT_ITEMS = [
  { value: "0", label: "Same as original" },
  { value: "1440", label: "1440p" },
  { value: "1080", label: "1080p, Full HD" },
  { value: "720", label: "720p, HD" },
  { value: "480", label: "480p" },
  { value: "360", label: "360p" },
];

/** Shrink to a height, never enlarge, and keep both sides even (H.264 needs that). */
export function scaleFilter(maxHeight: number): string {
  return maxHeight > 0
    ? `scale=-2:'2*trunc(min(${maxHeight},ih)/2)':flags=bicubic`
    : "scale='2*trunc(iw/2)':'2*trunc(ih/2)'";
}

const COPY_VIDEO: Partial<Record<VideoFormat, string[]>> = {
  mp4: ["h264"],
  mov: ["h264", "hevc", "prores"],
  webm: ["vp8", "vp9", "av1"],
  mkv: ["h264", "hevc", "vp8", "vp9", "av1", "mpeg4", "mpeg2video"],
  avi: ["mpeg4"],
};
const COPY_AUDIO: Partial<Record<VideoFormat, string[]>> = {
  mp4: ["aac", "mp3"],
  mov: ["aac", "mp3", "alac", "pcm_s16le"],
  webm: ["vorbis", "opus"],
  mkv: ["aac", "mp3", "vorbis", "opus", "flac", "ac3", "eac3", "dts"],
  avi: ["mp3"],
};

export interface VideoConvertOptions {
  format: VideoFormat;
  quality: Quality;
  maxHeight: number;
  /** Move tracks over untouched when the new container can hold them. */
  copyWhenPossible: boolean;
  gifWidth: number;
  gifFps: number;
}

const CRF: Record<Quality, string> = { high: "18", balanced: "23", small: "28" };
/** VP8 needs a ceiling as well as a quality level. Bits per pixel per frame. */
const VP8_BPP: Record<Quality, number> = { high: 0.16, balanced: 0.09, small: 0.045 };

export interface VideoPlan {
  args: string[];
  /** True when the picture is moved over without quality loss. */
  copied: boolean;
}

export function planVideoConvert(input: string, output: string, info: ProbeInfo, options: VideoConvertOptions): VideoPlan {
  const { format, quality, maxHeight, copyWhenPossible, gifWidth, gifFps } = options;
  const video = videoStream(info);
  const audio = audioStream(info);
  if (!video) throw new MediaError("This file has no picture track. To convert sound, use the audio converter.");
  const map = ["-i", input, "-map", `0:${video.index}`];

  if (format === "gif") {
    return {
      copied: false,
      args: [
        "-i", input,
        "-filter_complex",
        `[0:${video.index}]fps=${gifFps},scale='min(${gifWidth},iw)':-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
        "-loop", "0", output,
      ],
    };
  }
  if (audio) map.push("-map", `0:${audio.index}`);

  const shrinks = maxHeight > 0 && (video.height ?? 0) > maxHeight;
  const copyVideo = copyWhenPossible && !shrinks && !!COPY_VIDEO[format]?.includes(video.codec);
  const copyAudio = copyWhenPossible && !!audio && !!COPY_AUDIO[format]?.includes(audio.codec);
  const args = [...map];

  if (copyVideo) {
    args.push("-c:v", "copy");
    if (video.codec === "hevc" && format === "mov") args.push("-tag:v", "hvc1");
  } else {
    args.push("-vf", scaleFilter(maxHeight), "-pix_fmt", "yuv420p");
    if (format === "webm") {
      const height = shrinks ? maxHeight : video.height ?? 720;
      const width = Math.round(((video.width ?? 1280) / (video.height ?? 720)) * height);
      const kbps = Math.max(200, Math.round((width * height * Math.min(video.fps ?? 30, 60) * VP8_BPP[quality]) / 1000));
      args.push("-c:v", "libvpx", "-b:v", `${kbps}k`, "-crf", quality === "high" ? "8" : quality === "balanced" ? "14" : "24", "-deadline", "realtime", "-cpu-used", "4");
    } else if (format === "avi") {
      args.push("-c:v", "mpeg4", "-q:v", quality === "high" ? "3" : quality === "balanced" ? "5" : "9");
    } else {
      args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", CRF[quality]);
    }
  }

  if (audio) {
    if (copyAudio) args.push("-c:a", "copy");
    else if (format === "webm") args.push("-c:a", "libvorbis", "-b:a", "128k", "-ac", "2");
    else if (format === "avi") args.push("-c:a", "libmp3lame", "-b:a", "160k", "-ac", "2");
    else args.push("-c:a", "aac", "-b:a", "160k", "-ac", "2");
  }
  if (format === "mp4" || format === "mov") args.push("-movflags", "+faststart");
  args.push(output);
  return { args, copied: copyVideo };
}

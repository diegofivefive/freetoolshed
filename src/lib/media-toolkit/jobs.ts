/** The ffmpeg jobs behind each media tool. Everything runs in the browser. */
import { formatBytes, stripExtension } from "@/lib/download";
import { PASS_LOGS, planTargetSize, qualityArgs, targetArgs, type Speed } from "./compress";
import { runEngine, type JobOptions } from "./engine";
import { MediaError } from "./errors";
import {
  audioConvertArgs, audioEncodeArgs, containerForCodec, extensionOf, mimeFor,
  type AudioConvertOptions, type AudioFormat,
} from "./formats";
import {
  chapterMetadata, copyMergeArgs, copyMergeFormat, mergeArgs, supportsChapters, type MergeOptions,
} from "./merge";
import { metadataArgs, type WriteOptions } from "./metadata";
import { audioStream, videoStream, type ProbeInfo } from "./probe";
import { srtToText, type SubtitleFormat } from "./subtitles";
import { fileTime } from "./time";
import {
  copyExtension, planAudioTrim, videoCopyArgs, videoExactArgs, type AudioTrimOptions, type Range,
} from "./trim";
import { planVideoConvert, type Quality, type VideoConvertOptions } from "./video";

export interface MediaOutput {
  name: string;
  blob: Blob;
  /** Short facts about the result, e.g. "Copied without quality loss". */
  detail?: string;
  /** Something the visitor should know, e.g. that the file grew. */
  warning?: string;
}

/** Tags that describe the video file, or where it was filmed. They don't belong on the sound. */
const DROP_VIDEO_TAGS = [
  "major_brand", "minor_version", "compatible_brands", "location", "location-eng",
  "com.apple.quicktime.location.ISO6709", "com.apple.quicktime.make", "com.apple.quicktime.model", "com.apple.quicktime.software",
].flatMap((tag) => ["-metadata", `${tag}=`]);

const NO_AUDIO = "This file has no audio track.";

export function convertAudio(file: File, options: AudioConvertOptions, job: JobOptions, durationHint?: number): Promise<MediaOutput> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    if (!audioStream(info)) throw new MediaError(NO_AUDIO);
    const output = `out.${options.format}`;
    await engine.exec(audioConvertArgs(input, output, info, options), { duration: info.duration ?? durationHint });
    return { name: `${stripExtension(file.name)}.${options.format}`, blob: await engine.read(output, mimeFor(options.format)) };
  });
}

export function extractAudio(
  file: File,
  options: { format: AudioFormat | "original"; kbps: string },
  job: JobOptions,
  durationHint?: number,
): Promise<MediaOutput> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    const audio = audioStream(info);
    if (!audio) throw new MediaError("This video has no sound, so there is no audio to save.");
    const copy = options.format === "original";
    const extension = options.format === "original" ? containerForCodec(audio.codec) : options.format;
    const output = `out.${extension}`;
    await engine.exec(
      [
        "-i", input, "-map", `0:${audio.index}`,
        ...(options.format === "original" ? ["-c", "copy"] : audioEncodeArgs(options.format, options.kbps)),
        ...DROP_VIDEO_TAGS,
        output,
      ],
      { duration: info.duration ?? durationHint },
    );
    return {
      name: `${stripExtension(file.name)}.${extension}`,
      blob: await engine.read(output, mimeFor(extension)),
      detail: copy ? `Original ${audio.codec.toUpperCase()} track, untouched` : undefined,
    };
  });
}

export function convertVideo(file: File, options: VideoConvertOptions, job: JobOptions, durationHint?: number): Promise<MediaOutput> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    const output = `out.${options.format}`;
    const { args, copied } = planVideoConvert(input, output, info, options);
    await engine.exec(args, { duration: info.duration ?? durationHint });
    return {
      name: `${stripExtension(file.name)}.${options.format}`,
      blob: await engine.read(output, mimeFor(options.format)),
      detail: copied ? "Picture copied without quality loss" : undefined,
    };
  });
}

export interface CompressOptions {
  mode: "size" | "quality";
  targetMb: number;
  quality: Quality;
  maxHeight: number;
  speed: Speed;
  removeAudio: boolean;
}

export function compressVideo(file: File, options: CompressOptions, job: JobOptions, durationHint?: number): Promise<MediaOutput> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    const video = videoStream(info);
    if (!video?.width || !video.height) throw new MediaError("This file has no picture track to compress.");
    const audio = options.removeAudio ? undefined : audioStream(info);
    const duration = info.duration ?? durationHint;
    const output = "out.mp4";
    const base = { videoIndex: video.index, audioIndex: audio?.index, speed: options.speed };
    let height = options.maxHeight;
    let warning: string | undefined;

    if (options.mode === "quality") {
      await engine.exec(qualityArgs(input, output, options.quality, { ...base, height, audioKbps: 128 }), { duration });
    } else {
      if (!duration) throw new MediaError("This file doesn't say how long it is, so a size can't be planned. Use a quality level instead.");
      const targetBytes = options.targetMb * 1_000_000;
      const plan = planTargetSize(
        { duration, width: video.width, height: video.height, fps: video.fps ?? 30, hasAudio: !!audio },
        targetBytes,
        options.maxHeight,
      );
      if (!plan) {
        throw new MediaError(`This video is too long to fit in ${options.targetMb} MB. Trim it first, remove the sound, or allow a larger file.`);
      }
      height = plan.height;
      if (plan.rough) warning = "The target is tight for this length, so the picture will look rough. A shorter clip would help.";
      const encode = { ...base, height, audioKbps: plan.audioKbps };
      const [measure] = targetArgs(input, output, plan.videoKbps, encode);
      await engine.exec(measure, { duration, span: [0, 0.4] });
      const encodeAt = async (kbps: number, span: [number, number]) => {
        await engine.exec(targetArgs(input, output, kbps, encode)[1], { duration, span });
        return engine.read(output, "video/mp4");
      };
      let result = await encodeAt(plan.videoKbps, [0.4, 1]);
      if (result.size > targetBytes) {
        // Short or busy clips can overshoot. Aim lower by the amount missed, reusing the first pass.
        const lower = Math.max(30, Math.floor(plan.videoKbps * (targetBytes / result.size) * 0.93));
        result = await encodeAt(lower, [0.5, 1]);
      }
      for (const log of PASS_LOGS) await engine.remove(log);
      if (result.size > targetBytes) warning = `This is as small as it gets at this resolution, but it is still over ${options.targetMb} MB. Pick a lower resolution or trim the video.`;
      return finish(result);
    }
    return finish(await engine.read(output, "video/mp4"));

    function finish(blob: Blob): MediaOutput {
      const shrunk = height > 0 && height < (video?.height ?? 0);
      return {
        name: `${stripExtension(file.name)}-compressed.mp4`,
        blob,
        detail: shrunk ? `Resized to ${height}p` : undefined,
        warning: blob.size >= file.size ? `This came out no smaller than the original (${formatBytes(file.size)}). The video is already well compressed, so keep the original or aim lower.` : warning,
      };
    }
  });
}

const rangeName = (file: File, range: Range, extension: string) =>
  `${stripExtension(file.name)} ${fileTime(range.start)}-${fileTime(range.end)}.${extension}`;

/** Save each range as its own file, or join them all into one. */
export function cutAudio(file: File, ranges: Range[], options: AudioTrimOptions & { join: boolean }, job: JobOptions): Promise<MediaOutput[]> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    if (!audioStream(info)) throw new MediaError(NO_AUDIO);
    const groups = options.join ? [ranges] : ranges.map((r) => [r]);
    const results: MediaOutput[] = [];
    for (const [i, group] of groups.entries()) {
      const plan = planAudioTrim(info, group, options);
      const output = `out.${plan.extension}`;
      const duration = group.reduce((sum, r) => sum + r.end - r.start, 0);
      await engine.exec(plan.args(input, output), { duration, span: [i / groups.length, (i + 1) / groups.length] });
      results.push({
        name:
          group.length > 1
            ? `${stripExtension(file.name)} edited.${plan.extension}`
            : groups.length > 1
              ? `${stripExtension(file.name)} part ${String(i + 1).padStart(String(groups.length).length, "0")}.${plan.extension}`
              : rangeName(file, group[0], plan.extension),
        blob: await engine.read(output, mimeFor(plan.extension)),
        detail: plan.copied ? "Copied without quality loss" : undefined,
      });
      await engine.remove(output);
    }
    return results;
  });
}

/** With `exact`, clips are encoded again as MP4. Otherwise tracks are copied and ranges must start on keyframes. */
export function cutVideo(file: File, ranges: Range[], exact: boolean, job: JobOptions): Promise<MediaOutput[]> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    const extension = exact ? "mp4" : copyExtension(extensionOf(file.name));
    const results: MediaOutput[] = [];
    for (const [i, range] of ranges.entries()) {
      const output = `out.${extension}`;
      const args = (exact ? videoExactArgs : videoCopyArgs)(input, output, range, info);
      await engine.exec(args, { duration: range.end - range.start, span: [i / ranges.length, (i + 1) / ranges.length] });
      results.push({
        name:
          ranges.length > 1
            ? `${stripExtension(file.name)} part ${String(i + 1).padStart(String(ranges.length).length, "0")}.${extension}`
            : rangeName(file, range, extension),
        blob: await engine.read(output, mimeFor(extension)),
        detail: exact ? "Exact cut" : "Copied without quality loss",
      });
      await engine.remove(output);
    }
    return results;
  });
}

export function readKeyframes(file: File, job: JobOptions): Promise<{ keyframes: number[]; duration?: number }> {
  return runEngine([file], job, async (engine) => {
    const info = await engine.probe(engine.inputs[0]);
    if (!videoStream(info)) throw new MediaError("This file has no picture track. To cut sound, use the audio trimmer.");
    return { keyframes: await engine.keyframes(engine.inputs[0], info.startTime), duration: info.duration };
  });
}

/** A small MP4 for previewing files the browser can't play. */
export function makePreview(file: File, job: JobOptions): Promise<Blob> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    await engine.exec(
      [
        "-i", input, ...(videoStream(info) ? ["-map", "0:V:0", "-vf", "scale=-2:'2*trunc(min(360,ih)/2)'", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "30", "-g", "30"] : []),
        "-map", "0:a:0?", "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart", "preview.mp4",
      ],
      { duration: info.duration },
    );
    return engine.read("preview.mp4", "video/mp4");
  });
}

/** Mono samples at a low rate, for drawing long or unusual files the browser can't decode. */
export function decodeForWaveform(file: File, rate: number, job: JobOptions): Promise<{ samples: Uint8Array; duration: number }> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    const audio = audioStream(info);
    if (!audio) throw new MediaError(NO_AUDIO);
    await engine.exec(["-i", input, "-map", `0:${audio.index}`, "-ac", "1", "-ar", String(rate), "-f", "u8", "wave.raw"], { duration: info.duration });
    const samples = new Uint8Array(await (await engine.read("wave.raw", "")).arrayBuffer());
    return { samples, duration: info.duration ?? samples.length / rate };
  });
}

export function mergeAudio(items: { file: File; title: string }[], options: MergeOptions, job: JobOptions): Promise<MediaOutput & { duration: number }> {
  return runEngine(items.map((i) => i.file), job, async (engine) => {
    const infos: ProbeInfo[] = [];
    for (const [i, path] of engine.inputs.entries()) {
      try {
        const info = await engine.probe(path);
        if (!audioStream(info)) throw new MediaError(NO_AUDIO);
        infos.push(info);
      } catch (error) {
        if (error instanceof MediaError) throw new MediaError(`${items[i].file.name}: ${error.message}`);
        throw error;
      }
    }
    const copy = options.format === "copy";
    const gap = copy ? 0 : options.gap;
    const durations = infos.map((info) => info.duration ?? 0);
    const duration = durations.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
    const chapters = options.chapters && supportsChapters(options.format) && durations.every((d) => d > 0);
    await engine.write("chapters.txt", chapterMetadata(items.map((i) => i.title), durations, gap, options.title, chapters));

    let extension: string = options.format;
    if (copy) {
      const plan = copyMergeFormat(infos);
      if ("problem" in plan) throw new MediaError(plan.problem);
      extension = plan.extension;
      await engine.write("list.txt", engine.inputs.map((path) => `file '${path}'`).join("\n"));
      await engine.exec(copyMergeArgs("list.txt", "chapters.txt", `out.${extension}`), { duration });
    } else {
      await engine.exec(mergeArgs(engine.inputs, infos, "chapters.txt", `out.${extension}`, options), { duration });
    }
    return {
      name: `${options.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "merged-audio"}.${extension}`,
      blob: await engine.read(`out.${extension}`, mimeFor(extension)),
      detail: copy ? "Joined without re-encoding" : chapters ? `${items.length} chapters` : undefined,
      duration,
    };
  });
}

export function readInfo(file: File, job: JobOptions): Promise<{ info: ProbeInfo; cover: Blob | null }> {
  return runEngine([file], job, async (engine) => {
    const [input] = engine.inputs;
    const info = await engine.probe(input);
    const art = info.streams.find((s) => s.isCover);
    let cover: Blob | null = null;
    if (art) {
      const extension = art.codec === "png" ? "png" : "jpg";
      cover = await engine
        .exec(["-i", input, "-map", `0:${art.index}`, "-c", "copy", "-frames:v", "1", "-f", "image2", "-update", "1", `cover.${extension}`])
        .then(() => engine.read(`cover.${extension}`, extension === "png" ? "image/png" : "image/jpeg"))
        .catch((error: unknown) => {
          if (error instanceof MediaError) return null;
          throw error;
        });
    }
    return { info, cover };
  });
}

export function writeMetadata(file: File, cover: File | null, options: WriteOptions, suffix: string, job: JobOptions): Promise<MediaOutput> {
  return runEngine(cover ? [file, cover] : [file], job, async (engine) => {
    const [input, coverInput = null] = engine.inputs;
    const info = await engine.probe(input);
    const extension = extensionOf(file.name) || "mp4";
    const output = `out.${extension}`;
    await engine.exec(metadataArgs(input, coverInput, output, extension, info, options), { duration: info.duration });
    return { name: `${stripExtension(file.name)}${suffix}.${extension}`, blob: await engine.read(output, file.type || mimeFor(extension)) };
  });
}

export interface SubtitleRequest {
  index: number;
  name: string;
}

export function extractSubtitles(
  file: File,
  tracks: SubtitleRequest[],
  format: SubtitleFormat,
  duration: number | undefined,
  job: JobOptions,
): Promise<{ name: string; text: string; blob: Blob; srt: string }[]> {
  return runEngine([file], job, async (engine) => {
    const extension = format === "txt" ? "srt" : format;
    const codec = { srt: "srt", vtt: "webvtt", ass: "ass" }[extension];
    // One pass over the file writes every track; the SRT copy is for the preview and line count.
    const args = ["-i", engine.inputs[0]];
    for (const { index } of tracks) {
      args.push("-map", `0:${index}`, "-c:s", "srt", `p${index}.srt`);
      if (extension !== "srt") args.push("-map", `0:${index}`, "-c:s", codec, `t${index}.${extension}`);
    }
    await engine.exec(args, { duration });
    const results = [];
    for (const { index, name } of tracks) {
      const srt = (await engine.readText(`p${index}.srt`)).replace(/\r\n/g, "\n");
      const raw = format === "srt" ? srt : format === "txt" ? srtToText(srt) : (await engine.readText(`t${index}.${extension}`)).replace(/\r\n/g, "\n");
      await engine.remove(`p${index}.srt`);
      if (extension !== "srt") await engine.remove(`t${index}.${extension}`);
      results.push({ name: `${name}.${format}`, text: raw, srt, blob: new Blob([raw], { type: `${mimeFor(format)};charset=utf-8` }) });
    }
    return results;
  });
}

/** Decode an image the browser can't open (TIFF) to PNG. */
export function decodeImage(file: File, job: JobOptions): Promise<Blob> {
  return runEngine([file], job, async (engine) => {
    await engine.exec(["-i", engine.inputs[0], "-frames:v", "1", "image.png"]);
    return engine.read("image.png", "image/png");
  });
}

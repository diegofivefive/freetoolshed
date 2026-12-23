import { loadFFmpeg, resetFFmpeg } from "@/lib/ffmpeg";
import type { ExportFormat, RecordingContainer, TrimRange } from "./types";

export type ExportStatus =
  | "idle"
  | "loading-ffmpeg"
  | "transcoding"
  | "done"
  | "error";

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: string;
}

export interface ExportOptions {
  sourceBlob: Blob;
  sourceContainer: RecordingContainer;
  sourceDurationMs: number;
  trim: TrimRange | null;
  format: ExportFormat;
  /** Re-encode so a trimmed start is exact, instead of copying from the last key frame. */
  exact: boolean;
  onStatusChange?: (status: ExportStatus) => void;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

const TRIM_EPSILON_SECONDS = 0.05;

/**
 * Whether the trim range covers (near enough to) the full recording — in
 * which case WebM exports can skip ffmpeg entirely.
 */
export function isFullRangeTrim(
  trim: TrimRange | null,
  sourceDurationMs: number,
): boolean {
  if (!trim) return true;
  const totalSeconds = sourceDurationMs / 1000;
  return (
    trim.start <= TRIM_EPSILON_SECONDS &&
    trim.end >= totalSeconds - TRIM_EPSILON_SECONDS
  );
}

/**
 * Seconds of video the export will produce. Always >= 0.
 */
export function effectiveExportSeconds(
  trim: TrimRange | null,
  sourceDurationMs: number,
): number {
  const totalSeconds = sourceDurationMs / 1000;
  if (!trim) return totalSeconds;
  return Math.max(0, Math.min(trim.end, totalSeconds) - Math.max(trim.start, 0));
}

const FORMAT_META: Record<
  ExportFormat,
  { extension: string; mimeType: string; outputName: string }
> = {
  webm: { extension: "webm", mimeType: "video/webm", outputName: "output.webm" },
  mp4: { extension: "mp4", mimeType: "video/mp4", outputName: "output.mp4" },
  gif: { extension: "gif", mimeType: "image/gif", outputName: "output.gif" },
};

/** Whether the file can be saved without converting the picture. */
export function canCopy(format: ExportFormat, container: RecordingContainer, exact: boolean): boolean {
  return format === container && !exact;
}

export function buildFFmpegArgs({
  input,
  output,
  format,
  copy,
  trim,
  sourceDurationMs,
}: {
  input: string;
  output: string;
  format: ExportFormat;
  copy: boolean;
  trim: TrimRange | null;
  sourceDurationMs: number;
}): string[] {
  const args: string[] = [];

  // Trim: place -ss / -t BEFORE -i so ffmpeg does a fast seek on the input
  // container. -t is unambiguous (duration from the seek point) regardless
  // of whether -ss is input- or output-scoped.
  if (trim && !isFullRangeTrim(trim, sourceDurationMs)) {
    if (trim.start > TRIM_EPSILON_SECONDS) {
      args.push("-ss", trim.start.toFixed(3));
    }
    const duration = Math.max(0, trim.end - trim.start);
    args.push("-t", duration.toFixed(3));
  }

  args.push("-i", input);

  if (copy) {
    args.push("-c", "copy", "-avoid_negative_ts", "make_zero");
    if (format === "mp4") args.push("-movflags", "+faststart");
  } else if (format === "webm") {
    // Vorbis, because the Opus encoder in this ffmpeg build crashes.
    args.push("-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "4M", "-c:a", "libvorbis");
  } else if (format === "mp4") {
    args.push(
      // H.264 needs even dimensions; a shared window can be any size.
      "-vf",
      "scale=trunc(iw/2)*2:trunc(ih/2)*2",
      "-r",
      "30",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
    );
  } else if (format === "gif") {
    // Two-pass palette generation in a single filter graph for quality.
    args.push(
      "-filter_complex",
      "fps=12,scale='min(720,iw)':-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=5",
    );
    args.push("-loop", "0");
  }

  args.push("-y", output);
  return args;
}

/**
 * Run the export pipeline. Returns the final Blob plus a suggested mime type
 * and file extension. Throws if ffmpeg fails or the abort signal fires.
 */
export async function runExport(options: ExportOptions): Promise<ExportResult> {
  const {
    sourceBlob,
    sourceContainer,
    sourceDurationMs,
    trim,
    format,
    exact,
    onStatusChange,
    onProgress,
    signal,
  } = options;

  const meta = FORMAT_META[format];

  const isFull = isFullRangeTrim(trim, sourceDurationMs);

  // Nothing to change: save the recording as it is.
  if (format === sourceContainer && isFull) {
    onStatusChange?.("done");
    onProgress?.(1);
    return {
      blob: sourceBlob,
      mimeType: meta.mimeType,
      extension: meta.extension,
    };
  }

  onStatusChange?.("loading-ffmpeg");
  onProgress?.(0);
  const ffmpeg = await loadFFmpeg();
  if (signal?.aborted) throw new DOMException("Export cancelled", "AbortError");

  const inputName = `input.${sourceContainer}`;
  const outputName = meta.outputName;

  const handleProgress = (event: { progress: number }) => {
    const p = Number.isFinite(event.progress)
      ? Math.min(1, Math.max(0, event.progress))
      : 0;
    onProgress?.(p);
  };
  ffmpeg.on("progress", handleProgress);

  let aborted = false;
  const onAbort = () => {
    aborted = true;
    try {
      ffmpeg.terminate();
    } catch {
      /* ignore */
    }
    // terminate() destroys the worker; drop the cached instance so the next
    // export kicks off a fresh load.
    resetFFmpeg();
  };
  signal?.addEventListener("abort", onAbort);

  try {
    onStatusChange?.("transcoding");
    await ffmpeg.writeFile(inputName, new Uint8Array(await sourceBlob.arrayBuffer()));
    if (aborted) throw new DOMException("Export cancelled", "AbortError");

    const args = buildFFmpegArgs({
      input: inputName,
      output: outputName,
      format,
      copy: canCopy(format, sourceContainer, exact),
      trim,
      sourceDurationMs,
    });
    let exitCode = 0;
    try {
      exitCode = await ffmpeg.exec(args);
    } catch (execErr) {
      // ffmpeg.terminate() rejects in-flight exec() with a non-AbortError.
      // Promote it to AbortError so the caller can distinguish user cancel
      // from a genuine transcode failure.
      if (aborted) {
        throw new DOMException("Export cancelled", "AbortError");
      }
      // A crash leaves the converter unusable; load a fresh one next time.
      ffmpeg.terminate();
      resetFFmpeg();
      throw execErr;
    }
    if (aborted) throw new DOMException("Export cancelled", "AbortError");
    if (exitCode !== 0) {
      throw new Error(`The video couldn't be converted to ${format.toUpperCase()}.`);
    }

    const data = await ffmpeg.readFile(outputName);
    // ffmpeg.wasm returns Uint8Array | string; string only when the second
    // argument asks for utf-8, which we don't. Cast defensively, then copy
    // into a fresh ArrayBuffer so the Blob constructor's strict type
    // (ArrayBufferView<ArrayBuffer>) is satisfied even if ffmpeg hands back a
    // Uint8Array backed by a SharedArrayBuffer in a worker environment.
    const bytes =
      typeof data === "string"
        ? new TextEncoder().encode(data)
        : (data as Uint8Array);
    const bufferCopy = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const blob = new Blob([bufferCopy], { type: meta.mimeType });

    // Best-effort cleanup of the virtual FS.
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      /* ignore */
    }
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {
      /* ignore */
    }

    onStatusChange?.("done");
    onProgress?.(1);
    return {
      blob,
      mimeType: meta.mimeType,
      extension: meta.extension,
    };
  } finally {
    ffmpeg.off("progress", handleProgress);
    signal?.removeEventListener("abort", onAbort);
  }
}

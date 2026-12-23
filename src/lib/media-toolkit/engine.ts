import type { FFmpeg, FFFSType } from "@ffmpeg/ffmpeg";
import { loadFFmpeg, resetFFmpeg } from "@/lib/ffmpeg";
import { MediaError, explainError } from "./errors";
import { parseKeyframes, parseProbe, type ProbeInfo } from "./probe";

export interface JobOptions {
  signal?: AbortSignal;
  /** 0 to 1, or undefined while the amount is unknown. */
  onProgress?: (fraction: number | undefined) => void;
}

interface ExecOptions {
  /** Length of the output in seconds. Progress is unknown without it. */
  duration?: number;
  /** Share of the whole job this command covers, e.g. [0, 0.5]. */
  span?: [number, number];
}

export interface Engine {
  /** Paths of the input files, in the order given. */
  inputs: string[];
  exec: (args: string[], options?: ExecOptions) => Promise<void>;
  probe: (path: string) => Promise<ProbeInfo>;
  keyframes: (path: string, startTime: number) => Promise<number[]>;
  write: (name: string, data: Uint8Array | string) => Promise<void>;
  read: (name: string, type: string) => Promise<Blob>;
  readText: (name: string) => Promise<string>;
  remove: (name: string) => Promise<void>;
}

const MOUNT = "/in";
const WORKERFS = "WORKERFS" as FFFSType;

function extensionOf(name: string): string {
  return /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? "bin";
}

// One engine, one job at a time.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Run a job in ffmpeg. Input files are mounted, not copied, so ffmpeg reads
 * them from disk piece by piece and only the output has to fit in memory.
 * Aborting stops the worker at once.
 */
export function runEngine<T>(
  files: File[],
  { signal, onProgress }: JobOptions,
  job: (engine: Engine) => Promise<T>,
): Promise<T> {
  const next = queue.then(() => execute(files, { signal, onProgress }, job));
  queue = next.catch(() => {});
  // A cancel answers at once, even while this job waits for its turn.
  return new Promise<T>((resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError")), { once: true });
    next.then(resolve, reject);
  });
}

async function execute<T>(
  files: File[],
  { signal, onProgress }: JobOptions,
  job: (engine: Engine) => Promise<T>,
): Promise<T> {
  signal?.throwIfAborted();
  // A cancel during the download returns at once; the download itself carries on.
  let stopWaiting = () => {};
  const aborted = new Promise<never>((_, reject) => {
    stopWaiting = () => reject(new DOMException("Cancelled", "AbortError"));
    signal?.addEventListener("abort", stopWaiting, { once: true });
  });
  aborted.catch(() => {});

  let ffmpeg: FFmpeg;
  try {
    ffmpeg = await Promise.race([loadFFmpeg(), aborted]);
  } catch (error) {
    signal?.throwIfAborted();
    throw new MediaError(explainError(error));
  }

  let log: string[] = [];
  let current: ExecOptions = {};
  const onLog = ({ message }: { message: string }) => {
    log.push(message);
    if (log.length > 400) log = log.slice(-200);
  };
  const onTime = ({ time }: { time: number }) => {
    const { duration, span = [0, 1] } = current;
    if (!duration || !(time >= 0)) return;
    const share = Math.min(1, time / 1e6 / duration);
    onProgress?.(span[0] + share * (span[1] - span[0]));
  };
  const terminate = () => {
    ffmpeg.terminate();
    resetFFmpeg();
  };
  ffmpeg.on("log", onLog);
  ffmpeg.on("progress", onTime);
  signal?.addEventListener("abort", terminate, { once: true });

  const written = new Set<string>();
  let healthy = true;
  const readText = async (name: string) => String(await ffmpeg.readFile(name, "utf8"));

  const engine: Engine = {
    inputs: files.map((file, i) => `${MOUNT}/${i}.${extensionOf(file.name)}`),
    exec: async (args, options = {}) => {
      current = options;
      log = [];
      written.add(args[args.length - 1]);
      if (!options.duration) onProgress?.(undefined);
      const code = await ffmpeg.exec(["-hide_banner", ...args]);
      if (code !== 0) throw new MediaError(explainError("", log));
    },
    probe: async (path) => {
      written.add("probe.json");
      log = [];
      // ffprobe's return code is not meaningful in this build; the output is.
      await ffmpeg.ffprobe([
        "-v", "error", "-show_format", "-show_streams", "-show_chapters",
        "-of", "json", path, "-o", "probe.json",
      ]);
      const info = parseProbe(await readText("probe.json").catch(() => "{}"));
      if (info.streams.length === 0) throw new MediaError(explainError("", [...log, "Invalid data found"]));
      return info;
    },
    keyframes: async (path, startTime) => {
      written.add("keys.csv");
      await ffmpeg.ffprobe([
        "-v", "error", "-select_streams", "v:0",
        "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0", path, "-o", "keys.csv",
      ]);
      return parseKeyframes(await readText("keys.csv"), startTime);
    },
    write: async (name, data) => {
      written.add(name);
      await ffmpeg.writeFile(name, typeof data === "string" ? new TextEncoder().encode(data) : data);
    },
    read: async (name, type) => {
      const data = (await ffmpeg.readFile(name)) as Uint8Array<ArrayBuffer>;
      if (data.byteLength === 0) {
        throw new MediaError("The result came out empty. Check that the selected part of the file has something in it.");
      }
      return new Blob([data], { type });
    },
    readText,
    remove: async (name) => {
      written.delete(name);
      await ffmpeg.deleteFile(name).catch(() => {});
    },
  };

  try {
    if (files.length > 0) {
      await ffmpeg.createDir(MOUNT).catch(() => {});
      await ffmpeg.mount(
        WORKERFS,
        { blobs: files.map((file, i) => ({ name: `${i}.${extensionOf(file.name)}`, data: file })) },
        MOUNT,
      );
    }
    return await job(engine);
  } catch (error) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    if (error instanceof MediaError) throw error;
    // Anything else is a crash inside the engine, which leaves it unusable.
    healthy = false;
    const message = explainError(error, log);
    terminate();
    throw new MediaError(message);
  } finally {
    signal?.removeEventListener("abort", stopWaiting);
    signal?.removeEventListener("abort", terminate);
    ffmpeg.off("log", onLog);
    ffmpeg.off("progress", onTime);
    if (healthy && !signal?.aborted) {
      for (const name of written) await ffmpeg.deleteFile(name).catch(() => {});
      if (files.length > 0) await ffmpeg.unmount(MOUNT).catch(() => {});
    }
  }
}

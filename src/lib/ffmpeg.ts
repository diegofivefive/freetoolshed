/**
 * Shared ffmpeg.wasm loader. Uses the single-threaded UMD build, which does
 * not need COOP/COEP headers (this site sets none).
 *
 * The engine files are fetched once per page visit and kept, so starting again
 * after a cancelled job does not download anything. `subscribeEngine` and
 * `getEngineState` expose the download for a progress display.
 *
 * Used by: screen-recorder, media-toolkit.
 */

import type { FFmpeg } from "@ffmpeg/ffmpeg";

// Pin a specific core version so we don't get surprise upgrades. 0.12.10 is
// the last version compatible with @ffmpeg/ffmpeg ^0.12.15.
const CORE_VERSION = "0.12.10";
const CORE_BASE_URL = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/umd`;
/** Unpacked size of ffmpeg-core.wasm. The server sends it compressed without this total. */
const WASM_BYTES = 32_232_419;
/** What the visitor downloads on first use: the compressed size. */
export const ENGINE_DOWNLOAD_BYTES = 10_300_000;

export interface EngineState {
  phase: "idle" | "downloading" | "starting" | "ready" | "failed";
  /** Share of the download that has arrived, 0 to 1. */
  progress: number;
}

const IDLE: EngineState = { phase: "idle", progress: 0 };
let state: EngineState = IDLE;
const listeners = new Set<() => void>();

function setState(next: EngineState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeEngine(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getEngineState(): EngineState {
  return state;
}

export function getServerEngineState(): EngineState {
  return IDLE;
}

export class EngineDownloadError extends Error {
  constructor(cause: unknown) {
    super("The media engine could not be downloaded.", { cause });
    this.name = "EngineDownloadError";
  }
}

async function fetchWithProgress(
  url: string,
  type: string,
  onBytes?: (received: number) => void,
): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  if (!response.body) return URL.createObjectURL(new Blob([await response.arrayBuffer()], { type }));
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onBytes?.(received);
  }
  return URL.createObjectURL(new Blob(chunks, { type }));
}

let corePromise: Promise<{ coreURL: string; wasmURL: string }> | null = null;

/** Blob URLs for the engine files. Same-origin, so the worker can import them. */
function loadCore() {
  if (corePromise) return corePromise;
  let shown = -1;
  setState({ phase: "downloading", progress: 0 });
  const promise = Promise.all([
    fetchWithProgress(`${CORE_BASE_URL}/ffmpeg-core.js`, "text/javascript"),
    fetchWithProgress(`${CORE_BASE_URL}/ffmpeg-core.wasm`, "application/wasm", (received) => {
      const percent = Math.min(100, Math.floor((received / WASM_BYTES) * 100));
      if (percent === shown) return;
      shown = percent;
      setState({ phase: "downloading", progress: percent / 100 });
    }),
  ]).then(([coreURL, wasmURL]) => ({ coreURL, wasmURL }));
  corePromise = promise;
  promise.catch(() => {
    corePromise = null;
  });
  return promise;
}

let ffmpegPromise: Promise<FFmpeg> | null = null;
/** Counts instances, so one that was dropped while loading stays quiet. */
let generation = 0;

export async function loadFFmpeg(): Promise<FFmpeg> {
  if (ffmpegPromise) return ffmpegPromise;

  const mine = ++generation;
  const promise = (async () => {
    let core: { coreURL: string; wasmURL: string };
    let FFmpegCtor: typeof FFmpeg;
    try {
      [core, { FFmpeg: FFmpegCtor }] = await Promise.all([loadCore(), import("@ffmpeg/ffmpeg")]);
    } catch (error) {
      throw new EngineDownloadError(error);
    }
    if (mine === generation) setState({ phase: "starting", progress: 1 });
    const ffmpeg = new FFmpegCtor();
    await ffmpeg.load(core);
    if (mine === generation) setState({ phase: "ready", progress: 1 });
    return ffmpeg;
  })();
  ffmpegPromise = promise;

  // Reset the cached promise on failure so the user can retry.
  promise.catch(() => {
    if (mine !== generation) return;
    ffmpegPromise = null;
    setState({ phase: "failed", progress: 0 });
  });

  return promise;
}

export function isFFmpegLoaded(): boolean {
  return ffmpegPromise !== null;
}

/**
 * Drop the cached instance so the next `loadFFmpeg()` call starts a new one.
 * Needed after `ffmpeg.terminate()`, which destroys the backing web worker.
 * The downloaded engine files are kept.
 */
export function resetFFmpeg(): void {
  generation++;
  ffmpegPromise = null;
  setState(IDLE);
}

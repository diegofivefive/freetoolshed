"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { explainError, isAbort } from "@/lib/media-toolkit/errors";
import type { JobOptions } from "@/lib/media-toolkit/engine";
import type { MediaOutput } from "@/lib/media-toolkit/jobs";
import { readMediaInfo, type NativeInfo } from "./media-info";

let nextId = 0;
export const makeId = () => `m${++nextId}`;

/** A result with an object URL for playing it. */
export interface SavedOutput extends MediaOutput {
  id: string;
  url: string;
}

export interface JobState {
  running: boolean;
  /** 0 to 1, or undefined while unknown. */
  progress?: number;
  startedAt: number;
  now: number;
}

const IDLE: JobState = { running: false, startedAt: 0, now: 0 };

/** Warn before the page is closed in the middle of a job. */
function useLeaveGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [active]);
}

/** One job at a time with progress, cancel and a readable error. Cancels itself on unmount. */
export function useJob() {
  const [state, setState] = useState<JobState>(IDLE);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);
  useLeaveGuard(state.running);

  const run = useCallback(async <T,>(task: (job: JobOptions) => Promise<T>): Promise<T | null> => {
    controller.current?.abort();
    const mine = new AbortController();
    controller.current = mine;
    const startedAt = Date.now();
    setError(null);
    setState({ running: true, startedAt, now: startedAt });
    try {
      return await task({
        signal: mine.signal,
        onProgress: (progress) => {
          if (controller.current === mine) setState({ running: true, progress, startedAt, now: Date.now() });
        },
      });
    } catch (problem) {
      if (!isAbort(problem) && controller.current === mine) setError(explainError(problem));
      return null;
    } finally {
      if (controller.current === mine) {
        controller.current = null;
        setState(IDLE);
      }
    }
  }, []);

  const cancel = useCallback(() => controller.current?.abort(), []);
  const clearError = useCallback(() => setError(null), []);
  return { ...state, error, run, cancel, clearError };
}

/** Finished files. Releases their memory when they are removed or the tool closes. */
export function useOutputs() {
  const [outputs, setOutputs] = useState<SavedOutput[]>([]);
  const urls = useRef(new Map<string, string>());
  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const wrap = useCallback((output: MediaOutput): SavedOutput => {
    const id = makeId();
    const url = URL.createObjectURL(output.blob);
    urls.current.set(id, url);
    return { ...output, id, url };
  }, []);
  const release = useCallback((id: string) => {
    const url = urls.current.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.current.delete(id);
  }, []);

  const add = useCallback((made: MediaOutput[]) => {
    const saved = made.map(wrap);
    setOutputs((prev) => [...saved, ...prev]);
  }, [wrap]);
  const replace = useCallback((made: MediaOutput[]) => {
    [...urls.current.keys()].forEach(release);
    setOutputs(made.map(wrap));
  }, [release, wrap]);
  const remove = useCallback((id: string) => {
    release(id);
    setOutputs((prev) => prev.filter((o) => o.id !== id));
  }, [release]);
  const clear = useCallback(() => replace([]), [replace]);
  return { outputs, add, replace, remove, clear };
}

/** An object URL for the current file, released when the file changes. */
export function useFileUrl() {
  const [url, setUrl] = useState<string | null>(null);
  const held = useRef<string | null>(null);
  const set = useCallback((blob: Blob | null) => {
    if (held.current) URL.revokeObjectURL(held.current);
    held.current = blob ? URL.createObjectURL(blob) : null;
    setUrl(held.current);
  }, []);
  useEffect(
    () => () => {
      if (held.current) URL.revokeObjectURL(held.current);
    },
    [],
  );
  return [url, set] as const;
}

export interface QueueItem {
  id: string;
  file: File;
  /** Undefined while it is being read. */
  info?: NativeInfo;
  status: "waiting" | "working" | "done" | "failed";
  progress?: number;
  error?: string;
  result?: SavedOutput;
  /** Settings the result or error came from. */
  resultKey?: string;
}

/** Not tried yet with these settings. Failed files wait for a retry or a change of settings. */
export const isDue = (item: QueueItem, settingsKey: string) =>
  item.status === "waiting" || item.status === "working" || item.resultKey !== settingsKey;

export type ProcessFile = (item: QueueItem, job: JobOptions) => Promise<MediaOutput>;

/** Files worked through one by one. Results stay until their file is removed or done again. */
export function useBatch(settingsKey: string, process: ProcessFile) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [job, setJob] = useState<JobState>(IDLE);
  const latest = useRef<QueueItem[]>([]);
  const controller = useRef<AbortController | null>(null);

  // The ref is the source of truth, so the running loop sees files added or removed meanwhile.
  const update = useCallback((change: (items: QueueItem[]) => QueueItem[]) => {
    latest.current = change(latest.current);
    setItems(latest.current);
  }, []);
  const patch = useCallback(
    (id: string, values: Partial<QueueItem>) => update((prev) => prev.map((i) => (i.id === id ? { ...i, ...values } : i))),
    [update],
  );
  const release = (item: QueueItem | undefined) => {
    if (item?.result) URL.revokeObjectURL(item.result.url);
  };

  useEffect(
    () => () => {
      controller.current?.abort();
      latest.current.forEach(release);
    },
    [],
  );
  useLeaveGuard(job.running);

  const add = useCallback(
    (files: File[]) => {
      const added = files.map((file): QueueItem => ({ id: makeId(), file, status: "waiting" }));
      update((prev) => [...prev, ...added]);
      void (async () => {
        for (const { id, file } of added) {
          if (latest.current.some((i) => i.id === id)) patch(id, { info: await readMediaInfo(file) });
        }
      })();
    },
    [patch, update],
  );

  const cancel = useCallback(() => controller.current?.abort(), []);
  const current = useRef<{ id: string; stop: AbortController } | null>(null);

  const remove = useCallback(
    (id: string) => {
      if (current.current?.id === id) current.current.stop.abort();
      release(latest.current.find((i) => i.id === id));
      update((prev) => prev.filter((i) => i.id !== id));
    },
    [update],
  );
  const clear = useCallback(() => {
    controller.current?.abort();
    latest.current.forEach(release);
    update(() => []);
  }, [update]);

  const run = useCallback(
    async (ids?: string[]) => {
      if (controller.current) return;
      const all = new AbortController();
      controller.current = all;
      const tried = new Set<string>();
      const startedAt = Date.now();
      setJob({ running: true, startedAt, now: startedAt });
      const isNext = (i: QueueItem) => !tried.has(i.id) && (ids ? ids.includes(i.id) : isDue(i, settingsKey));
      for (;;) {
        const item = latest.current.find(isNext);
        if (!item || all.signal.aborted) break;
        tried.add(item.id);
        const { id } = item;
        const stop = new AbortController();
        current.current = { id, stop };
        const total = tried.size + latest.current.filter(isNext).length;
        const report = (progress: number | undefined) => {
          const overall = total === 1 ? progress : (tried.size - 1 + (progress ?? 0)) / total;
          setJob({ running: true, progress: overall, startedAt, now: Date.now() });
        };
        report(undefined);
        patch(id, { status: "working", progress: undefined, error: undefined });
        try {
          const output = await process(item, {
            signal: AbortSignal.any([all.signal, stop.signal]),
            onProgress: (progress) => {
              patch(id, { progress });
              report(progress);
            },
          });
          const now = latest.current.find((i) => i.id === id);
          if (now) {
            release(now);
            patch(id, { status: "done", resultKey: settingsKey, result: { ...output, id, url: URL.createObjectURL(output.blob) } });
          }
        } catch (problem) {
          // After a cancel, an earlier result is still good.
          if (isAbort(problem)) patch(id, { status: item.result ? "done" : "waiting" });
          else patch(id, { status: "failed", error: explainError(problem), resultKey: settingsKey });
        }
      }
      controller.current = null;
      current.current = null;
      setJob(IDLE);
    },
    [patch, process, settingsKey],
  );

  return { items, job, add, remove, clear, run, cancel };
}

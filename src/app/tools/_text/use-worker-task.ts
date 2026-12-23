"use client";

import { useEffect, useRef, useState } from "react";

export type WorkerTaskStatus = "idle" | "busy" | "done" | "timeout" | "failed";

/** What a worker posts back: "started" when it begins, then one result. */
export type WorkerReply<O> = { started: true } | { result: O } | { error: string };

interface TaskState<I, O> {
  input: I;
  status: "done" | "timeout" | "failed";
  result: O | null;
  error?: string;
}

/** Answer each message with the result of `work`, in the form useWorkerTask expects. */
export function serveWorker<I, O>(work: (input: I) => O): void {
  self.onmessage = (event: MessageEvent<I>) => {
    self.postMessage({ started: true } satisfies WorkerReply<O>);
    try {
      self.postMessage({ result: work(event.data) } satisfies WorkerReply<O>);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      self.postMessage({ error: message } satisfies WorkerReply<O>);
    }
  };
}

/**
 * Run the latest input through a worker. A newer input or the time limit stops
 * the work by ending the worker, so a runaway job can't freeze the page.
 * `input` must keep its identity between renders (useMemo). The last finished
 * result stays available while the next one is being worked out.
 */
export function useWorkerTask<I, O>(
  createWorker: () => Worker,
  input: I | null,
  { timeout, delay = 80 }: { timeout: number; delay?: number },
): { status: WorkerTaskStatus; result: O | null; resultInput: I | null; error?: string } {
  const worker = useRef<Worker | null>(null);
  const [state, setState] = useState<TaskState<I, O> | null>(null);

  useEffect(() => {
    if (input === null) return;
    let limit: ReturnType<typeof setTimeout> | undefined;
    let running = false;

    const stop = () => {
      worker.current?.terminate();
      worker.current = null;
      running = false;
    };

    const start = setTimeout(() => {
      const current = (worker.current ??= createWorker());
      running = true;
      current.onmessage = (event: MessageEvent<WorkerReply<O>>) => {
        const reply = event.data;
        clearTimeout(limit);
        if ("started" in reply) {
          limit = setTimeout(() => {
            stop();
            setState({ input, status: "timeout", result: null });
          }, timeout);
          return;
        }
        running = false;
        setState(
          "error" in reply
            ? { input, status: "failed", result: null, error: reply.error }
            : { input, status: "done", result: reply.result },
        );
      };
      current.onerror = () => {
        clearTimeout(limit);
        stop();
        setState({ input, status: "failed", result: null });
      };
      current.postMessage(input);
    }, delay);

    return () => {
      clearTimeout(start);
      clearTimeout(limit);
      if (running) stop();
    };
  }, [createWorker, input, timeout, delay]);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  if (input === null) return { status: "idle", result: null, resultInput: null };
  return {
    status: state?.input === input ? state.status : "busy",
    result: state?.result ?? null,
    resultInput: state?.input ?? null,
    error: state?.error,
  };
}

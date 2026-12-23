"use client";

import { useEffect, useState } from "react";
import type { Digests } from "@/lib/hash-generator/format";
import type { HashName } from "@/lib/hash-generator/hashes";
import type { HashReply, HashRequest } from "./hash.worker";

export interface HashJob {
  id: string;
  source: Blob;
}

export type HashStatus =
  | { state: "waiting" }
  | { state: "working"; progress: number }
  | { state: "done"; digests: Digests }
  | { state: "failed"; message: string };

const createWorker = () => new Worker(new URL("./hash.worker.ts", import.meta.url), { type: "module" });

interface Finished {
  names: HashName[];
  key: Uint8Array | null;
  items: Map<string, { source: Blob; status: HashStatus }>;
}

/**
 * Hash each job in turn in a worker. `jobs`, `names` and `key` must keep their
 * identity between renders. Finished jobs are kept when only the list changes.
 */
export function useHashes(jobs: HashJob[], names: HashName[], key: Uint8Array | null): (id: string) => HashStatus {
  const [finished, setFinished] = useState<Finished>({ names, key, items: new Map() });
  const [progress, setProgress] = useState<{ id: string; source: Blob; value: number } | null>(null);
  const current = finished.names === names && finished.key === key ? finished.items : null;
  const next = names.length === 0 ? undefined : jobs.find((job) => current?.get(job.id)?.source !== job.source);
  const nextId = next?.id;
  const source = next?.source;

  useEffect(() => {
    if (nextId === undefined || !source) return;
    const worker = createWorker();
    const finish = (status: HashStatus) => {
      worker.terminate();
      setFinished((old) => {
        const items = new Map(old.names === names && old.key === key ? old.items : []);
        items.set(nextId, { source, status });
        return { names, key, items };
      });
    };
    worker.onmessage = (event: MessageEvent<HashReply>) => {
      const reply = event.data;
      if ("progress" in reply) setProgress({ id: nextId, source, value: reply.progress });
      else if ("digests" in reply) finish({ state: "done", digests: reply.digests });
      else finish({ state: "failed", message: reply.error });
    };
    worker.onerror = () => finish({ state: "failed", message: "Hashing failed. Reload the page and try again." });
    const request: HashRequest = { source, names, key };
    worker.postMessage(request);
    return () => worker.terminate();
  }, [nextId, source, names, key]);

  return (id) => {
    const done = current?.get(id);
    const job = jobs.find((item) => item.id === id);
    if (done && done.source === job?.source) return done.status;
    if (id === nextId) {
      return { state: "working", progress: progress?.id === id && progress.source === source ? progress.value : 0 };
    }
    return { state: "waiting" };
  };
}

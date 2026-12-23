"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/shared/workspace";
import { formatBytes } from "@/lib/download";
import { ENGINE_DOWNLOAD_BYTES, getEngineState, getServerEngineState, subscribeEngine } from "@/lib/ffmpeg";
import { formatRemaining } from "@/lib/media-toolkit/time";
import type { JobState } from "./use-media";

export function useEngineState() {
  return useSyncExternalStore(subscribeEngine, getEngineState, getServerEngineState);
}

/** Progress of a running job, including the one-time engine download, with a cancel button. */
export function JobProgress({ job, label, onCancel }: { job: JobState; label: string; onCancel: () => void }) {
  const engine = useEngineState();
  if (!job.running) return null;
  const downloading = engine.phase === "downloading";
  const remaining = job.progress === undefined || downloading ? null : formatRemaining(job.now - job.startedAt, job.progress);
  return (
    <div className="flex items-end gap-3 border-b border-border px-4 py-3 sm:px-5" data-testid="job-progress">
      <div className="min-w-0 flex-1">
        <ProgressBar
          value={downloading ? engine.progress : job.progress}
          label={
            downloading
              ? `Downloading the media engine (about ${formatBytes(ENGINE_DOWNLOAD_BYTES)}, first time only)`
              : engine.phase === "starting"
                ? "Starting the media engine"
                : remaining
                  ? `${label}, ${remaining}`
                  : label
          }
        />
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Field, Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { downloadBlob, formatBytes } from "@/lib/download";
import { effectiveExportSeconds, isFullRangeTrim, runExport, type ExportStatus } from "@/lib/screen-recorder/export";
import { buildDefaultFilename, formatPrecise, sanitizeFilename } from "@/lib/screen-recorder/format";
import type { ExportFormat, Recording, TrimRange } from "@/lib/screen-recorder/types";
import { MIN_TRIM_SECONDS, TrimTimeline } from "./trim-timeline";

interface ReviewPanelProps {
  recording: Recording;
  url: string;
  saved: boolean;
  onSaved: () => void;
  onRecordAgain: () => void;
}

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "mp4", label: "MP4" },
  { value: "webm", label: "WebM" },
  { value: "gif", label: "GIF" },
];

export function ReviewPanel({
  recording,
  url,
  saved,
  onSaved,
  onRecordAgain,
}: ReviewPanelProps) {
  const total = recording.durationMs / 1000;
  const videoRef = useRef<HTMLVideoElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [trim, setTrim] = useState<TrimRange>({ start: 0, end: total });
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [name, setName] = useState(() => buildDefaultFilename(recording.createdAt));
  const [format, setFormat] = useState<ExportFormat>(recording.container);
  const [exact, setExact] = useState(false);
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const busy = status === "loading-ffmpeg" || status === "transcoding";
  const full = isFullRangeTrim(trim, recording.durationMs);
  const sameFormat = format === recording.container;
  const length = effectiveExportSeconds(trim, recording.durationMs);

  useEffect(() => () => abortRef.current?.abort(), []);

  const seek = (seconds: number) => {
    if (videoRef.current) videoRef.current.currentTime = seconds;
    setCurrent(seconds);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    if (video.currentTime < trim.start - 0.05 || video.currentTime >= trim.end - 0.05) video.currentTime = trim.start;
    void video.play().catch(() => undefined);
  };

  // Stop at the trim end. timeupdate only fires about four times a second.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const check = () => {
      const video = videoRef.current;
      if (video) {
        setCurrent(video.currentTime);
        if (video.currentTime >= trim.end) {
          video.pause();
          video.currentTime = trim.end;
        }
      }
      frame = requestAnimationFrame(check);
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [playing, trim.end]);

  const shortcutsRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    shortcutsRef.current = (event) => {
      const target = event.target;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target instanceof Element && target.closest("input, textarea, select, button, a, summary, [role=dialog], [contenteditable]")) return;
      const key = event.key.toLowerCase();
      if (key === " ") togglePlay();
      else if (key === "i") setTrim({ start: Math.min(current, trim.end - MIN_TRIM_SECONDS), end: trim.end });
      else if (key === "o") setTrim({ start: trim.start, end: Math.max(current, trim.start + MIN_TRIM_SECONDS) });
      else return;
      event.preventDefault();
    };
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => shortcutsRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const save = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setMessage(null);
    setProgress(0);
    try {
      const result = await runExport({
        sourceBlob: recording.blob,
        sourceContainer: recording.container,
        sourceDurationMs: recording.durationMs,
        trim,
        format,
        exact: exact && !full,
        onStatusChange: setStatus,
        onProgress: setProgress,
        signal: controller.signal,
      });
      const filename = `${sanitizeFilename(name)}.${result.extension}`;
      downloadBlob(result.blob, filename);
      setMessage({ tone: "success", text: `Saved ${filename} (${formatBytes(result.blob.size)}).` });
      onSaved();
    } catch (error) {
      if (controller.signal.aborted) return;
      const detail = error instanceof Error && error.message.startsWith("The video") ? error.message : "The export didn't finish.";
      const container = recording.container === "mp4" ? "MP4" : "WebM";
      setMessage({
        tone: "error",
        text: `${detail} Your recording is still here: choose ${container} with the trim reset to save the original, or check your connection and try again.`,
      });
    } finally {
      setStatus("idle");
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const hint = sameFormat
    ? full
      ? "Saved exactly as recorded, straight away."
      : exact
        ? "Re-encodes the video so it starts exactly where you trimmed. Slower."
        : "Quick trim: no quality loss. The start can land up to about a second early."
    : format === "gif"
      ? "12 frames a second, up to 720 pixels wide, no sound. Best under 15 seconds."
      : "Converts on your computer, which can take longer than the recording itself.";

  return (
    <Workspace>
      <WorkspaceBar>
        <p className="mr-auto text-sm text-muted-foreground">
          {formatPrecise(total)} recorded, {formatBytes(recording.blob.size)}
        </p>
        <ConfirmButton
          variant="outline"
          when={!saved}
          title="Start a new recording?"
          description="This recording hasn't been downloaded. Starting again deletes it."
          confirmLabel="Delete and start again"
          onConfirm={onRecordAgain}
        >
          <Video /> New recording
        </ConfirmButton>
      </WorkspaceBar>
      <WorkspaceSplit
        aside={
          <>
            <Field label="Format" hint={hint}>
              <Segmented label="Format" className="flex" value={format} onValueChange={setFormat} options={FORMATS} />
            </Field>
            {sameFormat && !full && (
              <label className="flex items-center justify-between gap-3 text-sm font-medium">
                Exact start
                <Switch checked={exact} onCheckedChange={setExact} />
              </label>
            )}
            <Field label="File name" htmlFor="recording-name">
              <Input id="recording-name" value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            {busy ? (
              <div className="space-y-3">
                <ProgressBar
                  label={status === "loading-ffmpeg" ? "Loading the converter (about 10 MB, once)" : "Converting"}
                  value={status === "transcoding" && progress > 0 ? progress : undefined}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    abortRef.current?.abort();
                    setStatus("idle");
                  }}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button size="lg" className="w-full" onClick={save}>
                <Download /> Download {format === "webm" ? "WebM" : format.toUpperCase()}
              </Button>
            )}
            {message && <Notice tone={message.tone}>{message.text}</Notice>}
          </>
        }
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg bg-black">
            <video
              ref={videoRef}
              src={url}
              playsInline
              preload="auto"
              aria-label="Your recording"
              className="mx-auto block aspect-video max-h-[60vh] w-full object-contain"
              onClick={togglePlay}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
            />
          </div>
          <TrimTimeline total={total} trim={trim} current={current} onTrim={setTrim} onSeek={seek} />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={togglePlay}>
              {playing ? <Pause /> : <Play />}
              {playing ? "Pause" : "Play"}
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">
              {formatPrecise(current)} of {formatPrecise(total)}
            </span>
            <span className="ml-auto text-sm tabular-nums">Keeping {formatPrecise(length)}</span>
            <Button variant="ghost" disabled={full} onClick={() => setTrim({ start: 0, end: total })}>
              <RotateCcw /> Reset trim
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Drag the blue ends to trim. Keys: Space plays, I sets the start here, O sets the end here.
          </p>
        </div>
      </WorkspaceSplit>
    </Workspace>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftToLine, ArrowRightToLine, FolderOpen, Pause, Play, Plus, Repeat, Scissors, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { formatBytes } from "@/lib/download";
import type { JobOptions } from "@/lib/media-toolkit/engine";
import { LARGE_INPUT_BYTES, MAX_INPUT_MB } from "@/lib/media-toolkit/formats";
import { makePreview, type MediaOutput } from "@/lib/media-toolkit/jobs";
import { formatClock } from "@/lib/media-toolkit/time";
import { cleanMarkers, equalMarkers, segmentsFrom, type Range } from "@/lib/media-toolkit/trim";
import { JobProgress, useEngineState } from "./engine-status";
import { readMediaInfo, type NativeInfo } from "./media-info";
import { OutputPanel } from "./output-panel";
import { TimeField } from "./time-field";
import { Filmstrip, Waveform } from "./timeline-art";
import { TrimTimeline, type TrimMode } from "./trim-timeline";
import { useFileUrl, useJob, useOutputs } from "./use-media";
import type { Peaks } from "./waveform-data";

/** What a tool learns about a file in the background. */
export interface Analysis {
  duration?: number;
  peaks?: Peaks;
  keyframes?: number[];
}

export interface TrimContext {
  ranges: Range[];
  mode: TrimMode;
  analysis: Analysis | null;
  /** Moves the start or the cuts, e.g. onto keyframes. */
  setRange: (range: Range) => void;
}

interface TrimToolProps {
  kind: "audio" | "video";
  accept: string;
  title: string;
  hint: string;
  modes: { value: TrimMode; label: string }[];
  steps: [number, number, number];
  analyse: (file: File, info: NativeInfo, job: JobOptions) => Promise<Analysis>;
  cut: (file: File, context: TrimContext, job: JobOptions) => Promise<MediaOutput[]>;
  settings: (context: TrimContext) => ReactNode;
  showKeyframes?: boolean;
  guide: ToolGuideSection[];
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=listbox], [role=combobox]");

/** Pick a file, choose parts on a timeline, save them. Shared by the audio and video trimmers. */
export function TrimTool({ kind, accept, title, hint, modes, steps, analyse, cut, settings, showKeyframes, guide }: TrimToolProps) {
  const media = useRef<HTMLVideoElement>(null);
  /** Counts opened files, so a slow one can't overwrite the next. */
  const loads = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<NativeInfo | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [url, setUrl] = useFileUrl();
  const [mode, setMode] = useState<TrimMode>("keep");
  const [range, setRange] = useState<Range>({ start: 0, end: 0 });
  const [markers, setMarkers] = useState<number[]>([]);
  const [parts, setParts] = useState("2");
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const { outputs, add, remove } = useOutputs();
  const job = useJob();
  const study = useJob();
  const engine = useEngineState();

  const duration = info?.duration ?? analysis?.duration ?? 0;
  const ready = duration > 0;
  const ranges =
    mode === "split"
      ? segmentsFrom(markers, duration)
      : mode === "keep"
        ? [range]
        : [{ start: 0, end: range.start }, { start: range.end, end: duration }].filter((r) => r.end - r.start > 0.05);
  const context: TrimContext = { ranges, mode, analysis, setRange };
  const kept = ranges.reduce((sum, r) => sum + r.end - r.start, 0);

  const seek = useCallback(
    (time: number) => {
      const t = Math.min(duration, Math.max(0, time));
      setPlayhead(t);
      if (media.current) media.current.currentTime = t;
    },
    [duration],
  );

  const load = async ([next]: File[]) => {
    const turn = ++loads.current;
    job.cancel();
    study.cancel();
    setFile(next);
    setInfo(null);
    setAnalysis(null);
    setUrl(null);
    setRange({ start: 0, end: 0 });
    setMarkers([]);
    setPlayhead(0);
    setPlaying(false);
    job.clearError();
    const native = await readMediaInfo(next);
    if (turn !== loads.current) return;
    const playable = native.playable && (kind === "audio" || native.kind === "video");
    setInfo({ ...native, playable });
    if (native.duration) setRange({ start: 0, end: native.duration });
    if (playable) setUrl(next);
    const found = await study.run(async (options) => {
      const result = await analyse(next, native, options);
      // Sound is quick to convert, so an unplayable audio file gets a playable copy without asking.
      if (kind === "audio" && !playable) setUrl(await makePreview(next, options));
      return result;
    });
    if (!found) return;
    setAnalysis(found);
    if (!native.duration && found.duration) setRange({ start: 0, end: found.duration });
  };

  const buildPreview = async () => {
    if (!file) return;
    const preview = await job.run((options) => makePreview(file, options));
    if (preview) setUrl(preview);
  };

  const save = async () => {
    if (!file) return;
    media.current?.pause();
    const made = await job.run((options) => cut(file, context, options));
    if (made) add(made);
  };

  // Follow the player closely, stop at the end of the selection and jump over a removed part.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const follow = () => {
      const player = media.current;
      if (player) {
        const t = player.currentTime;
        if (mode === "remove" && t >= range.start && t < range.end) player.currentTime = range.end;
        else if (mode === "keep" && t >= range.end && t < range.end + 0.3) {
          if (loop) player.currentTime = range.start;
          else {
            player.pause();
            player.currentTime = range.end;
          }
        }
        setPlayhead(player.currentTime);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing, mode, range, loop]);

  const play = (from?: number) => {
    const player = media.current;
    if (!player) return;
    if (from !== undefined) player.currentTime = from;
    else if (player.currentTime >= duration - 0.05) player.currentTime = 0;
    void player.play().catch(() => {});
  };
  const toggle = () => (playing ? media.current?.pause() : play());
  const startHere = () => setRange((r) => ({ start: Math.min(playhead, duration - 0.05), end: playhead < r.end - 0.05 ? r.end : duration }));
  const endHere = () => setRange((r) => ({ start: playhead > r.start + 0.05 ? r.start : 0, end: Math.max(playhead, 0.05) }));
  const mark = () => setMarkers((m) => cleanMarkers([...m, playhead], duration));

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (event) => {
      if (!ready || event.metaKey || event.ctrlKey || typing(event.target)) return;
      const onControl = event.target instanceof HTMLElement && !!event.target.closest("button, a, summary");
      const step = event.altKey ? steps[0] : event.shiftKey ? steps[2] : steps[1];
      const key = event.key.toLowerCase();
      if (key === " " && !onControl) toggle();
      else if (key === "i" && mode !== "split") startHere();
      else if (key === "o" && mode !== "split") endHere();
      else if (key === "m" && mode === "split") mark();
      else if (key === "arrowleft") seek(playhead - step);
      else if (key === "arrowright") seek(playhead + step);
      else return;
      event.preventDefault();
    };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  if (!file) {
    return (
      <>
        <Workspace className="p-4 sm:p-5">
          <FileUpload accept={accept} maxSizeMB={MAX_INPUT_MB} onFiles={load} title={title} hint={hint} />
        </Workspace>
        <ToolGuide sections={guide} />
      </>
    );
  }

  const events = {
    ref: media,
    src: url ?? undefined,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
  };
  const splitting = mode === "split";
  const count = splitting ? ranges.length : 1;

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented label="What to do" value={mode} onValueChange={setMode} options={modes} />
          <p className="min-w-0 flex-1 basis-40 truncate px-1 text-sm text-muted-foreground" title={file.name}>
            {[file.name, formatBytes(file.size), ready && formatClock(duration), info?.width && `${info.width} × ${info.height}`].filter(Boolean).join(" · ")}
          </p>
          <PickFile accept={accept} onFile={(f) => load([f])} />
          <Button type="button" onClick={save} disabled={!ready || job.running || ranges.length === 0 || (splitting && markers.length === 0)}>
            <Scissors />
            {splitting ? (markers.length ? `Save ${count} parts` : "Add a cut first") : kind === "video" ? "Save clip" : "Save audio"}
          </Button>
        </WorkspaceBar>
        <JobProgress job={job} label="Cutting" onCancel={job.cancel} />
        {job.error && <Notice tone="error" className="m-4">{job.error}</Notice>}
        <WorkspaceSplit
          aside={
            <>
              {splitting ? (
                <Markers markers={markers} parts={parts} setParts={setParts} setMarkers={setMarkers} duration={duration} seek={seek} />
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <TimeField label="Start" value={range.start} max={Math.max(0, range.end - 0.05)} onChange={(start) => { setRange({ start, end: range.end }); seek(start); }} />
                    <TimeField label="End" value={range.end} max={duration} onChange={(end) => { setRange({ start: Math.min(range.start, Math.max(0, end - 0.05)), end }); seek(end); }} />
                  </div>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {mode === "keep" ? `Clip length ${formatClock(kept, 2)}` : `Removes ${formatClock(range.end - range.start, 2)}, leaves ${formatClock(kept, 2)}`}
                  </p>
                </div>
              )}
              {settings(context)}
              {file.size > LARGE_INPUT_BYTES && (
                <Notice tone="warning">This is a large file. The saved part has to fit in browser memory, so keep clips under about 1.5 GB.</Notice>
              )}
            </>
          }
        >
          {kind === "video" &&
            (url ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption -- the visitor's own file
              <video {...events} playsInline preload="auto" onClick={toggle} className="mx-auto max-h-[38vh] w-full cursor-pointer rounded-lg bg-black" aria-label="Video preview" />
            ) : (
              info && (
                <Notice
                  tone="warning"
                  action={
                    <Button type="button" variant="outline" onClick={buildPreview} disabled={job.running}>
                      Make a preview
                    </Button>
                  }
                >
                  This browser can&apos;t play this kind of video. You can still cut it by time, or make a small preview copy to see it here.
                </Notice>
              )
            ))}
          {kind === "audio" && <audio {...events} preload="auto" />}

          {study.running && !analysis && kind === "audio" && (
            <div className="py-3">
              <ProgressBar
                label={engine.phase === "downloading" ? "Downloading the media engine (first time only)" : "Drawing the waveform"}
                value={engine.phase === "downloading" ? engine.progress : study.progress}
              />
            </div>
          )}
          {study.error && <Notice tone={ready ? "warning" : "error"} className="mt-3">{study.error}</Notice>}
          {!ready && !study.running && info && !study.error && <Notice tone="error" className="mt-3">The length of this file could not be read, so it can&apos;t be trimmed. It may be damaged.</Notice>}

          {ready && (
            <>
              <div className="mt-4">
                <TrimTimeline
                  duration={duration}
                  mode={mode}
                  range={range}
                  onRange={setRange}
                  markers={markers}
                  onMarkers={setMarkers}
                  playhead={playhead}
                  onSeek={seek}
                  steps={steps}
                  keyframes={showKeyframes ? analysis?.keyframes : undefined}
                >
                  {(view) =>
                    kind === "audio"
                      ? analysis?.peaks && <Waveform peaks={analysis.peaks} start={view.start} end={view.end} />
                      : url && <Filmstrip url={url} start={view.start} end={view.end} />
                  }
                </TrimTimeline>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="icon-lg" onClick={toggle} disabled={!url} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (Space)" : "Play (Space)"}>
                  {playing ? <Pause /> : <Play />}
                </Button>
                <span className="min-w-32 text-sm tabular-nums" data-testid="clock">
                  {formatClock(playhead, 2)} <span className="text-muted-foreground">/ {formatClock(duration, 2)}</span>
                </span>
                {splitting ? (
                  <Button type="button" variant="outline" onClick={mark} title="Add cut (M)">
                    <Plus />
                    Cut at playhead
                  </Button>
                ) : (
                  <>
                    <Button type="button" variant="outline" onClick={startHere} title="Set start to playhead (I)">
                      <ArrowLeftToLine />
                      Set start
                    </Button>
                    <Button type="button" variant="outline" onClick={endHere} title="Set end to playhead (O)">
                      <ArrowRightToLine />
                      Set end
                    </Button>
                    <Button type="button" variant="outline" disabled={!url} onClick={() => play(mode === "keep" ? range.start : Math.max(0, range.start - 2))}>
                      <Play />
                      {mode === "keep" ? "Play selection" : "Play across the cut"}
                    </Button>
                    {mode === "keep" && (
                      <Button type="button" variant="ghost" size="icon" aria-label="Repeat the selection" title="Repeat the selection" aria-pressed={loop} className="aria-pressed:bg-brand/10 aria-pressed:text-brand" onClick={() => setLoop(!loop)}>
                        <Repeat />
                      </Button>
                    )}
                  </>
                )}
              </div>
              <p className="mt-3 hidden text-sm text-muted-foreground lg:block">
                {splitting ? "Space plays, M adds a cut, arrow keys move the playhead." : "Space plays, I sets the start, O sets the end, arrow keys move the playhead."} Click a handle to nudge it with the arrow keys instead.
              </p>
            </>
          )}
        </WorkspaceSplit>
        <OutputPanel title="Saved clips" outputs={outputs} onRemove={remove} zipName="clips.zip" />
      </Workspace>
      <ToolGuide sections={guide} />
    </>
  );
}

export function PickFile({ accept, onFile }: { accept: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const [file] = e.target.files ?? [];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <Button type="button" variant="outline" onClick={() => input.current?.click()}>
        <FolderOpen />
        Open another
      </Button>
    </>
  );
}

function Markers({
  markers, parts, setParts, setMarkers, duration, seek,
}: {
  markers: number[];
  parts: string;
  setParts: (parts: string) => void;
  setMarkers: (markers: number[]) => void;
  duration: number;
  seek: (time: number) => void;
}) {
  const n = Math.floor(Number(parts));
  const valid = n >= 2 && n <= 100;
  return (
    <>
      <Field label="Equal parts" htmlFor="equal-parts" hint="Replaces the cuts below.">
        <div className="flex gap-2">
          <Input id="equal-parts" type="number" min={2} max={100} value={parts} aria-invalid={!valid} onChange={(e) => setParts(e.target.value)} />
          <Button type="button" variant="outline" disabled={!valid} onClick={() => setMarkers(cleanMarkers(equalMarkers(n, duration), duration))}>
            Divide
          </Button>
        </div>
      </Field>
      <div>
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Cuts</p>
          {markers.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setMarkers([])}>
              Clear
            </Button>
          )}
        </div>
        {markers.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Move the playhead and choose Cut at playhead, or press M.</p>
        ) : (
          <ol className="mt-1 max-h-56 space-y-1 overflow-y-auto">
            {markers.map((m, i) => (
              <li key={i} className="flex items-center gap-1 text-sm tabular-nums">
                <Button type="button" variant="ghost" size="sm" className="flex-1 justify-start" onClick={() => seek(m)}>
                  Cut {i + 1} at {formatClock(m, 2)}
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove cut ${i + 1}`} onClick={() => setMarkers(markers.filter((_, k) => k !== i))}>
                  <X />
                </Button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}

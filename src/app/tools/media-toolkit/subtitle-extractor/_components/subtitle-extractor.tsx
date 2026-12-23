"use client";

import { useState } from "react";
import { Captions } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { CopyButton } from "@/components/shared/copy-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { formatBytes, stripExtension } from "@/lib/download";
import { ACCEPT_VIDEO, MAX_INPUT_MB } from "@/lib/media-toolkit/formats";
import { extractSubtitles, readInfo, type MediaOutput } from "@/lib/media-toolkit/jobs";
import type { ProbeInfo } from "@/lib/media-toolkit/probe";
import { SUBTITLE_FORMATS, countCues, isPictureSubtitle, subtitleCodecLabel, trackLabel, type SubtitleFormat } from "@/lib/media-toolkit/subtitles";
import { formatClock } from "@/lib/media-toolkit/time";
import { JobProgress } from "../../_components/engine-status";
import { OutputPanel } from "../../_components/output-panel";
import { PickFile } from "../../_components/trim-tool";
import { useJob, useOutputs } from "../../_components/use-media";
import { GUIDE } from "./content";

const ACCEPT = `${ACCEPT_VIDEO},.mks`;

export function SubtitleExtractor() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<ProbeInfo | null>(null);
  const [chosen, setChosen] = useState<number[]>([]);
  const [format, setFormat] = useState<SubtitleFormat>("srt");
  const [preview, setPreview] = useState<{ name: string; text: string } | null>(null);
  const [task, setTask] = useState("Reading the file");
  const job = useJob();
  const { outputs, replace, remove } = useOutputs();

  const tracks = info?.streams.filter((s) => s.type === "subtitle") ?? [];
  const textTracks = tracks.filter((t) => !isPictureSubtitle(t.codec));

  const load = async ([next]: File[]) => {
    setFile(next);
    setInfo(null);
    setChosen([]);
    setPreview(null);
    replace([]);
    setTask("Reading the file");
    const read = await job.run((o) => readInfo(next, o));
    if (!read) return;
    setInfo(read.info);
    setChosen(read.info.streams.filter((s) => s.type === "subtitle" && !isPictureSubtitle(s.codec)).map((s) => s.index));
  };

  const extract = async () => {
    if (!file || !info) return;
    setTask("Extracting subtitles");
    const base = stripExtension(file.name);
    const used = new Set<string>();
    const requests = tracks
      .map((track, i) => ({ track, i }))
      .filter(({ track }) => chosen.includes(track.index))
      .map(({ track, i }) => {
        // Players match "movie.en.srt" to "movie.mkv", so the name keeps that form.
        let name = `${base}.${track.language ?? `track${i + 1}`}`;
        if (used.has(name)) name += `.${i + 1}`;
        used.add(name);
        return { index: track.index, name };
      });
    const made = await job.run((o) => extractSubtitles(file, requests, format, info.duration, o));
    if (!made) return;
    replace(
      made.map(({ name, blob, srt }): MediaOutput => {
        const lines = countCues(srt);
        return { name, blob, detail: `${lines} ${lines === 1 ? "line" : "lines"}`, warning: lines === 0 ? "This track is empty." : undefined };
      }),
    );
    setPreview(made[0] ?? null);
  };

  if (!file) {
    return (
      <>
        <Workspace className="p-4 sm:p-5">
          <FileUpload accept={ACCEPT} maxSizeMB={MAX_INPUT_MB} onFiles={load} title="Drop a video here, or click to choose" hint="MKV, MP4, MOV, WebM and more, with subtitles inside" />
        </Workspace>
        <ToolGuide sections={GUIDE} />
      </>
    );
  }

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Button type="button" onClick={extract} disabled={job.running || chosen.length === 0}>
            <Captions />
            {chosen.length > 1 ? `Extract ${chosen.length} tracks` : "Extract track"}
          </Button>
          <p className="min-w-0 flex-1 basis-40 truncate px-1 text-sm text-muted-foreground" title={file.name}>
            {[file.name, formatBytes(file.size), info?.duration && formatClock(info.duration)].filter(Boolean).join(" · ")}
          </p>
          <PickFile accept={ACCEPT} onFile={(f) => load([f])} />
        </WorkspaceBar>
        <JobProgress job={job} label={task} onCancel={job.cancel} />
        <WorkspaceSplit
          aside={
            <Field label="Save as" hint={SUBTITLE_FORMATS.find((f) => f.value === format)?.hint}>
              <Segmented label="Save as" className="flex" value={format} onValueChange={setFormat} options={SUBTITLE_FORMATS} />
            </Field>
          }
        >
          {job.error && (
            <Notice tone="error" className="mb-4" action={!info && <Button type="button" variant="outline" size="sm" onClick={() => load([file])}>Try again</Button>}>
              {job.error}
            </Notice>
          )}
          {!info && !job.running && !job.error && (
            <Notice action={<Button type="button" variant="outline" size="sm" onClick={() => load([file])}>Read the file</Button>}>Reading was cancelled.</Notice>
          )}
          {info && tracks.length === 0 && (
            <Notice tone="warning">
              This file has no subtitle tracks. If you see words when it plays, they are part of the picture or come from a separate file, and can&apos;t be extracted here.
            </Notice>
          )}
          {tracks.length > 0 && (
            <fieldset>
              <legend className="text-sm font-medium">
                {tracks.length === 1 ? "One subtitle track found" : `${tracks.length} subtitle tracks found`}
              </legend>
              <ul className="mt-2 divide-y divide-border">
                {tracks.map((track, i) => {
                  const picture = isPictureSubtitle(track.codec);
                  return (
                    <li key={track.index}>
                      <label className="flex items-center gap-3 py-2.5 text-sm has-disabled:opacity-60">
                        <input
                          type="checkbox"
                          className="size-4"
                          disabled={picture}
                          checked={chosen.includes(track.index)}
                          onChange={(e) => setChosen((prev) => (e.target.checked ? [...prev, track.index] : prev.filter((x) => x !== track.index)))}
                        />
                        <span className="font-medium">{trackLabel(track, i)}</span>
                        <span className="ml-auto text-right text-muted-foreground">{subtitleCodecLabel(track.codec)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {textTracks.length < tracks.length && (
                <Notice tone="warning" className="mt-3">
                  Tracks marked as pictures store images of the words, not text, so they can&apos;t be saved as SRT. That needs a desktop OCR program such as Subtitle Edit.
                </Notice>
              )}
            </fieldset>
          )}
          {preview && (
            <section className="mt-5" aria-label="Subtitle preview">
              <div className="flex items-center gap-2">
                <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{preview.name}</h2>
                <CopyButton text={preview.text} size="sm" />
              </div>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-border bg-background p-3 font-sans text-sm whitespace-pre-wrap">
                {preview.text.slice(0, 6000)}
                {preview.text.length > 6000 && "\n…"}
              </pre>
            </section>
          )}
        </WorkspaceSplit>
        <OutputPanel title="Subtitle files" outputs={outputs} onRemove={remove} zipName={`${stripExtension(file.name)} subtitles.zip`} />
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

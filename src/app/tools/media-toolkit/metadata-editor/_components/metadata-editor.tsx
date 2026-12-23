"use client";

import { useId, useState } from "react";
import { Eraser, ImagePlus, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { formatBytes } from "@/lib/download";
import { ACCEPT_MEDIA, LARGE_INPUT_BYTES, MAX_INPUT_MB, channelName, extensionOf, languageName } from "@/lib/media-toolkit/formats";
import { readInfo, writeMetadata } from "@/lib/media-toolkit/jobs";
import { COMMON_TAGS, canHaveCover, editableTags, privateTags, splitTags, type CoverChange, type Tag } from "@/lib/media-toolkit/metadata";
import { videoStream, type ProbeInfo, type ProbeStream } from "@/lib/media-toolkit/probe";
import { formatClock } from "@/lib/media-toolkit/time";
import { cn } from "@/lib/utils";
import { JobProgress } from "../../_components/engine-status";
import { OutputPanel } from "../../_components/output-panel";
import { PickFile } from "../../_components/trim-tool";
import { makeId, useFileUrl, useJob, useOutputs } from "../../_components/use-media";
import { GUIDE } from "./content";

type CustomTag = Tag & { id: string };

export function MetadataEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<ProbeInfo | null>(null);
  const [common, setCommon] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<CustomTag[]>([]);
  const [coverChange, setCoverChange] = useState<CoverChange>("keep");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useFileUrl();
  const [task, setTask] = useState("Reading the file");
  const ids = useId();
  const job = useJob();
  const { outputs, add, remove, clear } = useOutputs();

  const extension = file ? extensionOf(file.name) : "";
  const tags: Tag[] = [...COMMON_TAGS.map(({ key }) => ({ key, value: common[key] ?? "" })), ...custom];
  const revealing = info ? privateTags(editableTags(info)) : [];
  const isVideo = info ? !!videoStream(info) : false;
  const showCover = canHaveCover(extension) && !isVideo;

  const fill = (found: ProbeInfo) => {
    const parts = splitTags(editableTags(found));
    setCommon(parts.common);
    setCustom(parts.custom.map((tag) => ({ ...tag, id: makeId() })));
  };

  const load = async ([next]: File[]) => {
    setFile(next);
    setInfo(null);
    setCommon({});
    setCustom([]);
    setCoverChange("keep");
    setCoverFile(null);
    setCoverUrl(null);
    clear();
    setTask("Reading the file");
    const read = await job.run((o) => readInfo(next, o));
    if (!read) return;
    setInfo(read.info);
    fill(read.info);
    setCoverUrl(read.cover);
  };

  const save = async () => {
    if (!file) return;
    setTask("Saving tags");
    const made = await job.run((o) => writeMetadata(file, coverFile, { tags, cover: coverChange, chapters: true }, "-tagged", o));
    if (made) add([{ ...made, detail: "Your tags" }]);
  };
  const strip = async () => {
    if (!file) return;
    setTask("Removing metadata");
    const made = await job.run((o) => writeMetadata(file, null, { tags: [], cover: "remove", chapters: false }, "-clean", o));
    if (made) add([{ ...made, detail: "All tags removed" }]);
  };

  if (!file) {
    return (
      <>
        <Workspace className="p-4 sm:p-5">
          <FileUpload accept={ACCEPT_MEDIA} maxSizeMB={MAX_INPUT_MB} onFiles={load} title="Drop an audio or video file here, or click to choose" hint="MP3, M4A, FLAC, OGG, WAV, MP4, MOV, MKV, WebM and more" />
        </Workspace>
        <ToolGuide sections={GUIDE} />
      </>
    );
  }

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Button type="button" onClick={save} disabled={!info || job.running}>
            <Save />
            Save tags
          </Button>
          <Button type="button" variant="outline" onClick={strip} disabled={!info || job.running}>
            <Eraser />
            Remove all metadata
          </Button>
          <p className="min-w-0 flex-1 basis-40 truncate px-1 text-sm text-muted-foreground" title={file.name}>
            {file.name}
          </p>
          <PickFile accept={ACCEPT_MEDIA} onFile={(f) => load([f])} />
        </WorkspaceBar>
        <JobProgress job={job} label={task} onCancel={job.cancel} />
        {job.error && (
          <Notice tone="error" className="m-4" action={!info && <Button type="button" variant="outline" size="sm" onClick={() => load([file])}>Try again</Button>}>
            {job.error}
          </Notice>
        )}
        {!info && !job.running && !job.error && (
          <Notice className="m-4" action={<Button type="button" variant="outline" size="sm" onClick={() => load([file])}>Read the file</Button>}>Reading was cancelled.</Notice>
        )}
        {info && (
          <WorkspaceSplit aside={<Facts file={file} info={info} />}>
            {revealing.length > 0 && (
              <Notice tone="warning" className="mb-4">
                This file stores details that can identify you or your device: {revealing.map((t) => t.key.replaceAll("_", " ").replace("com.apple.quicktime.", "")).join(", ")}. Remove all metadata before you share it if that matters.
              </Notice>
            )}
            <div className={cn("grid gap-6", showCover && "md:grid-cols-[auto_minmax(0,1fr)]")}>
              {showCover && (
                <Cover
                  url={coverChange === "remove" ? null : coverUrl}
                  onChoose={(image) => {
                    setCoverFile(image);
                    setCoverUrl(image);
                    setCoverChange("replace");
                  }}
                  onRemove={() => {
                    setCoverFile(null);
                    setCoverChange("remove");
                  }}
                />
              )}
              <div className="grid content-start gap-x-4 gap-y-3 sm:grid-cols-2">
                {COMMON_TAGS.map(({ key, label, placeholder }) => (
                  <Field key={key} label={label} htmlFor={`${ids}-${key}`}>
                    <Input id={`${ids}-${key}`} value={common[key] ?? ""} placeholder={placeholder} onChange={(e) => setCommon((prev) => ({ ...prev, [key]: e.target.value }))} />
                  </Field>
                ))}
              </div>
            </div>
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Other tags</h2>
                <Button type="button" variant="ghost" size="sm" onClick={() => setCustom((prev) => [...prev, { id: makeId(), key: "", value: "" }])}>
                  <Plus />
                  Add tag
                </Button>
              </div>
              {custom.length === 0 && <p className="mt-1 text-sm text-muted-foreground">None. You can add your own, but MP4, MOV, M4A and WAV files keep only some names.</p>}
              <ul className="mt-2 space-y-2">
                {custom.map((tag, i) => {
                  const change = (values: Partial<Tag>) => setCustom((prev) => prev.map((t) => (t.id === tag.id ? { ...t, ...values } : t)));
                  return (
                    <li key={tag.id} className="flex gap-2">
                      <Input aria-label={`Name of tag ${i + 1}`} placeholder="name" className="w-2/5" value={tag.key} onChange={(e) => change({ key: e.target.value.replace(/=/g, "") })} />
                      <Input aria-label={`Value of tag ${i + 1}`} placeholder="value" value={tag.value} onChange={(e) => change({ value: e.target.value })} />
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove tag ${tag.key || i + 1}`} onClick={() => setCustom((prev) => prev.filter((t) => t.id !== tag.id))}>
                        <X />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <Button type="button" variant="ghost" size="sm" className="mt-4" onClick={() => fill(info)}>
              Undo tag changes
            </Button>
          </WorkspaceSplit>
        )}
        <OutputPanel title="Saved files" outputs={outputs} onRemove={remove} zipName="tagged-files.zip" />
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function Cover({ url, onChoose, onRemove }: { url: string | null; onChoose: (image: File) => void; onRemove: () => void }) {
  return (
    <div className="w-40">
      <p className="text-sm font-medium">Cover art</p>
      <div className="mt-1.5">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL
          <img src={url} alt="Cover art" className="aspect-square w-40 rounded-lg border border-border bg-muted object-contain" />
        ) : (
          <FileUpload accept="image/jpeg,image/png" maxSizeMB={20} onFiles={([image]) => onChoose(image)} className="aspect-square w-40 p-3">
            <ImagePlus className="size-6 text-muted-foreground" aria-hidden="true" />
            <span className="mt-2 text-sm">Add a JPG or PNG</span>
          </FileUpload>
        )}
      </div>
      {url && (
        <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={onRemove}>
          <Trash2 />
          Remove cover
        </Button>
      )}
    </div>
  );
}

function streamFacts(stream: ProbeStream): string {
  return [
    stream.codec.toUpperCase(),
    stream.width && stream.height && !stream.isCover && `${stream.width} × ${stream.height}`,
    stream.type === "video" && !stream.isCover && stream.fps && `${Number(stream.fps.toFixed(2))} fps`,
    stream.sampleRate && `${stream.sampleRate / 1000} kHz`,
    channelName(stream.channels),
    stream.bitRate && `${Math.round(stream.bitRate / 1000)} kbps`,
    languageName(stream.language),
  ]
    .filter(Boolean)
    .join(", ");
}

const TYPE_LABEL = { video: "Video", audio: "Audio", subtitle: "Subtitles", other: "Data" };

function Facts({ file, info }: { file: File; info: ProbeInfo }) {
  const rows: [string, string][] = [
    ["Size", formatBytes(file.size)],
    ...(info.duration ? [["Length", formatClock(info.duration)] as [string, string]] : []),
    ...(info.bitRate ? [["Overall bitrate", `${Math.round(info.bitRate / 1000)} kbps`] as [string, string]] : []),
    ...info.streams.map((s): [string, string] => [s.isCover ? "Cover art" : TYPE_LABEL[s.type], streamFacts(s)]),
    ...(info.chapters.length ? [["Chapters", String(info.chapters.length)] as [string, string]] : []),
  ];
  return (
    <>
      <div>
        <h2 className="text-base font-semibold">About this file</h2>
        <dl className="mt-2 space-y-2 text-sm">
          {rows.map(([label, value], i) => (
            <div key={i} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="text-sm text-muted-foreground">Sound and picture are copied as they are. Only the tags change, and your original file stays untouched.</p>
      {file.size > LARGE_INPUT_BYTES && <Notice tone="warning">This is a large file. The new copy has to fit in browser memory, so saving may fail.</Notice>}
    </>
  );
}

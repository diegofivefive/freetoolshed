"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Combine, GripVertical, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { formatBytes, stripExtension } from "@/lib/download";
import { ACCEPT_AUDIO, AUDIO_FORMATS, BITRATES, LARGE_INPUT_BYTES, MAX_INPUT_MB, estimateAudioBytes } from "@/lib/media-toolkit/formats";
import { mergeAudio } from "@/lib/media-toolkit/jobs";
import { MERGE_FORMAT_ITEMS, supportsChapters, type MergeFormat, type MergeOptions } from "@/lib/media-toolkit/merge";
import { formatClock } from "@/lib/media-toolkit/time";
import { cn } from "@/lib/utils";
import { Choice, Toggle } from "../../_components/controls";
import { JobProgress } from "../../_components/engine-status";
import { readMediaInfo } from "../../_components/media-info";
import { OutputPanel } from "../../_components/output-panel";
import { makeId, useJob, useOutputs } from "../../_components/use-media";
import { GUIDE } from "./content";

interface Item {
  id: string;
  file: File;
  title: string;
  duration?: number;
}

type SortKey = "name" | "date" | "duration" | "size";
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const SORTS: Record<SortKey, (a: Item, b: Item) => number> = {
  name: (a, b) => collator.compare(a.file.name, b.file.name),
  date: (a, b) => a.file.lastModified - b.file.lastModified,
  duration: (a, b) => (a.duration ?? 0) - (b.duration ?? 0),
  size: (a, b) => a.file.size - b.file.size,
};
const SORT_ITEMS: { value: SortKey; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "date", label: "Date modified" },
  { value: "duration", label: "Length" },
  { value: "size", label: "File size" },
];

const FORMAT_HINT: Partial<Record<MergeFormat, string>> = {
  m4b: "Same as M4A, but book apps list it as an audiobook.",
  copy: "Takes seconds and keeps the quality. All files must have the same format, sample rate and channels.",
};

export function AudioMerger() {
  const [items, setItems] = useState<Item[]>([]);
  const [options, setOptions] = useState<MergeOptions>({ format: "mp3", kbps: "192", gap: 0, normalize: false, chapters: true, title: "" });
  const [dragged, setDragged] = useState<string | null>(null);
  const job = useJob();
  const { outputs, add: addOutput, remove: removeOutput } = useOutputs();
  const present = useRef(items);
  useEffect(() => {
    present.current = items;
  });

  const { format, kbps, gap, normalize, chapters, title } = options;
  const set = (change: Partial<MergeOptions>) => setOptions((prev) => ({ ...prev, ...change }));
  const copy = format === "copy";
  const codec = format === "m4b" ? "m4a" : format === "copy" ? null : format;
  const total = items.reduce((sum, i) => sum + (i.duration ?? 0), 0) + (copy ? 0 : gap * Math.max(0, items.length - 1));
  const bytes = items.reduce((sum, i) => sum + i.file.size, 0);
  const estimate = codec ? estimateAudioBytes(codec, kbps, total) : bytes;

  const addFiles = (files: File[]) => {
    const added = files.map((file): Item => ({ id: makeId(), file, title: stripExtension(file.name) })).sort(SORTS.name);
    setItems((prev) => [...prev, ...added]);
    void (async () => {
      for (const { id, file } of added) {
        const { duration } = await readMediaInfo(file);
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, duration } : i)));
      }
    })();
  };
  const move = (from: number, to: number) =>
    setItems((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  const merge = async () => {
    const made = await job.run((o) => mergeAudio(present.current, { ...options, title: title.trim() }, o));
    if (made) addOutput([{ ...made, detail: [formatClock(made.duration), made.detail].filter(Boolean).join(" · ") }]);
  };

  return (
    <>
      <Workspace>
        {items.length > 0 && (
          <WorkspaceBar>
            <Button type="button" onClick={merge} disabled={items.length < 2 || job.running}>
              <Combine />
              {items.length < 2 ? "Add a second file" : `Merge ${items.length} files`}
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums">
              {formatClock(total)} in total{estimate ? `, about ${formatBytes(estimate)}` : ""}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-1">
              <span className="text-sm text-muted-foreground">Sort by</span>
              {SORT_ITEMS.map((s) => (
                <Button key={s.value} type="button" variant="ghost" size="sm" onClick={() => setItems((prev) => {
                  const sorted = [...prev].sort(SORTS[s.value]);
                  // Sorting twice reverses the order.
                  return sorted.every((item, i) => item === prev[i]) ? sorted.reverse() : sorted;
                })}>
                  {s.label}
                </Button>
              ))}
              <ConfirmButton variant="ghost" size="sm" title="Remove all files?" description="Your order and chapter names will be lost. Merged files stay below." confirmLabel="Remove all" onConfirm={() => setItems([])}>
                Clear all
              </ConfirmButton>
            </div>
          </WorkspaceBar>
        )}
        <JobProgress job={job} label={copy ? "Joining files" : "Merging files"} onCancel={job.cancel} />
        {job.error && <Notice tone="error" className="m-4">{job.error}</Notice>}
        <WorkspaceSplit
          aside={
            <>
              <Choice
                label="Save as"
                value={format}
                onChange={(value) => set({ format: value })}
                items={MERGE_FORMAT_ITEMS}
                hint={FORMAT_HINT[format] ?? (codec ? `${AUDIO_FORMATS[codec].hint}.` : undefined)}
              />
              {codec && !AUDIO_FORMATS[codec].lossless && <Choice label="Bitrate" value={kbps} onChange={(value) => set({ kbps: value })} items={BITRATES} />}
              <Field label="Title and file name" htmlFor="merge-title">
                <Input id="merge-title" value={title} placeholder="merged-audio" onChange={(e) => set({ title: e.target.value })} />
              </Field>
              {supportsChapters(format) && (
                <Toggle label="Add chapters" hint="Each file becomes a chapter. Click a name in the list to change it." checked={chapters} onChange={(value) => set({ chapters: value })} />
              )}
              {!copy && (
                <>
                  <Field label="Silence between files" value={gap ? `${gap} s` : "None"}>
                    <Slider aria-label="Silence between files, seconds" min={0} max={10} step={0.5} value={gap} onValueChange={(value) => set({ gap: value })} />
                  </Field>
                  <Toggle label="Even out loudness" hint="Brings every file to the same level." checked={normalize} onChange={(value) => set({ normalize: value })} />
                </>
              )}
              {bytes > LARGE_INPUT_BYTES && copy && (
                <Notice tone="warning">The merged file has to fit in browser memory. Above about 1.5 GB it may fail, so consider two parts.</Notice>
              )}
            </>
          }
        >
          {items.length === 0 ? (
            <FileUpload accept={ACCEPT_AUDIO} multiple maxSizeMB={MAX_INPUT_MB} onFiles={addFiles} title="Drop audio files here, or click to choose" hint="MP3, M4A, WAV, FLAC, OGG and more. Formats can be mixed." />
          ) : (
            <>
              <ol className="space-y-1.5" aria-label="Files in order">
                {items.map((item, i) => (
                  <li
                    key={item.id}
                    onDragOver={(e) => {
                      if (!dragged) return;
                      e.preventDefault();
                      const from = items.findIndex((x) => x.id === dragged);
                      if (from !== i) move(from, i);
                    }}
                    onDrop={(e) => dragged && e.preventDefault()}
                    className={cn("flex items-center gap-1.5 rounded-lg border border-border bg-background py-1 pr-1 pl-1.5", dragged === item.id && "border-brand bg-brand/8")}
                  >
                    <span
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", item.file.name);
                        setDragged(item.id);
                      }}
                      onDragEnd={() => setDragged(null)}
                      className="hidden cursor-grab text-muted-foreground sm:block"
                      title="Drag to reorder"
                    >
                      <GripVertical className="size-4" aria-hidden="true" />
                    </span>
                    <span className="w-6 text-right text-sm text-muted-foreground tabular-nums">{i + 1}</span>
                    <Input
                      aria-label={`Chapter name for ${item.file.name}`}
                      title={item.file.name}
                      value={item.title}
                      onChange={(e) => {
                        const value = e.target.value;
                        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, title: value } : x)));
                      }}
                      className="min-w-0 flex-1 border-transparent bg-transparent hover:border-input dark:bg-transparent"
                    />
                    <span className="hidden text-sm text-muted-foreground tabular-nums sm:inline">
                      {item.duration ? formatClock(item.duration) : formatBytes(item.file.size)}
                    </span>
                    <div className="flex">
                      <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`Move ${item.title} up`} onClick={() => move(i, i - 1)}>
                        <ArrowUp />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" disabled={i === items.length - 1} aria-label={`Move ${item.title} down`} onClick={() => move(i, i + 1)}>
                        <ArrowDown />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${item.title}`} onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}>
                        <X />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
              <FileUpload accept={ACCEPT_AUDIO} multiple maxSizeMB={MAX_INPUT_MB} onFiles={addFiles} compact title="Add more files" hint="They go to the end of the list" className="mt-4" />
            </>
          )}
        </WorkspaceSplit>
        <OutputPanel title="Merged files" outputs={outputs} onRemove={removeOutput} zipName="merged-audio.zip" />
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

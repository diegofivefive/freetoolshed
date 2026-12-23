"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ArrowRight, Download, Eye, EyeOff, FileAudio, FileImage, FileVideo, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { downloadBlob, formatBytes } from "@/lib/download";
import { MAX_INPUT_MB } from "@/lib/media-toolkit/formats";
import { formatClock } from "@/lib/media-toolkit/time";
import { JobProgress } from "./engine-status";
import { MediaPreview, ZipButton, canPreview } from "./output-panel";
import { isDue, useBatch, type ProcessFile, type QueueItem } from "./use-media";

interface BatchToolProps {
  accept: string;
  title: string;
  hint: string;
  kind: "audio" | "video" | "image";
  /** Button wording: "Convert" and "Converting". */
  verb: string;
  verbing: string;
  settings: ReactNode;
  /** Changes whenever the settings do, so finished files can be told apart. */
  settingsKey: string;
  process: ProcessFile;
  zipName: string;
  /** Expected result for a file that hasn't been done yet. */
  estimate?: (item: QueueItem) => string | null;
  /** A reason a file will probably fail, shown before it is tried. */
  caution?: (item: QueueItem) => string | null;
  /** Stops the main button, with the reason. */
  blocked?: string | null;
  guide: ToolGuideSection[];
  /** Show original and result side by side. */
  compare?: boolean;
  paste?: boolean;
}

const ICONS = { audio: FileAudio, video: FileVideo, image: FileImage };
const plural = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

/** The workspace every convert-many-files tool shares. */
export function BatchTool(props: BatchToolProps) {
  const { accept, title, hint, verb, verbing, settings, settingsKey, zipName, blocked, guide, paste } = props;
  const { items, job, add, remove, clear, run, cancel } = useBatch(settingsKey, props.process);

  const due = items.filter((i) => isDue(i, settingsKey));
  const done = items.filter((i) => i.result);
  const failed = items.filter((i) => i.status === "failed");
  const working = items.findIndex((i) => i.status === "working");
  const allAgain = due.length > 0 && due.every((i) => i.status === "done");
  const upload = { accept, multiple: true, maxSizeMB: MAX_INPUT_MB, onFiles: add, paste };

  return (
    <>
      <Workspace>
        {items.length > 0 && (
          <WorkspaceBar>
            <Button type="button" onClick={() => run()} disabled={job.running || due.length === 0 || !!blocked}>
              <Play />
              {job.running
                ? `${verbing} ${working + 1} of ${items.length}`
                : due.length === 0
                  ? failed.length > 0 ? "Finished" : "All done"
                  : `${verb} ${plural(due.length)}${allAgain ? " again" : ""}`}
            </Button>
            {failed.length > 0 && !job.running && (
              <Button type="button" variant="outline" onClick={() => run(failed.map((i) => i.id))} disabled={!!blocked}>
                <RotateCcw />
                Retry {failed.length} failed
              </Button>
            )}
            {done.length > 1 && <ZipButton files={done.flatMap((i) => (i.result ? [i.result] : []))} zipName={zipName} />}
            <ConfirmButton
              variant="ghost"
              className="ml-auto"
              title="Remove all files?"
              description="Results you haven't downloaded will be lost. The files on your device are not touched."
              confirmLabel="Remove all"
              when={done.length > 0 || job.running}
              onConfirm={clear}
            >
              Clear all
            </ConfirmButton>
          </WorkspaceBar>
        )}
        <JobProgress job={job} label={items[working] ? `${verbing} ${items[working].file.name}` : verbing} onCancel={cancel} />
        <WorkspaceSplit aside={settings}>
          {blocked && items.length > 0 && <Notice tone="warning" className="mb-4">{blocked}</Notice>}
          {items.length === 0 ? (
            <FileUpload {...upload} title={title} hint={hint} />
          ) : (
            <>
              <ul className="divide-y divide-border" aria-label="Files">
                {items.map((item) => (
                  <Row key={item.id} item={item} tool={props} alone={items.length === 1} running={job.running} onRemove={remove} onRetry={(id) => run([id])} />
                ))}
              </ul>
              <FileUpload {...upload} compact title="Add more files" hint={hint} className="mt-4" />
            </>
          )}
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={guide} />
    </>
  );
}

function sizeChange(before: number, after: number): { text: string; smaller: boolean } {
  const percent = Math.round((1 - after / before) * 100);
  if (percent === 0) return { text: "same size", smaller: false };
  if (percent === 100) return { text: "over 99% smaller", smaller: true };
  return percent > 0 ? { text: `${percent}% smaller`, smaller: true } : { text: `${-percent}% larger`, smaller: false };
}

function Row({
  item,
  tool,
  alone,
  running,
  onRemove,
  onRetry,
}: {
  item: QueueItem;
  tool: BatchToolProps;
  /** With one file the bar at the top says it all. */
  alone: boolean;
  running: boolean;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { file, info, result, status } = item;
  const Icon = ICONS[tool.kind];
  const stale = result && item.resultKey !== tool.settingsKey && status !== "working";
  const facts = [
    !result && formatBytes(file.size),
    info?.duration && formatClock(info.duration),
    info?.width && info.height && `${info.width} × ${info.height}`,
    status !== "working" && (!result || stale) && tool.estimate?.(item),
  ].filter(Boolean);
  const change = result && sizeChange(file.size, result.blob.size);
  const caution = !result && status !== "failed" ? tool.caution?.(item) : null;

  return (
    <li className="py-3 first:pt-0" data-status={status}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-sm font-medium" title={file.name}>
            {result ? result.name : file.name}
          </p>
          {facts.length > 0 && <p className="text-sm text-muted-foreground tabular-nums">{facts.join(" · ")}</p>}
          {result && change && (
            <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground tabular-nums">
              {formatBytes(file.size)}
              <ArrowRight className="size-3.5" aria-label="to" />
              <span className="font-medium text-foreground">{formatBytes(result.blob.size)}</span>
              <span className={change.smaller ? "text-emerald-700 dark:text-emerald-400" : undefined}>{change.text}</span>
              {result.detail && <span>· {result.detail}</span>}
              {stale && <span>· made with earlier settings</span>}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          {result && (
            <>
              {canPreview(result.blob.type) && (
                <Button type="button" variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
                  {open ? <EyeOff /> : <Eye />}
                  {open ? "Hide" : tool.compare ? "Compare" : "Preview"}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => downloadBlob(result.blob, result.name)}>
                <Download />
                Download
              </Button>
            </>
          )}
          {status === "failed" && !running && (
            <Button type="button" variant="outline" onClick={() => onRetry(item.id)}>
              <RotateCcw />
              Retry
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${file.name}`} onClick={() => onRemove(item.id)}>
            <X />
          </Button>
        </div>
      </div>
      {status === "working" && !alone && (
        <div className="mt-2">
          <ProgressBar value={item.progress} label={tool.verbing} />
        </div>
      )}
      {status === "failed" && item.error && <Notice tone="error" className="mt-2">{item.error}</Notice>}
      {caution && <Notice tone="warning" className="mt-2">{caution}</Notice>}
      {result?.warning && <Notice tone="warning" className="mt-2">{result.warning}</Notice>}
      {open && result && (
        <div className={tool.compare ? "mt-3 grid gap-4 md:grid-cols-2" : "mt-3"}>
          {tool.compare && (
            <figure>
              <Original file={file} playable={info?.playable ?? false} />
              <figcaption className="mt-1 text-sm text-muted-foreground">Original, {formatBytes(file.size)}</figcaption>
            </figure>
          )}
          <figure>
            <MediaPreview url={result.url} type={result.blob.type} name={result.name} />
            {tool.compare && <figcaption className="mt-1 text-sm text-muted-foreground">Result, {formatBytes(result.blob.size)}</figcaption>}
          </figure>
        </div>
      )}
    </li>
  );
}

/** Plays the source file. The object URL lives as long as the element does. */
function Original({ file, playable }: { file: File; playable: boolean }) {
  const attach = useCallback(
    (element: HTMLVideoElement | HTMLImageElement | null) => {
      if (!element) return;
      const url = URL.createObjectURL(file);
      element.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );
  if (!playable) {
    return <p className="rounded-lg bg-muted p-6 text-center text-sm text-muted-foreground">This browser can&apos;t show the original.</p>;
  }
  return file.type.startsWith("image/") ? (
    // eslint-disable-next-line @next/next/no-img-element -- a local object URL
    <img ref={attach} alt={`Original ${file.name}`} className="max-h-96 max-w-full rounded-lg border border-border bg-muted object-contain" />
  ) : (
    <video ref={attach} controls playsInline muted className="max-h-96 w-full rounded-lg bg-black" aria-label={`Play original ${file.name}`} />
  );
}

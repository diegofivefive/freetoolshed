"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, ProgressBar, Stat, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { downloadBlob, downloadZip, formatBytes, stripExtension } from "@/lib/download";
import type { CompressMode } from "@/lib/pdf/compress-run";
import { errorMessage } from "@/lib/pdf/errors";
import { plural } from "@/lib/pdf/names";
import { cn } from "@/lib/utils";
import { MAX_PDF_MB, PDF_ACCEPT } from "../../_pdf/parts";
import { GUIDE } from "./content";

type Level = "lossless" | "balanced" | "small" | "flatten";

type Outcome =
  | { kind: "working"; value?: number; label: string }
  | { kind: "done"; blob: Blob; imagesChanged: number }
  | { kind: "no-gain" }
  | { kind: "error"; message: string };

interface Entry {
  id: string;
  file: File;
  outcome: Outcome | null;
}

const LEVELS: { value: Level; title: string; body: string }[] = [
  { value: "lossless", title: "Lossless", body: "Repacks the file. Nothing you can see changes." },
  { value: "balanced", title: "Balanced", body: "Shrinks images, keeps text sharp and selectable." },
  { value: "small", title: "Small", body: "Shrinks images harder. Text stays selectable." },
  { value: "flatten", title: "Flatten to images", body: "Pages become pictures. Text can't be selected or searched." },
];

const PRESETS: Record<Level, { dpi: number; quality: number }> = {
  lossless: { dpi: 150, quality: 75 },
  balanced: { dpi: 150, quality: 75 },
  small: { dpi: 100, quality: 55 },
  flatten: { dpi: 130, quality: 65 },
};

function savings(before: number, after: number): string {
  const percent = (1 - after / before) * 100;
  return percent < 1 ? "less than 1%" : `${Math.floor(percent)}%`;
}

export function CompressPdf() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [level, setLevel] = useState<Level>("balanced");
  const [settings, setSettings] = useState(PRESETS.balanced);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );

  const patch = (id: string, outcome: Outcome | null) =>
    setEntries((current) => current.map((entry) => (entry.id === id ? { ...entry, outcome } : entry)));
  /** Results belong to the settings they were made with. */
  const clearResults = () => setEntries((current) => current.map((entry) => ({ ...entry, outcome: null })));

  const add = (files: File[]) =>
    setEntries((current) => [...current, ...files.map((file) => ({ id: crypto.randomUUID(), file, outcome: null }))]);

  const compress = async () => {
    const id = ++run.current;
    setBusy(true);
    clearResults();
    const mode: CompressMode =
      level === "lossless"
        ? { kind: "lossless" }
        : { kind: level === "flatten" ? "flatten" : "images", dpi: settings.dpi, quality: settings.quality / 100 };
    for (const entry of entries) {
      patch(entry.id, { kind: "working", label: "Reading" });
      await new Promise((resolve) => setTimeout(resolve, 30));
      let outcome: Outcome;
      try {
        const { compressPdf } = await import("@/lib/pdf/compress-run");
        const { bytes, imagesChanged } = await compressPdf(entry.file, mode, (done, total, label) => {
          if (id === run.current) patch(entry.id, { kind: "working", value: done / total, label });
        });
        outcome = bytes
          ? {
              kind: "done",
              blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }),
              imagesChanged,
            }
          : { kind: "no-gain" };
      } catch (error) {
        outcome = {
          kind: "error",
          message: errorMessage(error, "This file couldn't be compressed. Try the Lossless level."),
        };
      }
      if (id !== run.current) return;
      patch(entry.id, outcome);
    }
    setBusy(false);
  };

  const done = entries.flatMap((entry) =>
    entry.outcome?.kind === "done"
      ? [{ name: `${stripExtension(entry.file.name)}-compressed.pdf`, blob: entry.outcome.blob, before: entry.file.size }]
      : [],
  );
  const before = done.reduce((sum, file) => sum + file.before, 0);
  const after = done.reduce((sum, file) => sum + file.blob.size, 0);
  const finished = !busy && entries.some((entry) => entry.outcome);

  if (entries.length === 0) {
    return (
      <>
        <Workspace className="p-4 sm:p-5">
          <FileUpload
            accept={PDF_ACCEPT}
            multiple
            maxSizeMB={MAX_PDF_MB}
            onFiles={add}
            title="Drop PDFs here, or click to choose"
            hint={`One or more files, up to ${MAX_PDF_MB} MB each. They stay on this device.`}
          />
        </Workspace>
        <ToolGuide sections={GUIDE} />
      </>
    );
  }

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <p className="text-sm font-medium">{plural(entries.length, "file")}</p>
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            disabled={busy}
            title="Remove all files?"
            description="Compressed files you haven't downloaded will be lost. Your originals aren't changed."
            confirmLabel="Remove all"
            when={done.length > 0}
            onConfirm={() => setEntries([])}
          >
            Remove all
          </ConfirmButton>
          <Button type="button" variant={finished && done.length > 0 ? "outline" : "default"} disabled={busy} onClick={compress}>
            {busy ? "Compressing" : finished ? "Compress again" : "Compress"}
          </Button>
          {finished && done.length > 0 && (
            <Button
              type="button"
              onClick={() =>
                done.length === 1 ? downloadBlob(done[0].blob, done[0].name) : void downloadZip(done, "compressed-pdfs.zip")
              }
            >
              <Download /> {done.length === 1 ? "Download" : `Download ${done.length} as ZIP`}
            </Button>
          )}
        </WorkspaceBar>
        <WorkspaceSplit
          aside={
            <>
              <fieldset disabled={busy} className="space-y-2">
                <legend className="mb-1.5 text-sm font-medium">Level</legend>
                {LEVELS.map(({ value, title, body }) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-2.5 transition-colors hover:border-input has-checked:border-brand has-checked:bg-brand/8 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <input
                      type="radio"
                      name="compress-level"
                      value={value}
                      checked={level === value}
                      onChange={() => {
                        setLevel(value);
                        setSettings(PRESETS[value]);
                        clearResults();
                      }}
                      className="mt-0.75 accent-brand outline-none"
                    />
                    <span className="text-sm">
                      <span className="font-medium">{title}</span>
                      <span className="block text-xs leading-relaxed text-muted-foreground">{body}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {level !== "lossless" && (
                <>
                  <Field label={level === "flatten" ? "Page resolution" : "Image resolution"} value={`${settings.dpi} dpi`}>
                    <Slider
                      aria-label="Resolution in dpi"
                      min={50}
                      max={300}
                      step={10}
                      disabled={busy}
                      value={settings.dpi}
                      onValueChange={(dpi) => {
                        setSettings((s) => ({ ...s, dpi }));
                        clearResults();
                      }}
                    />
                  </Field>
                  <Field label="Image quality" value={`${settings.quality}%`}>
                    <Slider
                      aria-label="Image quality"
                      min={20}
                      max={95}
                      step={5}
                      disabled={busy}
                      value={settings.quality}
                      onValueChange={(quality) => {
                        setSettings((s) => ({ ...s, quality }));
                        clearResults();
                      }}
                    />
                  </Field>
                </>
              )}
              {level === "flatten" && (
                <Notice tone="warning">
                  Every page is replaced by a picture. You won&apos;t be able to select, search or copy its text, and links
                  and form fields stop working. Keep your original.
                </Notice>
              )}
            </>
          }
        >
          {finished && done.length > 0 && (
            <div className="mb-4 grid grid-cols-3 gap-4 rounded-xl bg-muted/60 p-4">
              <Stat label="Before" value={formatBytes(before)} />
              <Stat label="After" value={formatBytes(after)} />
              <Stat label="Saved" value={savings(before, after)} emphasis />
            </div>
          )}
          <ul className="space-y-2">
            {entries.map((entry) => {
              const { outcome, file } = entry;
              return (
                <li key={entry.id} className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center gap-3">
                    <FileText className="size-5 shrink-0 text-cat-pdf" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {formatBytes(file.size)}
                        {outcome?.kind === "done" && (
                          <>
                            {" "}
                            to <span className="font-medium text-foreground">{formatBytes(outcome.blob.size)}</span>, saved{" "}
                            {savings(file.size, outcome.blob.size)}
                          </>
                        )}
                      </p>
                    </div>
                    {outcome?.kind === "done" && done.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Download compressed ${file.name}`}
                        onClick={() => downloadBlob(outcome.blob, `${stripExtension(file.name)}-compressed.pdf`)}
                      >
                        <Download />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={busy}
                      aria-label={`Remove ${file.name}`}
                      onClick={() => setEntries((current) => current.filter((it) => it.id !== entry.id))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <div aria-live="polite" className={cn("mt-2.5 empty:hidden", outcome?.kind === "done" && "hidden")}>
                    {outcome?.kind === "working" && <ProgressBar value={outcome.value} label={outcome.label} />}
                    {outcome?.kind === "no-gain" && (
                      <Notice>
                        {level === "flatten"
                          ? "Flattening made this file bigger, so there's nothing to download. Try Balanced instead."
                          : "This level couldn't make the file any smaller, so your original is the best version."}
                        {level === "lossless" && " If it has photos or scans, try Balanced."}
                      </Notice>
                    )}
                    {outcome?.kind === "error" && <Notice tone="error">{outcome.message}</Notice>}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-3">
            {!busy && (
              <FileUpload
                compact
                multiple
                accept={PDF_ACCEPT}
                maxSizeMB={MAX_PDF_MB}
                onFiles={add}
                title="Add more PDFs"
                hint="Drop them here or click"
              />
            )}
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

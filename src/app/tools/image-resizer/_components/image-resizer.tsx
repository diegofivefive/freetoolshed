"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { downloadBlob, downloadZip, formatBytes } from "@/lib/download";
import { decodeImage, encodeCanvas, ImageError, needsBackground, renderPlan } from "@/lib/image-resizer/image";
import {
  encodeToTarget,
  outputName,
  outputType,
  planResize,
  type FitMode,
  type OutputFormat,
  type Plan,
  type SizeMode,
  type SizeSettings,
} from "@/lib/image-resizer/plan";

const GUIDE: ToolGuideSection[] = [
  { title: "Choose a size", content: "Pixels sets the width, the height or both. Leave one empty to keep the shape. Percent scales every image by the same amount, and Original only changes the format or file size." },
  { title: "When both sides are set", content: "Fit inside keeps the whole image. Fill and crop trims the edges to fill the size. Pad adds a border. Stretch changes the shape." },
  { title: "Target file size", content: "Turn on Limit file size to stay under a number of KB, for example for an upload form. Quality is lowered first, and the image is made smaller only if that isn't enough." },
  { title: "Many images", content: "Add as many as you like. Every image gets the same settings, and Download all saves them in one ZIP file." },
];

const FIT_ITEMS: { value: FitMode; label: string }[] = [
  { value: "inside", label: "Fit inside" },
  { value: "fill", label: "Fill and crop" },
  { value: "pad", label: "Pad with a color" },
  { value: "stretch", label: "Stretch" },
];
const FORMAT_ITEMS: { value: OutputFormat; label: string }[] = [
  { value: "same", label: "Same as original" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WebP" },
  { value: "image/png", label: "PNG" },
];

interface Settings {
  mode: SizeMode;
  width: string;
  height: string;
  percent: string;
  fit: FitMode;
  noEnlarge: boolean;
  format: OutputFormat;
  quality: number;
  limit: boolean;
  targetKb: string;
  background: string;
}

const DEFAULTS: Settings = {
  mode: "pixels",
  width: "1200",
  height: "",
  percent: "50",
  fit: "inside",
  noEnlarge: true,
  format: "same",
  quality: 85,
  limit: false,
  targetKb: "200",
  background: "#ffffff",
};

interface Result {
  blob: Blob;
  url: string;
  name: string;
  width: number;
  height: number;
  /** Something the visitor should know, e.g. a target that couldn't be met. */
  note: string;
  /** The settings it was made with, to tell when it is out of date. */
  key: string;
}

interface Item {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
  error: string;
  result: Result | null;
}

const isWhole = (text: string, max: number) => /^\d+$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= max;

function checkSettings(settings: Settings): string {
  const { mode, width, height, percent, limit, targetKb } = settings;
  if (mode === "pixels") {
    if (!width.trim() && !height.trim()) return "Enter a width, a height, or both.";
    if ([width, height].some((text) => text.trim() && !isWhole(text, 16000))) return "Width and height have to be whole numbers from 1 to 16,000.";
  }
  if (mode === "percent" && !(Number(percent) >= 1 && Number(percent) <= 1000)) return "Enter a percentage from 1 to 1,000.";
  if (limit && !(Number(targetKb) >= 1)) return "Enter a file size of 1 KB or more.";
  return "";
}

const sizeSettings = ({ mode, width, height, percent, fit, noEnlarge }: Settings): SizeSettings => ({
  mode,
  width: width.trim() ? Number(width) : NaN,
  height: height.trim() ? Number(height) : NaN,
  percent: Number(percent),
  fit,
  noEnlarge,
});

async function processItem(item: Item, settings: Settings, key: string): Promise<Result> {
  const type = outputType(settings.format, item.file.type);
  const { image, width, height, release } = await decodeImage(item.file);
  try {
    const full = planResize(width, height, sizeSettings(settings));
    const pads = settings.mode === "pixels" && settings.fit === "pad" && settings.width.trim() && settings.height.trim();
    const background = pads || needsBackground(type) ? settings.background : null;

    let canvas = await renderPlan(image, { width, height }, full, background);
    let note = "";
    let blob: Blob;
    if (settings.limit) {
      let rendered = 1;
      const attempt = async (scale: number, quality: number) => {
        if (scale !== rendered) {
          canvas = await renderPlan(image, { width, height }, scalePlan(full, scale), background);
          rendered = scale;
        }
        const encoded = await encodeCanvas(canvas, type, quality);
        return { size: encoded.size, blob: encoded, width: canvas.width, height: canvas.height };
      };
      const target = Number(settings.targetKb) * 1000;
      const { result, scale, reached } = await encodeToTarget(target, attempt, type !== "image/png");
      blob = result.blob;
      if (!reached) note = "Couldn't get below the limit. Try JPEG or WebP.";
      else if (scale < 1) note = "Made smaller to meet the limit.";
      return finish(blob, result.width, result.height);
    }
    blob = await encodeCanvas(canvas, type, settings.quality / 100);
    const untouched = canvas.width === width && canvas.height === height && type === item.file.type;
    if (untouched && blob.size >= item.file.size) note = "The original was already smaller. A lower quality may help.";
    return finish(blob, canvas.width, canvas.height);

    function finish(output: Blob, w: number, h: number): Result {
      return { blob: output, url: URL.createObjectURL(output), name: outputName(item.file.name, type, w, h), width: w, height: h, note, key };
    }
  } finally {
    release();
  }
}

function scalePlan(plan: Plan, scale: number): Plan {
  const px = (value: number) => Math.max(1, Math.round(value * scale));
  const width = px(plan.width);
  const height = px(plan.height);
  const target = { width: Math.min(width, px(plan.target.width)), height: Math.min(height, px(plan.target.height)) };
  return {
    width,
    height,
    source: plan.source,
    target: { ...target, x: Math.floor((width - target.width) / 2), y: Math.floor((height - target.height) / 2) },
  };
}

const forget = (item: Item) => {
  URL.revokeObjectURL(item.url);
  if (item.result) URL.revokeObjectURL(item.result.url);
};

export function ImageResizer() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [items, setItems] = useState<Item[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [preview, setPreview] = useState<Item | null>(null);
  const stop = useRef(false);
  const latest = useRef<Item[]>([]);

  useEffect(() => {
    latest.current = items;
  }, [items]);
  useEffect(
    () => () => {
      stop.current = true;
      latest.current.forEach(forget);
    },
    [],
  );

  const set = (changes: Partial<Settings>) => setSettings({ ...settings, ...changes });
  const problem = checkSettings(settings);
  const key = JSON.stringify(settings);
  const ready = items.filter((item) => !item.error);
  const fresh = ready.filter((item) => item.result?.key === key);
  const pending = ready.length - fresh.length;
  const busy = progress !== null;
  const both = settings.mode === "pixels" && settings.width.trim() !== "" && settings.height.trim() !== "";
  const hasQuality = settings.format !== "image/png";
  const usesBackground = (both && settings.fit === "pad") || settings.format === "image/jpeg" || settings.format === "same";

  const addFiles = async (files: File[]) => {
    for (const file of files) {
      const base = { id: crypto.randomUUID(), file, url: URL.createObjectURL(file), result: null };
      let item: Item;
      try {
        const { width, height, release } = await decodeImage(file);
        release();
        item = { ...base, width, height, error: "" };
      } catch {
        item = { ...base, width: 0, height: 0, error: "This browser can't open this file. Save it as JPEG or PNG first." };
      }
      setItems((current) => [...current, item]);
    }
  };

  const run = async () => {
    const queue = ready.filter((item) => item.result?.key !== key);
    stop.current = false;
    for (const [index, item] of queue.entries()) {
      if (stop.current) break;
      setProgress({ done: index, total: queue.length });
      let changes: Partial<Item>;
      try {
        changes = { result: await processItem(item, settings, key) };
      } catch (error) {
        changes = {
          error: error instanceof ImageError ? error.message : "This image couldn't be resized. Try a smaller size.",
          result: null,
        };
      }
      if (item.result) URL.revokeObjectURL(item.result.url);
      setItems((current) => current.map((other) => (other.id === item.id ? { ...other, ...changes } : other)));
    }
    setProgress(null);
  };

  const remove = (item: Item) => {
    forget(item);
    setItems((current) => current.filter((other) => other.id !== item.id));
  };

  const downloadAll = () => {
    const files = fresh.flatMap(({ result }) => (result ? [{ name: result.name, blob: result.blob }] : []));
    if (files.length === 1) downloadBlob(files[0].blob, files[0].name);
    else void downloadZip(files, "resized-images.zip");
  };

  const before = fresh.reduce((sum, item) => sum + item.file.size, 0);
  const after = fresh.reduce((sum, item) => sum + (item.result?.blob.size ?? 0), 0);

  const controls = (
    <fieldset disabled={busy} className="min-w-0 space-y-5">
      <legend className="sr-only">Resize settings</legend>
      <div className="space-y-3">
        <Segmented
          label="How to resize"
          value={settings.mode}
          onValueChange={(mode) => set({ mode })}
          className="flex"
          options={[
            { value: "pixels", label: "Pixels" },
            { value: "percent", label: "Percent" },
            { value: "original", label: "Original" },
          ]}
        />
        {settings.mode === "pixels" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Width" htmlFor="resize-width">
                <Input id="resize-width" inputMode="numeric" value={settings.width} placeholder="Automatic" onChange={(event) => set({ width: event.target.value })} />
              </Field>
              <Field label="Height" htmlFor="resize-height">
                <Input id="resize-height" inputMode="numeric" value={settings.height} placeholder="Automatic" onChange={(event) => set({ height: event.target.value })} />
              </Field>
            </div>
            {both && (
              <Field label="If the shape differs" htmlFor="resize-fit">
                <Select items={FIT_ITEMS} value={settings.fit} onValueChange={(fit) => fit && set({ fit: fit as FitMode })}>
                  <SelectTrigger id="resize-fit" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIT_ITEMS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <Switch checked={settings.noEnlarge} onCheckedChange={(noEnlarge) => set({ noEnlarge })} />
              Don&apos;t enlarge small images
            </label>
          </>
        )}
        {settings.mode === "percent" && (
          <Field label="Scale, %" htmlFor="resize-percent">
            <Input id="resize-percent" inputMode="decimal" value={settings.percent} onChange={(event) => set({ percent: event.target.value })} />
          </Field>
        )}
        {settings.mode === "original" && (
          <p className="text-sm text-muted-foreground">Keeps the pixel size. Use it to change the format or make files smaller.</p>
        )}
      </div>

      <Field label="Save as" htmlFor="resize-format">
        <Select items={FORMAT_ITEMS} value={settings.format} onValueChange={(format) => format && set({ format: format as OutputFormat })}>
          <SelectTrigger id="resize-format" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FORMAT_ITEMS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <label className="flex items-center gap-2.5 text-sm font-medium">
        <Switch checked={settings.limit} onCheckedChange={(limit) => set({ limit })} />
        Limit file size
      </label>
      {settings.limit ? (
        <Field
          label="Largest size, KB"
          htmlFor="resize-target"
          hint={hasQuality ? "1 KB is counted as 1,000 bytes, so results also pass forms that count 1,024." : "PNG has no quality setting, so images are made smaller in pixels instead."}
        >
          <Input id="resize-target" inputMode="numeric" value={settings.targetKb} onChange={(event) => set({ targetKb: event.target.value })} />
        </Field>
      ) : (
        hasQuality && (
          <Field label="Quality" value={settings.quality} hint={settings.format === "same" ? "Applies to JPEG and WebP. PNG is always lossless." : undefined}>
            <Slider aria-label="Quality" min={30} max={100} step={1} value={settings.quality} onValueChange={(value) => set({ quality: value })} />
          </Field>
        )
      )}

      {usesBackground && (
        <label className="flex items-center gap-2.5 text-sm font-medium">
          <input
            type="color"
            value={settings.background}
            onChange={(event) => set({ background: event.target.value })}
            className="h-8 w-10 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
          />
          {both && settings.fit === "pad" ? "Border color" : "Color behind transparent areas in JPEG"}
        </label>
      )}

      {problem && <Notice tone="error">{problem}</Notice>}
      <Button size="lg" className="w-full" disabled={busy || problem !== "" || pending === 0} onClick={run}>
        {busy ? "Working…" : pending === 0 && ready.length > 0 ? "Up to date" : `Resize ${pending} ${pending === 1 ? "image" : "images"}`}
      </Button>
    </fieldset>
  );

  return (
    <>
      <Workspace>
        {items.length > 0 && (
          <WorkspaceBar>
            <Button
              variant={pending === 0 && fresh.length > 0 ? "default" : "outline"}
              disabled={busy || fresh.length === 0}
              onClick={downloadAll}
            >
              <Download /> {fresh.length > 1 ? `Download all (${fresh.length}) as ZIP` : "Download"}
            </Button>
            {fresh.length > 0 && (
              <p className="text-sm text-muted-foreground tabular-nums">
                {formatBytes(before)} before, {formatBytes(after)} after
                {after < before && <span className="font-medium text-emerald-700 dark:text-emerald-400"> ({Math.round((1 - after / before) * 100)}% smaller)</span>}
              </p>
            )}
            <ConfirmButton
              variant="ghost"
              className="ml-auto"
              disabled={busy}
              title="Remove all images?"
              description="The list and the resized copies are cleared. Your original files aren't touched."
              confirmLabel="Remove all"
              when={items.length > 1}
              onConfirm={() => {
                items.forEach(forget);
                setItems([]);
              }}
            >
              <Trash2 /> Remove all
            </ConfirmButton>
          </WorkspaceBar>
        )}
        <WorkspaceSplit aside={controls}>
          <div className="space-y-4">
            <FileUpload
              accept="image/*"
              multiple
              paste
              maxSizeMB={100}
              compact={items.length > 0}
              onFiles={addFiles}
              title={items.length > 0 ? "Add more images" : "Drop images here, or choose files"}
              hint="JPEG, PNG, WebP, GIF, AVIF, BMP or SVG. You can paste an image too."
            />
            {progress && (
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <ProgressBar value={progress.done / progress.total} label={`Resizing image ${progress.done + 1} of ${progress.total}`} />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    stop.current = true;
                  }}
                >
                  Stop
                </Button>
              </div>
            )}
            {items.length > 0 && (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {items.map((item) => (
                  <Row
                    key={item.id}
                    item={item}
                    plan={item.error || problem ? null : planResize(item.width, item.height, sizeSettings(settings))}
                    fresh={item.result?.key === key}
                    busy={busy}
                    onPreview={() => setPreview(item)}
                    onRemove={() => remove(item)}
                  />
                ))}
              </ul>
            )}
          </div>
        </WorkspaceSplit>
      </Workspace>

      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto sm:max-w-5xl">
          <DialogTitle className="pr-8 break-all">{preview?.result?.name}</DialogTitle>
          <DialogDescription>
            {preview?.result && `${preview.result.width} × ${preview.result.height} pixels, ${formatBytes(preview.result.blob.size)}`}
          </DialogDescription>
          {preview?.result && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.result.url} alt="The resized image" className="mx-auto max-h-[72vh] rounded-lg border border-border object-contain" />
          )}
        </DialogContent>
      </Dialog>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function Row({
  item,
  plan,
  fresh,
  busy,
  onPreview,
  onRemove,
}: {
  item: Item;
  plan: Plan | null;
  fresh: boolean;
  busy: boolean;
  onPreview: () => void;
  onRemove: () => void;
}) {
  const { file, result, error } = item;
  const shown = fresh ? result : null;
  const change = shown ? Math.round((1 - shown.blob.size / file.size) * 100) : 0;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {!error && <img src={item.url} alt="" className="size-full object-cover" />}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-medium" title={file.name}>
          {file.name}
        </p>
        {error ? (
          <p className="text-pink-600 dark:text-pink-400">{error}</p>
        ) : (
          <>
            <p className="text-muted-foreground tabular-nums">
              {item.width} × {item.height}, {formatBytes(file.size)}
            </p>
            <p className="tabular-nums">
              {shown ? (
                <>
                  <span className="font-medium">
                    {shown.width} × {shown.height}, {formatBytes(shown.blob.size)}
                  </span>
                  {change !== 0 && (
                    <span className={change > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}>
                      {" "}
                      {Math.abs(change)}% {change > 0 ? "smaller" : "larger"}
                    </span>
                  )}
                </>
              ) : (
                plan && <span className="text-muted-foreground">Will be {plan.width} × {plan.height}</span>
              )}
            </p>
            {shown?.note && <p className="text-amber-700 dark:text-amber-400">{shown.note}</p>}
          </>
        )}
      </div>
      <div className="ml-auto flex gap-1">
        {shown && (
          <>
            <Button variant="ghost" size="icon" aria-label={`Preview ${shown.name}`} onClick={onPreview}>
              <Eye />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Download ${shown.name}`} onClick={() => downloadBlob(shown.blob, shown.name)}>
              <Download />
            </Button>
          </>
        )}
        <Button variant="ghost" size="icon" disabled={busy} aria-label={`Remove ${file.name}`} onClick={onRemove}>
          <X />
        </Button>
      </div>
    </li>
  );
}

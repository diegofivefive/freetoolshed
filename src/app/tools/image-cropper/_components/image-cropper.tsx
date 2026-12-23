"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { downloadBlob, formatBytes, stripExtension } from "@/lib/download";
import {
  cropTransform,
  fitCrop,
  frameOf,
  largestCrop,
  limit,
  mirror,
  PRESETS,
  quarterTurn,
  toPixels,
  UPRIGHT,
  type Orientation,
  type Rect,
  type Size,
} from "@/lib/image-cropper/geometry";
import { decodeImage, encodeCanvas, ImageError, renderPlan, type Decoded } from "@/lib/image-resizer/image";
import { CropStage } from "./crop-stage";

const GUIDE: ToolGuideSection[] = [
  { title: "Set the crop", content: "Drag the box to move it, and its corners or edges to resize it. Pick a ratio first if you need a certain shape, or type the exact pixels." },
  { title: "Straighten and turn", content: "The Straighten slider tilts the picture under the crop. The crop shrinks when needed, so no empty corners end up in the result." },
  { title: "Keyboard", content: "Tab to the crop box or one of its handles, then use the arrow keys. Each press is one pixel of the original, or ten with Shift." },
  { title: "Save", content: "The crop is cut from the original at full size. Set an output width if you need a certain number of pixels." },
];

const ITEMS = PRESETS.flatMap(({ items }) => items);
const PRESET_ITEMS = ITEMS.map(({ value, label }) => ({ value, label }));
type Format = "image/jpeg" | "image/png" | "image/webp";
const EXTENSION: Record<Format, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

interface Picture {
  file: File;
  url: string;
  image: Decoded;
  size: Size;
  release: () => void;
}

interface Edit {
  orientation: Orientation;
  /** What the visitor asked for. Straightening may show less of it. */
  wanted: Rect;
  preset: string;
  custom: [string, string];
  swapped: boolean;
  circle: boolean;
}

const startEdit = (size: Size): Edit => ({
  orientation: UPRIGHT,
  wanted: { x: 0, y: 0, ...size },
  preset: "free",
  custom: ["2", "1"],
  swapped: false,
  circle: false,
});

function ratioOf(edit: Edit, frame: Size): number | null {
  if (edit.circle) return 1;
  let ratio = ITEMS.find((item) => item.value === edit.preset)?.ratio ?? null;
  if (edit.preset === "original") return frame.width / frame.height;
  if (edit.preset === "custom") {
    const value = Number(edit.custom[0]) / Number(edit.custom[1]);
    ratio = value >= 0.01 && value <= 100 ? value : null;
  }
  return ratio && edit.swapped ? 1 / ratio : ratio;
}

export function ImageCropper() {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [edit, setEdit] = useState<Edit>(() => startEdit({ width: 1, height: 1 }));
  const [format, setFormat] = useState<Format>("image/jpeg");
  const [quality, setQuality] = useState(92);
  const [outputWidth, setOutputWidth] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const current = useRef<Picture | null>(null);

  useEffect(() => {
    current.current = picture;
  }, [picture]);
  const release = (old: Picture | null) => {
    if (!old) return;
    URL.revokeObjectURL(old.url);
    old.release();
  };
  useEffect(() => () => release(current.current), []);

  const open = async ([file]: File[]) => {
    if (!file) return;
    setError("");
    setSaved("");
    try {
      const { image, width, height, release: close } = await decodeImage(file);
      release(picture);
      setPicture({ file, url: URL.createObjectURL(file), image, size: { width, height }, release: close });
      setEdit(startEdit({ width, height }));
      setOutputWidth("");
      setFormat(file.type === "image/jpeg" || file.type === "image/webp" ? file.type : "image/png");
    } catch (problem) {
      setError(problem instanceof ImageError ? problem.message : "This file couldn't be opened as an image.");
    }
  };

  if (!picture) {
    return (
      <>
        <Workspace className="space-y-4 p-4 sm:p-6">
          <FileUpload accept="image/*" paste maxSizeMB={100} onFiles={open} title="Drop an image here, or choose a file" hint="JPEG, PNG, WebP, GIF, AVIF, BMP or SVG. You can paste an image too." />
          {error && <Notice tone="error">{error}</Notice>}
        </Workspace>
        <ToolGuide sections={GUIDE} />
      </>
    );
  }

  const { orientation } = edit;
  const { angle } = orientation;
  const frame = frameOf(picture.size, orientation.turns);
  const ratio = ratioOf(edit, frame);
  const crop = fitCrop(edit.wanted, frame, angle, ratio);
  const pixels = toPixels(crop, frame, angle);
  const changed = edit.preset !== "free" || edit.circle || JSON.stringify(orientation) !== JSON.stringify(UPRIGHT) || crop.width !== frame.width || crop.height !== frame.height;

  const update = (changes: Partial<Edit>) => {
    setSaved("");
    setEdit({ ...edit, ...changes });
  };
  /** Change the shape, and start again from the largest crop that has it. */
  const reshape = (changes: Partial<Edit>) => {
    const next = { ...edit, ...changes };
    const nextRatio = ratioOf(next, frame);
    update({ ...changes, wanted: nextRatio ? largestCrop(frame, angle, nextRatio) : crop });
  };
  const turn = (direction: 1 | -1) => {
    const next = quarterTurn(crop, frame, orientation, direction);
    const nextFrame = frameOf(picture.size, next.orientation.turns);
    const nextRatio = ratioOf(edit, nextFrame);
    const keeps = nextRatio === null || Math.abs(next.rect.width / next.rect.height - nextRatio) < 0.001;
    update({ orientation: next.orientation, wanted: keeps ? next.rect : largestCrop(nextFrame, angle, nextRatio) });
  };
  const flip = (axis: "x" | "y") => {
    const next = mirror(crop, frame, orientation, axis);
    update({ orientation: next.orientation, wanted: next.rect });
  };
  const setAngle = (value: number) =>
    // The wanted crop stays as it was, so straightening back gives it back.
    update({ orientation: { ...orientation, angle: Math.round(Math.max(-45, Math.min(45, value)) * 10) / 10 } });

  const setPixels = (changes: Partial<Rect>) => {
    let { width, height } = { ...pixels, ...changes };
    if (ratio && changes.width) height = width / ratio;
    if (ratio && changes.height) width = height * ratio;
    const x = Math.max(0, Math.min(frame.width - width, changes.x ?? crop.x));
    const y = Math.max(0, Math.min(frame.height - height, changes.y ?? crop.y));
    update({ wanted: limit(crop, { x, y, width, height }, frame, angle) });
  };

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = pixels.width;
      canvas.height = pixels.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ImageError("The browser is out of memory for images. Close other tabs and try again.");
      if (format === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (edit.circle) {
        ctx.beginPath();
        ctx.ellipse(canvas.width / 2, canvas.height / 2, canvas.width / 2, canvas.height / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.imageSmoothingQuality = "high";
      ctx.setTransform(...cropTransform(pixels, frame, orientation));
      const { width, height } = picture.size;
      ctx.drawImage(picture.image, -width / 2, -height / 2, width, height);

      let result = canvas;
      const target = Number(outputWidth);
      if (outputWidth.trim() && target !== pixels.width) {
        const size = { width: target, height: Math.max(1, Math.round((target * pixels.height) / pixels.width)) };
        const all = { x: 0, y: 0, width: pixels.width, height: pixels.height };
        result = await renderPlan(canvas, pixels, { ...size, source: all, target: { x: 0, y: 0, ...size } }, null);
      }
      const blob = await encodeCanvas(result, format, quality / 100);
      const name = `${stripExtension(picture.file.name) || "image"}-cropped.${EXTENSION[format]}`;
      downloadBlob(blob, name);
      setSaved(`Saved ${name}, ${result.width} × ${result.height} pixels, ${formatBytes(blob.size)}.`);
    } catch (problem) {
      setError(problem instanceof ImageError ? problem.message : "The image couldn't be saved. Try a smaller crop.");
    }
    setBusy(false);
  };

  const widthProblem = outputWidth.trim() !== "" && !(/^\d+$/.test(outputWidth.trim()) && Number(outputWidth) >= 1 && Number(outputWidth) <= 12000);

  const aside = (
    <>
      <div className="space-y-3">
        <Field label="Shape" htmlFor="crop-preset">
          <Select items={PRESET_ITEMS} value={edit.preset} disabled={edit.circle} onValueChange={(preset) => preset && reshape({ preset, swapped: false })}>
            <SelectTrigger id="crop-preset" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRESETS.map(({ group, items }) => (
                <SelectGroup key={group}>
                  <SelectLabel>{group}</SelectLabel>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {edit.preset === "custom" && !edit.circle && (
          <div className="flex items-center gap-2">
            <Input aria-label="Ratio width" inputMode="decimal" value={edit.custom[0]} onChange={(event) => reshape({ custom: [event.target.value, edit.custom[1]] })} />
            <span className="text-muted-foreground">to</span>
            <Input aria-label="Ratio height" inputMode="decimal" value={edit.custom[1]} onChange={(event) => reshape({ custom: [edit.custom[0], event.target.value] })} />
          </div>
        )}
        {ratio !== null && Math.abs(ratio - 1) > 0.001 && edit.preset !== "original" && (
          <Button variant="outline" size="sm" onClick={() => reshape({ swapped: !edit.swapped })}>
            {ratio > 1 ? "Switch to portrait" : "Switch to landscape"}
          </Button>
        )}
        <label className="flex items-center gap-2.5 text-sm font-medium">
          <Switch
            checked={edit.circle}
            onCheckedChange={(circle) => {
              reshape({ circle });
              if (circle && format === "image/jpeg") setFormat("image/png");
            }}
          />
          Circle
        </label>
      </div>

      <fieldset className="grid grid-cols-2 gap-3 border-t border-border pt-4">
        <legend className="sr-only">Crop in pixels</legend>
        {(
          [
            ["width", "Width"],
            ["height", "Height"],
            ["x", "Left"],
            ["y", "Top"],
          ] as const
        ).map(([key, label]) => (
          <PixelField key={key} id={`crop-${key}`} label={label} value={Math.round(pixels[key])} min={key === "width" || key === "height" ? 1 : 0} onCommit={(value) => setPixels({ [key]: value })} />
        ))}
      </fieldset>

      <div className="space-y-3 border-t border-border pt-4">
        <Field label="Straighten" value={`${angle}°`}>
          <Slider aria-label="Straighten, in degrees" min={-45} max={45} step={0.1} value={angle} onValueChange={setAngle} />
        </Field>
        {angle !== 0 && (
          <Button variant="outline" size="sm" onClick={() => setAngle(0)}>
            Back to 0°
          </Button>
        )}
      </div>

      <div className="space-y-4 border-t border-border pt-4">
        <Field label="Save as">
          <Segmented
            label="Save as"
            value={format}
            onValueChange={setFormat}
            className="flex"
            options={[
              { value: "image/jpeg", label: "JPEG" },
              { value: "image/png", label: "PNG" },
              { value: "image/webp", label: "WebP" },
            ]}
          />
        </Field>
        {edit.circle && format === "image/jpeg" && <p className="text-sm text-muted-foreground">JPEG can&apos;t be transparent, so the corners will be white.</p>}
        {format !== "image/png" && (
          <Field label="Quality" value={quality}>
            <Slider aria-label="Quality" min={40} max={100} step={1} value={quality} onValueChange={setQuality} />
          </Field>
        )}
        <Field label="Output width" htmlFor="crop-output" hint="Optional. Leave it empty to keep every pixel of the crop.">
          <Input id="crop-output" inputMode="numeric" value={outputWidth} placeholder={String(pixels.width)} aria-invalid={widthProblem} onChange={(event) => setOutputWidth(event.target.value)} />
        </Field>
        {widthProblem && <Notice tone="error">Enter a whole number from 1 to 12,000.</Notice>}
      </div>
    </>
  );

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Button onClick={save} disabled={busy || widthProblem}>
            <Download /> {busy ? "Saving…" : "Download crop"}
          </Button>
          <div className="flex gap-1">
            <Button variant="outline" size="icon" aria-label="Rotate left" title="Rotate left" onClick={() => turn(-1)}>
              <RotateCcw />
            </Button>
            <Button variant="outline" size="icon" aria-label="Rotate right" title="Rotate right" onClick={() => turn(1)}>
              <RotateCw />
            </Button>
            <Button variant="outline" size="icon" aria-label="Flip left to right" title="Flip left to right" onClick={() => flip("x")}>
              <FlipHorizontal2 />
            </Button>
            <Button variant="outline" size="icon" aria-label="Flip top to bottom" title="Flip top to bottom" onClick={() => flip("y")}>
              <FlipVertical2 />
            </Button>
          </div>
          <Button variant="ghost" disabled={!changed} onClick={() => update(startEdit(picture.size))}>
            <Undo2 /> Reset
          </Button>
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            title="Open another image?"
            description="The crop you set for this image will be lost."
            confirmLabel="Open another"
            when={changed && !saved}
            onConfirm={() => {
              release(picture);
              setPicture(null);
              setSaved("");
              setError("");
            }}
          >
            New image
          </ConfirmButton>
        </WorkspaceBar>
        <WorkspaceSplit aside={aside}>
          <div className="space-y-3">
            <CropStage
              url={picture.url}
              image={picture.size}
              frame={frame}
              orientation={orientation}
              crop={crop}
              ratio={ratio}
              circle={edit.circle}
              onCropChange={(wanted) => update({ wanted })}
            />
            <p className="flex flex-wrap justify-between gap-x-4 text-sm text-muted-foreground tabular-nums">
              <span className="font-medium text-foreground">
                Crop: {pixels.width} × {pixels.height}
              </span>
              <span className="min-w-0 truncate">
                {picture.file.name}, {picture.size.width} × {picture.size.height}
              </span>
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            {saved && <Notice tone="success">{saved}</Notice>}
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

/** A number that applies on Enter or when leaving the field, so typing isn't interrupted. */
function PixelField({ id, label, value, min, onCommit }: { id: string; label: string; value: number; min: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && /^\d+$/.test(draft.trim()) && Number(draft) >= min) onCommit(Number(draft));
    setDraft(null);
  };
  return (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        inputMode="numeric"
        value={draft ?? value}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          else if (event.key === "Escape") setDraft(null);
          else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            setDraft(null);
            onCommit(Math.max(min, value + (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1)));
          }
        }}
        className="tabular-nums"
      />
    </Field>
  );
}

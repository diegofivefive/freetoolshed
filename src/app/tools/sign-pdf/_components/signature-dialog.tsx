"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { FileUpload } from "@/components/shared/file-upload";
import { Field, Notice } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { InkPoint } from "@/lib/pdf/signature";
import { cn } from "@/lib/utils";
import {
  drawStrokes,
  findScriptFonts,
  fontCss,
  imageFromFile,
  imageFromName,
  imageFromStrokes,
  INKS,
  PAD,
  type SignatureImage,
} from "./signatures";

type Way = "draw" | "type" | "upload";

interface SignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (image: SignatureImage, remember: boolean) => void;
}

export function SignatureDialog({ open, onOpenChange, onCreate }: SignatureDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogTitle>Make your signature</DialogTitle>
        <DialogDescription>
          This puts a picture of your signature on the page. It isn&apos;t a certificate-based digital signature.
        </DialogDescription>
        <SignatureForm
          onCancel={() => onOpenChange(false)}
          onCreate={(image, remember) => {
            onCreate(image, remember);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function SignatureForm({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: SignatureDialogProps["onCreate"];
}) {
  const [way, setWay] = useState<Way>("draw");
  const [color, setColor] = useState(INKS[0].value);
  const [remember, setRemember] = useState(false);
  const [strokes, setStrokes] = useState<InkPoint[][]>([]);
  const [typed, setTyped] = useState("");
  const [fonts] = useState(findScriptFonts);
  const [font, setFont] = useState(fonts[0]);
  const [file, setFile] = useState<File | null>(null);
  const [removeWhite, setRemoveWhite] = useState(true);
  const [paper, setPaper] = useState(185);
  const [upload, setUpload] = useState<{ image: SignatureImage | null; failed: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    let live = true;
    imageFromFile(file, removeWhite ? paper : null).then(
      (image) => live && setUpload({ image, failed: false }),
      () => live && setUpload({ image: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [file, removeWhite, paper]);

  const ready =
    way === "draw" ? strokes.length > 0 : way === "type" ? typed.trim().length > 0 : Boolean(file && upload?.image);

  const create = async () => {
    setProblem(null);
    try {
      const image =
        way === "draw"
          ? await imageFromStrokes(strokes, color)
          : way === "type"
            ? await imageFromName(typed.trim(), font, color)
            : (upload?.image ?? null);
      if (image) onCreate(image, remember);
      else setProblem("There's nothing visible in this signature yet.");
    } catch {
      setProblem("The signature couldn't be made. Try again, or use a smaller picture.");
    }
  };

  const inkPicker = (
    <div role="group" aria-label="Ink color" className="flex gap-1.5">
      {INKS.map((ink) => (
        <button
          key={ink.value}
          type="button"
          aria-label={`${ink.label} ink`}
          title={ink.label}
          aria-pressed={color === ink.value}
          onClick={() => setColor(ink.value)}
          className="size-7 rounded-full border-2 border-card ring-1 ring-input outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-2 aria-pressed:ring-brand"
          style={{ backgroundColor: ink.value }}
        />
      ))}
    </div>
  );

  return (
    <div className="min-w-0 space-y-4">
      <Segmented
        label="How to make the signature"
        value={way}
        onValueChange={(next) => {
          setWay(next);
          setProblem(null);
        }}
        options={[
          { value: "draw", label: "Draw" },
          { value: "type", label: "Type" },
          { value: "upload", label: "Upload" },
        ]}
        className="flex w-full"
      />

      {way === "draw" && (
        <div className="space-y-2">
          <InkPad strokes={strokes} color={color} onChange={setStrokes} />
          <div className="flex items-center gap-2">
            {inkPicker}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto"
              disabled={strokes.length === 0}
              onClick={() => setStrokes(strokes.slice(0, -1))}
            >
              Undo line
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={strokes.length === 0} onClick={() => setStrokes([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {way === "type" && (
        <div className="space-y-3">
          <div className="flex items-end gap-3">
            <Field label="Your name" htmlFor="signature-name" className="flex-1">
              <Input
                id="signature-name"
                value={typed}
                maxLength={60}
                autoComplete="off"
                onChange={(e) => setTyped(e.target.value)}
              />
            </Field>
            {inkPicker}
          </div>
          <div role="radiogroup" aria-label="Style" className="grid max-h-60 gap-2 overflow-y-auto p-1 sm:grid-cols-2">
            {fonts.map((family, i) => (
              <button
                key={family}
                type="button"
                role="radio"
                aria-checked={font === family}
                aria-label={`Style ${i + 1}`}
                onClick={() => setFont(family)}
                className="flex h-18 items-center justify-center overflow-hidden rounded-lg border border-border bg-white px-3 whitespace-nowrap outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:border-brand aria-checked:ring-1 aria-checked:ring-brand"
                style={{ font: fontCss(family, 30), color }}
              >
                {typed.trim() || "Your name"}
              </button>
            ))}
          </div>
        </div>
      )}

      {way === "upload" && (
        <div className="space-y-3">
          <FileUpload
            compact
            accept="image/*"
            maxSizeMB={30}
            onFiles={([next]) => {
              setUpload(null);
              setFile(next);
            }}
            title={file ? "Choose another picture" : "Choose a photo or scan of your signature"}
            hint="Dark ink on white paper works best"
          />
          {file && (
            <>
              <div className="flex h-36 items-center justify-center rounded-lg border border-border bg-white p-3">
                {upload?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={upload.image.src} alt="Your signature" className="max-h-full max-w-full" />
                ) : (
                  <p className="text-center text-sm text-neutral-600">
                    {upload?.failed
                      ? "This picture can't be read. Try a JPG or PNG."
                      : upload
                        ? "Nothing is left. Lower the paper removal, or turn it off."
                        : "Reading the picture"}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="remove-paper" className="text-sm font-medium">
                  Make the paper transparent
                </label>
                <Switch id="remove-paper" checked={removeWhite} onCheckedChange={setRemoveWhite} />
              </div>
              {removeWhite && (
                <Field label="Keep more ink, or remove more paper">
                  <Slider
                    aria-label="Paper removal"
                    min={5}
                    max={200}
                    value={255 - paper}
                    onValueChange={(v) => setPaper(255 - v)}
                  />
                </Field>
              )}
            </>
          )}
        </div>
      )}

      <div className="flex items-start justify-between gap-3 border-t border-border pt-4">
        <label htmlFor="remember-signature" className="text-sm">
          <span className="font-medium">Remember in this browser</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Kept on this device until you remove it. Leave off on a shared computer.
          </span>
        </label>
        <Switch id="remember-signature" checked={remember} onCheckedChange={setRemember} />
      </div>
      {problem && <Notice tone="error">{problem}</Notice>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" disabled={!ready} onClick={create}>
          Use signature
        </Button>
      </DialogFooter>
    </div>
  );
}

function InkPad({
  strokes,
  color,
  onChange,
}: {
  strokes: InkPoint[][];
  color: string;
  onChange: (update: (strokes: InkPoint[][]) => InkPoint[][]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const scale = 2;

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, PAD.width * scale, PAD.height * scale);
    drawStrokes(ctx, strokes, color, scale);
  }, [strokes, color]);

  const points = (event: PointerEvent<HTMLCanvasElement>): InkPoint[] => {
    const rect = event.currentTarget.getBoundingClientRect();
    const native = event.nativeEvent;
    const all = native.getCoalescedEvents?.() ?? [];
    return (all.length > 0 ? all : [native]).map((e) => ({
      x: ((e.clientX - rect.left) / rect.width) * PAD.width,
      y: ((e.clientY - rect.top) / rect.height) * PAD.height,
      t: e.timeStamp,
      pressure: e.pointerType === "pen" ? e.pressure : null,
    }));
  };

  return (
    <div className="relative">
      <canvas
        ref={canvas}
        width={PAD.width * scale}
        height={PAD.height * scale}
        role="img"
        aria-label="Drawing area. If you can't draw, choose Type instead."
        className={cn("w-full cursor-crosshair touch-none rounded-lg border border-input bg-white")}
        style={{ aspectRatio: `${PAD.width} / ${PAD.height}` }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrawing(true);
          const start = points(e);
          onChange((current) => [...current, start]);
        }}
        onPointerMove={(e) => {
          if (!drawing) return;
          const more = points(e);
          onChange((current) => [...current.slice(0, -1), [...(current[current.length - 1] ?? []), ...more]]);
        }}
        onPointerUp={() => setDrawing(false)}
        onPointerCancel={() => setDrawing(false)}
      />
      <span className="pointer-events-none absolute inset-x-8 bottom-[22%] border-b border-dashed border-neutral-300" />
      {strokes.length === 0 && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-neutral-500">
          Sign here with your mouse, finger or pen
        </span>
      )}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, ImagePlus, QrCode, RotateCcw, X } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { downloadBlob, downloadText } from "@/lib/download";
import { contrastWarning } from "@/lib/qr-code-generator/contrast";
import { createMatrix, utf8Length, type ErrorLevel } from "@/lib/qr-code-generator/matrix";
import { buildPayload, EMPTY_FIELDS, type QrType } from "@/lib/qr-code-generator/payload";
import {
  buildPath,
  buildSvg,
  placeLogo,
  type LogoImage,
  type ModuleStyle,
  type QrDesign,
} from "@/lib/qr-code-generator/render";
import { ToggleRow } from "../../_text/toggle-row";
import { ContentForm } from "./content-form";
import { readLogo, renderPng } from "./qr-output";

const TYPES: { value: QrType; label: string }[] = [
  { value: "link", label: "Link" },
  { value: "text", label: "Text" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "contact", label: "Contact" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "phone", label: "Phone" },
];

const LEVELS: { value: ErrorLevel; label: string; title: string }[] = [
  { value: "L", label: "Low", title: "Recovers about 7%" },
  { value: "M", label: "Medium", title: "Recovers about 15%" },
  { value: "Q", label: "Good", title: "Recovers about 25%" },
  { value: "H", label: "High", title: "Recovers about 30%" },
];

const STYLES: { value: ModuleStyle; label: string }[] = [
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "dots", label: "Dots" },
];

const SIZES = [256, 512, 1024, 2048, 4096];

const GUIDE: ToolGuideSection[] = [
  {
    title: "Pick a type",
    content:
      "Each type tells the phone what to do: open a page, join a network, save a contact, start an email or text, or call. Text just shows the words.",
  },
  {
    title: "Keep it easy to scan",
    content:
      "Short content makes larger squares. Use a dark code on a light background, keep the margin at 4, and scan the preview with your phone before you print.",
  },
  {
    title: "Add a logo",
    content:
      "The middle of the code is left empty for the logo, and error correction goes to high so the missing part can be recovered. A simple square logo works best.",
  },
  {
    title: "PNG or SVG",
    content:
      "PNG suits websites, documents and chat. SVG stays sharp at any size, so send that to a printer or open it in a design program.",
  },
];

function ColorField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex gap-1.5">
        <input
          type="color"
          aria-label={`${label}, color picker`}
          value={value}
          onChange={(e) => {
            setDraft(null);
            onChange(e.target.value);
          }}
          className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-input bg-transparent p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Input
          id={id}
          value={draft ?? value}
          spellCheck={false}
          aria-invalid={draft !== null}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const text = e.target.value.trim();
            const hex = /^#?([0-9a-f]{6})$/i.exec(text) ?? /^#([0-9a-f]{3})$/i.exec(text);
            if (!hex) {
              setDraft(e.target.value);
              return;
            }
            const digits = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1];
            setDraft(hex[1].length === 3 ? e.target.value : null);
            onChange(`#${digits.toLowerCase()}`);
          }}
        />
      </div>
    </Field>
  );
}

export function QrCodeGenerator() {
  const [type, setType] = useState<QrType>("link");
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [level, setLevel] = useState<ErrorLevel>("M");
  const [style, setStyle] = useState<ModuleStyle>("square");
  const [foreground, setForeground] = useState("#000000");
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(false);
  const [quietZone, setQuietZone] = useState(4);
  const [sizeIndex, setSizeIndex] = useState(2);
  const [logo, setLogo] = useState<LogoImage | null>(null);
  const [logoShare, setLogoShare] = useState(22);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const pixels = SIZES[sizeIndex];
  const payload = useMemo(() => buildPayload(type, fields), [type, fields]);
  const usedLevel = logo ? "H" : level;
  const matrix = useMemo(
    () => (payload.text === undefined ? null : createMatrix(payload.text, usedLevel)),
    [payload, usedLevel],
  );
  const design: QrDesign = useMemo(
    () => ({
      style,
      foreground,
      background: transparent ? null : background,
      quietZone,
      logoShare: logo ? logoShare / 100 : 0,
    }),
    [style, foreground, background, transparent, quietZone, logo, logoShare],
  );
  const path = useMemo(() => (matrix ? buildPath(matrix, design) : ""), [matrix, design]);
  const place = matrix && logo ? placeLogo(matrix, design, logo) : null;
  const total = matrix ? matrix.size + quietZone * 2 : 0;
  const bytes = payload.text === undefined ? 0 : utf8Length(payload.text);
  const warning = contrastWarning(foreground, design.background);
  const filename = `qr-code-${type}`;
  const dirty = fields !== EMPTY_FIELDS || logo !== null;

  const run = async (task: () => Promise<void>) => {
    setProblem(null);
    try {
      await task();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That didn't work. Try again.");
    }
  };

  const savePng = () =>
    run(async () => {
      if (matrix) downloadBlob(await renderPng(matrix, design, logo, pixels), `${filename}.png`);
    });
  const saveSvg = () => {
    if (matrix) downloadText(buildSvg(matrix, design, logo, pixels), `${filename}.svg`, "image/svg+xml");
  };
  const copyImage = () =>
    run(async () => {
      if (!matrix) return;
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("This browser can't copy images. Download the PNG instead.");
      }
      try {
        // Safari needs the promise itself, created during the click.
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": renderPng(matrix, design, logo, pixels) }),
        ]);
      } catch {
        throw new Error("The browser didn't allow copying. Download the PNG instead.");
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented label="What the code does" value={type} onValueChange={setType} options={TYPES} />
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            when={dirty}
            title="Start over?"
            description="This empties every form and removes the logo."
            confirmLabel="Start over"
            onConfirm={() => {
              setFields(EMPTY_FIELDS);
              setLogo(null);
              setProblem(null);
            }}
          >
            <RotateCcw aria-hidden="true" />
            Start over
          </ConfirmButton>
        </WorkspaceBar>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-6 p-4 sm:p-5">
            <ContentForm type={type} fields={fields} onChange={setFields} />

            <div className="grid gap-x-8 gap-y-5 border-t border-border pt-5 sm:grid-cols-2">
              <ColorField id="qr-foreground" label="Code color" value={foreground} onChange={setForeground} />
              {transparent ? (
                <div />
              ) : (
                <ColorField id="qr-background" label="Background color" value={background} onChange={setBackground} />
              )}
              <Field label="Shape">
                <Segmented label="Shape" className="flex" value={style} onValueChange={setStyle} options={STYLES} />
              </Field>
              <ToggleRow
                className="sm:pt-6"
                label="Transparent background"
                checked={transparent}
                onCheckedChange={setTransparent}
              />
              <Field
                label="Error correction"
                hint={
                  logo
                    ? "Set to high because of the logo."
                    : "Higher levels survive more damage but make a denser code."
                }
              >
                <Segmented
                  label="Error correction"
                  className="flex"
                  value={usedLevel}
                  onValueChange={setLevel}
                  options={LEVELS.map((option) => ({ ...option, disabled: logo !== null }))}
                />
              </Field>
              <Field
                label="Margin"
                value={`${quietZone} ${quietZone === 1 ? "module" : "modules"}`}
                hint={quietZone < 4 ? "The standard asks for 4. A smaller margin can stop a scan." : undefined}
              >
                <Slider aria-label="Margin in modules" min={0} max={10} value={quietZone} onValueChange={setQuietZone} />
              </Field>
              <div className="sm:col-span-2">
                {logo ? (
                  <div className="flex flex-wrap items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser */}
                    <img src={logo.url} alt="Your logo" className="size-12 rounded-lg border border-border bg-white object-contain p-1" />
                    <Field label="Logo size" value={`${logoShare}% of the width`} className="min-w-48 flex-1">
                      <Slider aria-label="Logo size" min={12} max={26} value={logoShare} onValueChange={setLogoShare} />
                    </Field>
                    <Button type="button" variant="outline" onClick={() => setLogo(null)}>
                      <X aria-hidden="true" />
                      Remove logo
                    </Button>
                  </div>
                ) : (
                  <FileUpload
                    compact
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                    maxSizeMB={10}
                    onFiles={([file]) => run(async () => setLogo(await readLogo(file)))}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <ImagePlus className="size-4" aria-hidden="true" />
                      Add a logo (optional)
                    </span>
                  </FileUpload>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-border p-4 sm:p-5 lg:border-t-0 lg:border-l">
            <div className="space-y-4 lg:sticky lg:top-20">
              {matrix ? (
                <svg
                  role="img"
                  aria-label="Your QR code"
                  viewBox={`0 0 ${total} ${total}`}
                  className="mx-auto block w-full max-w-80 rounded-lg border border-border bg-white"
                >
                  {design.background && <rect width={total} height={total} fill={design.background} />}
                  <path d={path} fill={foreground} shapeRendering={style === "square" ? "crispEdges" : undefined} />
                  {logo && place && <image href={logo.url} {...place} />}
                </svg>
              ) : (
                <div className="mx-auto flex aspect-square w-full max-w-80 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-input p-6 text-center text-sm text-muted-foreground">
                  <QrCode className="size-10" aria-hidden="true" />
                  {payload.empty ? payload.problem : "Your code will appear here."}
                </div>
              )}

              {payload.problem && !payload.empty && <Notice tone="error">{payload.problem}</Notice>}
              {payload.text !== undefined && !matrix && (
                <Notice tone="error">
                  This is too long for one QR code ({bytes.toLocaleString("en-US")} bytes). Shorten it
                  {usedLevel === "L" ? "." : logo ? ", or remove the logo." : ", or lower the error correction."}
                </Notice>
              )}
              {matrix && warning && <Notice tone="warning">{warning}</Notice>}
              {matrix && matrix.version > 20 && (
                <Notice tone="warning">
                  This code is dense. Print it large, or shorten the content so phones can read it easily.
                </Notice>
              )}
              {problem && <Notice tone="error">{problem}</Notice>}

              <Field label="Image size" value={`${pixels.toLocaleString("en-US")} px`}>
                <Slider
                  aria-label="Image size"
                  min={0}
                  max={SIZES.length - 1}
                  value={sizeIndex}
                  onValueChange={setSizeIndex}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" className="col-span-2" size="lg" disabled={!matrix} onClick={savePng}>
                  <Download aria-hidden="true" />
                  Download PNG
                </Button>
                <Button type="button" variant="outline" disabled={!matrix} onClick={saveSvg}>
                  <Download aria-hidden="true" />
                  SVG
                </Button>
                <Button type="button" variant="outline" disabled={!matrix} onClick={copyImage}>
                  {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  <span aria-live="polite">{copied ? "Copied" : "Copy image"}</span>
                </Button>
              </div>
              {matrix && (
                <p className="text-center text-xs text-muted-foreground">
                  {matrix.size} by {matrix.size} modules, {bytes.toLocaleString("en-US")}{" "}
                  {bytes === 1 ? "byte" : "bytes"}
                </p>
              )}
            </div>
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

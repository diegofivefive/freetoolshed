"use client";

import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Field, Notice } from "@/components/shared/workspace";
import { downloadBlob, downloadText } from "@/lib/download";
import { pngSize, toPdf, toPng, toSvg, type PaperSize } from "@/lib/flowchart/export";
import { toJson } from "@/lib/flowchart/storage";
import type { FlowchartDiagram } from "@/lib/flowchart/types";

type Format = "png" | "svg" | "pdf" | "json";

const FORMATS: { value: Format; label: string; hint: string }[] = [
  { value: "png", label: "PNG", hint: "A picture for documents, slides and chat." },
  { value: "svg", label: "SVG", hint: "Stays sharp at any size. Opens in browsers, Inkscape, Illustrator and Figma." },
  { value: "pdf", label: "PDF", hint: "One page for printing, sharp at any size." },
  { value: "json", label: "JSON", hint: "A backup you can import here again to keep editing." },
];

const SCALES = [
  { value: "1", label: "1×" },
  { value: "2", label: "2×" },
  { value: "4", label: "4×" },
];

const PAPERS: { value: PaperSize; label: string }[] = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
  { value: "fit", label: "Fit to chart" },
];

export function ExportDialog({ open, onOpenChange, diagram }: { open: boolean; onOpenChange: (open: boolean) => void; diagram: FlowchartDiagram }) {
  const [format, setFormat] = useState<Format>("png");
  const [scale, setScale] = useState("2");
  const [transparent, setTransparent] = useState(false);
  const [paper, setPaper] = useState<PaperSize>("a4");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const chosen = FORMATS.find((item) => item.value === format) ?? FORMATS[0];
  const name = diagram.name.replace(/[\\/:*?"<>|]/g, "").trim() || "flowchart";
  const page = open ? toSvg(diagram, transparent) : null;
  const pixels = page && pngSize(page.width, page.height, Number(scale));

  const run = async (task: () => Promise<string>, failure: string) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ tone: "success", text: await task() });
    } catch {
      setMessage({ tone: "error", text: failure });
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const file = `${name}.${format}`;
      if (format === "svg") downloadText(toSvg(diagram, transparent).svg, file, "image/svg+xml");
      else if (format === "json") downloadText(toJson([diagram]), file, "application/json");
      else if (format === "png") downloadBlob(await toPng(diagram, Number(scale), transparent), file);
      else downloadBlob(await toPdf(diagram, paper, () => toPng(diagram, 3)), file);
      return `Saved ${file}.`;
    }, "The file couldn't be made. Try a smaller size or another format.");

  const copy = () =>
    run(async () => {
      // Safari only allows this when the picture is passed as a promise.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(diagram, Number(scale), transparent) })]);
      return "Picture copied.";
    }, "This browser didn't allow copying the picture. Download it instead.");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setMessage(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Export</DialogTitle>
          <DialogDescription>{chosen.hint}</DialogDescription>
        </div>
        <Segmented label="Format" value={format} onValueChange={setFormat} options={FORMATS} />
        {format === "png" && (
          <Field label="Size" value={pixels ? `${pixels.width} × ${pixels.height} pixels` : undefined}>
            <Segmented label="Size" value={scale} onValueChange={setScale} options={SCALES} />
          </Field>
        )}
        {format === "pdf" && (
          <Field label="Paper">
            <Segmented label="Paper" value={paper} onValueChange={setPaper} options={PAPERS} />
          </Field>
        )}
        {(format === "png" || format === "svg") && (
          <label className="flex items-center justify-between gap-3 text-sm font-medium">
            Transparent background
            <Switch checked={transparent} onCheckedChange={setTransparent} />
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <Button className="flex-1" disabled={busy} onClick={() => void save()}>
            <Download /> {busy ? "Preparing" : `Download ${chosen.label}`}
          </Button>
          {format === "png" && (
            <Button variant="outline" disabled={busy} onClick={() => void copy()}>
              <Copy /> Copy picture
            </Button>
          )}
        </div>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </DialogContent>
    </Dialog>
  );
}

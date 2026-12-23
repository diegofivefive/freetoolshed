"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FilePlus,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
} from "lucide-react";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { downloadBlob, formatBytes, stripExtension } from "@/lib/download";
import { errorMessage } from "@/lib/pdf/errors";
import { displaySize, normalizeTurn, type Size } from "@/lib/pdf/geometry";
import { clickSelect, moveGroupBefore, nudgeGroup } from "@/lib/pdf/list";
import { outputName, plural } from "@/lib/pdf/names";
import {
  CAP_HEIGHT,
  pageNumberCenter,
  pageNumberText,
  watermarkLayout,
  type NumberFormat,
  type NumberPosition,
  type PageNumberOptions,
  type WatermarkOptions,
} from "@/lib/pdf/stamp-layout";
import { measureUnitWidth, SANS_STACK, textToImage } from "@/lib/pdf/text-image";
import type { PdfView } from "@/lib/pdf/view";
import { cn } from "@/lib/utils";
import { GRID_CLASS, SelectedMark, TILE_CLASS } from "../../_pdf/page-grid";
import { PageThumb } from "../../_pdf/page-thumb";
import { JobStatus, OpenFile, PDF_ACCEPT, PdfDrop, SignedWarning, STICKY_BAR, StickyAside, type SavedFile } from "../../_pdf/parts";
import { useJob } from "../../_pdf/use-job";
import { usePdf } from "../../_pdf/use-pdf";
import { useSortable } from "../../_pdf/use-sortable";
import { GUIDE } from "./content";

interface PageItem {
  id: string;
  view: PdfView;
  /** From 1, in its own file. */
  page: number;
  turn: number;
}

const POSITIONS: Record<NumberPosition, string> = {
  "bottom-center": "Bottom center",
  "bottom-right": "Bottom right",
  "bottom-left": "Bottom left",
  "top-center": "Top center",
  "top-right": "Top right",
  "top-left": "Top left",
};

const FORMATS: Record<NumberFormat, string> = {
  n: "1",
  "page-n": "Page 1",
  "n-of-total": "1 / 10",
  "page-n-of-total": "Page 1 of 10",
};

function pagesFrom(view: PdfView): PageItem[] {
  return view.boxes.map((_, i) => ({ id: `${view.id}-${i + 1}-${crypto.randomUUID()}`, view, page: i + 1, turn: 0 }));
}

function sizeOf(item: PageItem): Size {
  const box = item.view.boxes[item.page - 1];
  return displaySize({ ...box, rotate: normalizeTurn(box.rotate + item.turn) });
}

export function OrganizePdf() {
  const pdf = usePdf({ edit: true });
  return (
    <>
      <Workspace>
        {pdf.view ? (
          <OrganizeWorkspace key={pdf.view.id} view={pdf.view} onClose={pdf.close} />
        ) : (
          <PdfDrop opening={pdf.opening} problem={pdf.problem?.message} onFile={pdf.open} />
        )}
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function OrganizeWorkspace({ view, onClose }: { view: PdfView; onClose: () => void }) {
  const [history, setHistory] = useState(() => ({ past: [] as PageItem[][], items: pagesFrom(view), future: [] as PageItem[][] }));
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [numbersOn, setNumbersOn] = useState(false);
  const [numbers, setNumbers] = useState<PageNumberOptions>({
    position: "bottom-center",
    format: "n",
    start: 1,
    skip: 0,
    size: 11,
  });
  const [markOn, setMarkOn] = useState(false);
  const [mark, setMark] = useState<WatermarkOptions>({
    text: "DRAFT",
    opacity: 0.2,
    span: 0.6,
    direction: "diagonal",
    color: "#4b5563",
  });
  const [baseName, setBaseName] = useState(() => `${stripExtension(view.file.name)}-organized`);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const job = useJob<SavedFile>();
  const extraViews = useRef<Set<PdfView> | null>(new Set());
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const extras = new Set<PdfView>();
    extraViews.current = extras;
    return () => {
      extraViews.current = null;
      extras.forEach((extra) => extra.destroy());
    };
  }, []);

  const { items } = history;
  const isPicked = (item: PageItem) => selected.has(item.id);
  const pickedCount = items.filter(isPicked).length;

  const commit = (next: PageItem[]) => {
    job.reset();
    setHistory((h) => ({ past: [...h.past, h.items].slice(-100), items: next, future: [] }));
  };
  const undo = () => {
    job.reset();
    setHistory((h) =>
      h.past.length === 0 ? h : { past: h.past.slice(0, -1), items: h.past[h.past.length - 1], future: [h.items, ...h.future] },
    );
  };
  const redo = () => {
    job.reset();
    setHistory((h) =>
      h.future.length === 0 ? h : { past: [...h.past, h.items], items: h.future[0], future: h.future.slice(1) },
    );
  };

  const rotate = (which: (item: PageItem) => boolean, by: number) =>
    commit(items.map((item) => (which(item) ? { ...item, turn: normalizeTurn(item.turn + by) } : item)));
  const removePicked = () => {
    if (pickedCount === 0) return;
    commit(items.filter((item) => !isPicked(item)));
    setSelected(new Set());
  };
  const duplicate = () => {
    const copies = items.filter(isPicked).map((item) => ({ ...item, id: crypto.randomUUID() }));
    const last = items.findLastIndex(isPicked);
    commit([...items.slice(0, last + 1), ...copies, ...items.slice(last + 1)]);
    setSelected(new Set(copies.map((item) => item.id)));
  };

  const sort = useSortable({
    layout: "grid",
    label: (i) => (items[i] && isPicked(items[i]) && pickedCount > 1 ? plural(pickedCount, "page") : `Page ${i + 1}`),
    onDrop: (from, before) => {
      const group = items[from] && isPicked(items[from]);
      commit(moveGroupBefore(items, (item, i) => (group ? isPicked(item) : i === from), before));
    },
  });

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (event) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable], [role=slider], [role=listbox], [role=dialog]")) return;
      const command = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (command && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (command && key === "y") {
        event.preventDefault();
        redo();
      } else if (command && key === "a") {
        event.preventDefault();
        setSelected(new Set(items.map((item) => item.id)));
      } else if ((key === "delete" || key === "backspace") && pickedCount > 0) {
        event.preventDefault();
        removePicked();
      } else if (key === "escape" && pickedCount > 0) {
        setSelected(new Set());
      }
    };
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const addPdf = async (file: File) => {
    setAdding(true);
    setAddError(null);
    try {
      const { openPdf } = await import("@/lib/pdf/view");
      const extra = await openPdf(file, { edit: true });
      if (!extraViews.current) {
        extra.destroy();
        return;
      }
      extraViews.current.add(extra);
      const added = pagesFrom(extra);
      job.reset();
      setHistory((h) => {
        const last = h.items.findLastIndex((item) => selected.has(item.id));
        const at = last === -1 ? h.items.length : last + 1;
        return { past: [...h.past, h.items], items: [...h.items.slice(0, at), ...added, ...h.items.slice(at)], future: [] };
      });
      setSelected(new Set(added.map((item) => item.id)));
    } catch (error) {
      setAddError(errorMessage(error, `${file.name} couldn't be added. Try again.`));
    } finally {
      setAdding(false);
    }
  };

  const changeNumbers = (patch: Partial<PageNumberOptions>) => {
    job.reset();
    setNumbers((current) => ({ ...current, ...patch }));
  };
  const changeMark = (patch: Partial<WatermarkOptions>) => {
    job.reset();
    setMark((current) => ({ ...current, ...patch }));
  };

  const save = () =>
    job.run(
      "Reading the file",
      async (report) => {
        const [{ assemblePages, copyTitle }, { openForEditing, saveDocument, pdfBlob }, { stampPages, TextStamper }] =
          await Promise.all([import("@/lib/pdf/assemble"), import("@/lib/pdf/document"), import("@/lib/pdf/stamp")]);
        const used = [...new Set(items.map((item) => item.view))];
        const sources = [];
        for (const one of used) sources.push(await openForEditing(one.file));
        const { doc, pages } = await assemblePages(
          sources,
          items.map((item) => ({ source: used.indexOf(item.view), page: item.page, turn: item.turn })),
          (done, all) => report(done / all, "Arranging pages"),
        );
        if (used.length === 1) copyTitle(sources[0], doc);
        if (numbersOn || markOn) {
          report(undefined, "Adding text");
          await stampPages(pages, new TextStamper(doc, textToImage), {
            numbers: numbersOn ? numbers : undefined,
            watermark: markOn ? mark : undefined,
          });
        }
        report(undefined, "Saving");
        const blob = pdfBlob(await saveDocument(doc));
        const name = outputName(baseName, "organized");
        const again = () => downloadBlob(blob, name);
        again();
        return { name, detail: `${plural(items.length, "page")}, ${formatBytes(blob.size)}`, again };
      },
      "The PDF couldn't be written. Open the original in a PDF viewer, print it to a new PDF and try that copy.",
    );

  const markText = mark.text.trim();
  const markWidth = markOn && markText ? measureUnitWidth(markText) : 0;

  const overlay = (item: PageItem, index: number) => {
    const label = numbersOn ? pageNumberText(index, items.length, numbers) : null;
    if (!label && !markWidth) return null;
    const page = sizeOf(item);
    const layout = markWidth ? watermarkLayout(page, markWidth, mark) : null;
    const spot = label ? pageNumberCenter(page, measureUnitWidth(label) * numbers.size, numbers) : null;
    const center = { x: page.width / 2, y: page.height / 2 };
    return (
      <svg viewBox={`0 0 ${page.width} ${page.height}`} className="absolute inset-0 size-full" aria-hidden="true">
        {layout && (
          <text
            x={center.x}
            y={center.y + (layout.size * CAP_HEIGHT) / 2}
            transform={`rotate(${-layout.tilt} ${center.x} ${center.y})`}
            textAnchor="middle"
            fontFamily={SANS_STACK}
            fontSize={layout.size}
            fill={mark.color}
            opacity={mark.opacity}
          >
            {markText}
          </text>
        )}
        {spot && (
          <text
            x={spot.x}
            y={spot.y + (numbers.size * CAP_HEIGHT) / 2}
            textAnchor="middle"
            fontFamily={SANS_STACK}
            fontSize={numbers.size}
            fill="#222222"
          >
            {label}
          </text>
        )}
      </svg>
    );
  };

  const none = pickedCount === 0;

  return (
    <>
      <WorkspaceBar>
        <OpenFile view={view} dirty={history.past.length > 0} onClose={onClose} />
        <Button type="button" variant="outline" disabled={adding} onClick={() => picker.current?.click()}>
          <FilePlus /> {adding ? "Adding" : "Add PDF"}
        </Button>
        <input
          ref={picker}
          type="file"
          accept={PDF_ACCEPT}
          className="hidden"
          aria-label="Add pages from another PDF"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void addPdf(file);
          }}
        />
      </WorkspaceBar>
      <WorkspaceBar className={cn(STICKY_BAR, "gap-1")}>
        <Button type="button" variant="ghost" size="icon" aria-label="Undo" title="Undo" disabled={history.past.length === 0} onClick={undo}>
          <Undo2 />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Redo" title="Redo" disabled={history.future.length === 0} onClick={redo}>
          <Redo2 />
        </Button>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
        <Button type="button" variant="ghost" size="icon" aria-label="Rotate left" title="Rotate left" disabled={none} onClick={() => rotate(isPicked, -90)}>
          <RotateCcw />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Rotate right" title="Rotate right" disabled={none} onClick={() => rotate(isPicked, 90)}>
          <RotateCw />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Move earlier" title="Move earlier" disabled={none} onClick={() => commit(nudgeGroup(items, isPicked, -1))}>
          <ArrowLeft />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Move later" title="Move later" disabled={none} onClick={() => commit(nudgeGroup(items, isPicked, 1))}>
          <ArrowRight />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Duplicate" title="Duplicate" disabled={none} onClick={duplicate}>
          <Copy />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Delete" title="Delete" disabled={none} onClick={removePicked}>
          <Trash2 />
        </Button>
        <span className="px-1 text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {none ? plural(items.length, "page") : `${pickedCount} selected`}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSelected(none ? new Set(items.map((item) => item.id)) : new Set())}
        >
          {none ? "Select all" : "Clear"}
        </Button>
        <Button type="button" className="ml-auto" onClick={save} disabled={job.busy || items.length === 0}>
          <Download /> {job.busy ? "Saving" : "Download PDF"}
        </Button>
      </WorkspaceBar>
      <WorkspaceSplit
        aside={
          <StickyAside>
            <section className="space-y-4" aria-label="Page numbers">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="numbers-on" className="text-sm font-medium">
                  Page numbers
                </label>
                <Switch
                  id="numbers-on"
                  checked={numbersOn}
                  onCheckedChange={(on) => {
                    job.reset();
                    setNumbersOn(on);
                  }}
                />
              </div>
              {numbersOn && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Position" className="col-span-2">
                    <Select items={POSITIONS} value={numbers.position} onValueChange={(v) => v && changeNumbers({ position: v })}>
                      <SelectTrigger className="w-full" aria-label="Page number position">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(POSITIONS) as NumberPosition[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {POSITIONS[key]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Format" className="col-span-2">
                    <Select items={FORMATS} value={numbers.format} onValueChange={(v) => v && changeNumbers({ format: v })}>
                      <SelectTrigger className="w-full" aria-label="Page number format">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(FORMATS) as NumberFormat[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {FORMATS[key]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Start at" htmlFor="numbers-start">
                    <Input
                      id="numbers-start"
                      type="number"
                      min={0}
                      value={numbers.start}
                      onChange={(e) => changeNumbers({ start: Math.max(0, Math.floor(e.target.valueAsNumber) || 0) })}
                    />
                  </Field>
                  <Field label="Pages to skip" htmlFor="numbers-skip">
                    <Input
                      id="numbers-skip"
                      type="number"
                      min={0}
                      value={numbers.skip}
                      onChange={(e) => changeNumbers({ skip: Math.max(0, Math.floor(e.target.valueAsNumber) || 0) })}
                    />
                  </Field>
                  <Field label="Text size" value={`${numbers.size} pt`} className="col-span-2">
                    <Slider
                      aria-label="Page number text size"
                      min={7}
                      max={24}
                      value={numbers.size}
                      onValueChange={(size) => changeNumbers({ size })}
                    />
                  </Field>
                </div>
              )}
            </section>

            <section className="space-y-4 border-t border-border pt-5" aria-label="Watermark">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="mark-on" className="text-sm font-medium">
                  Watermark
                </label>
                <Switch
                  id="mark-on"
                  checked={markOn}
                  onCheckedChange={(on) => {
                    job.reset();
                    setMarkOn(on);
                  }}
                />
              </div>
              {markOn && (
                <>
                  <div className="flex items-end gap-2">
                    <Field label="Text" htmlFor="mark-text" className="flex-1">
                      <Input
                        id="mark-text"
                        value={mark.text}
                        maxLength={80}
                        onChange={(e) => changeMark({ text: e.target.value })}
                      />
                    </Field>
                    <input
                      type="color"
                      aria-label="Watermark color"
                      value={mark.color}
                      onChange={(e) => changeMark({ color: e.target.value })}
                      className="h-8 w-10 cursor-pointer rounded-lg border border-input bg-transparent p-1"
                    />
                  </div>
                  <Segmented
                    label="Watermark direction"
                    value={mark.direction}
                    onValueChange={(direction) => changeMark({ direction })}
                    options={[
                      { value: "diagonal", label: "Diagonal" },
                      { value: "horizontal", label: "Horizontal" },
                    ]}
                    className="flex w-full"
                  />
                  <Field label="Size" value={`${Math.round(mark.span * 100)}%`}>
                    <Slider
                      aria-label="Watermark size"
                      min={15}
                      max={95}
                      value={Math.round(mark.span * 100)}
                      onValueChange={(v) => changeMark({ span: v / 100 })}
                    />
                  </Field>
                  <Field label="Strength" value={`${Math.round(mark.opacity * 100)}%`}>
                    <Slider
                      aria-label="Watermark strength"
                      min={5}
                      max={100}
                      value={Math.round(mark.opacity * 100)}
                      onValueChange={(v) => changeMark({ opacity: v / 100 })}
                    />
                  </Field>
                </>
              )}
            </section>

            <Field label="File name" htmlFor="organize-name" className="border-t border-border pt-5">
              <Input
                id="organize-name"
                value={baseName}
                onChange={(e) => {
                  job.reset();
                  setBaseName(e.target.value);
                }}
              />
            </Field>
            <SignedWarning show={items.some((item) => item.view.signed)} />
            <JobStatus {...job} />
          </StickyAside>
        }
      >
        {addError && (
          <Notice tone="error" className="mb-3">
            {addError}
          </Notice>
        )}
        {items.length === 0 ? (
          <Notice action={<Button type="button" variant="outline" size="sm" onClick={undo}>Undo</Button>}>
            Every page has been deleted. Undo to bring them back, or add another PDF.
          </Notice>
        ) : (
          <div data-sort-list className={GRID_CLASS}>
            {items.map((item, i) => {
              const picked = isPicked(item);
              const side = sort.dropSide(i, items.length);
              return (
                <div
                  key={item.id}
                  {...sort.itemProps(i)}
                  className={cn(
                    "relative",
                    sort.drag && (sort.drag.from === i || (picked && isPicked(items[sort.drag.from]))) && "opacity-40",
                    side && "before:absolute before:inset-y-0 before:z-10 before:w-1 before:rounded-full before:bg-brand before:content-['']",
                    side === "before" && "before:-left-2",
                    side === "after" && "before:-right-2",
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={picked}
                    aria-label={`Page ${i + 1}`}
                    onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                    onClick={(e) => {
                      setSelected(clickSelect(items.map((it) => it.id), selected, i, anchor, e.shiftKey));
                      setAnchor(i);
                    }}
                    className={cn(TILE_CLASS, picked && "border-brand bg-brand/10 hover:border-brand")}
                  >
                    <SelectedMark selected={picked} />
                    <PageThumb view={item.view} page={item.page} turn={item.turn} size={sizeOf(item)}>
                      {overlay(item, i)}
                    </PageThumb>
                    <span
                      data-drag-handle
                      className="flex min-h-5 touch-none items-center justify-center tabular-nums"
                    >
                      {i + 1}
                    </span>
                  </button>
                  <Button
                    type="button"
                    data-no-drag
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Rotate page ${i + 1} right`}
                    className="absolute top-2.5 right-2.5 z-10 dark:bg-card"
                    onClick={() => rotate((it) => it.id === item.id, 90)}
                  >
                    <RotateCw />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </WorkspaceSplit>
    </>
  );
}

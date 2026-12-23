"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  PenLine,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadBlob, formatBytes, stripExtension } from "@/lib/download";
import { displaySize, fitInside } from "@/lib/pdf/geometry";
import { plural } from "@/lib/pdf/names";
import { allPages } from "@/lib/pdf/ranges";
import { clampToPage, type MarkShape, type SignItem } from "@/lib/pdf/sign-items";
import { textToImage } from "@/lib/pdf/text-image";
import type { PdfView } from "@/lib/pdf/view";
import { JobStatus, OpenFile, PdfDrop, SignedWarning, type SavedFile } from "../../_pdf/parts";
import { useJob } from "../../_pdf/use-job";
import { usePdf } from "../../_pdf/use-pdf";
import { GUIDE } from "./content";
import { SignPage, sizeOnPage } from "./sign-page";
import { SignatureDialog } from "./signature-dialog";
import { loadSaved, storeSaved, type Signature, type SignatureImage } from "./signatures";

const COLORS = [
  { value: "#111827", label: "Black" },
  { value: "#1d3fbb", label: "Blue" },
  { value: "#be123c", label: "Red" },
];

const VISUAL_ONLY =
  "Signing here puts a picture of your signature on the page. It doesn't create a certificate-based digital signature.";

export function SignPdf() {
  const pdf = usePdf({ edit: true });
  const [signatures, setSignatures] = useState<Signature[]>(loadSaved);
  return (
    <>
      <Workspace>
        {pdf.view ? (
          <SignWorkspace
            key={pdf.view.id}
            view={pdf.view}
            onClose={pdf.close}
            signatures={signatures}
            setSignatures={setSignatures}
          />
        ) : (
          <PdfDrop opening={pdf.opening} problem={pdf.problem?.message} onFile={pdf.open}>
            <p className="text-center text-sm text-muted-foreground">{VISUAL_ONLY}</p>
          </PdfDrop>
        )}
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

type NewItem =
  | { kind: "image"; src: string; width: number; height: number }
  | { kind: "text"; text: string }
  | { kind: "mark"; mark: MarkShape };

const pageElements = () => Array.from(document.querySelectorAll<HTMLElement>("[data-sign-page]"));

function SignWorkspace({
  view,
  onClose,
  signatures,
  setSignatures,
}: {
  view: PdfView;
  onClose: () => void;
  signatures: Signature[];
  setSignatures: (signatures: Signature[]) => void;
}) {
  const [items, setItems] = useState<SignItem[]>([]);
  const [past, setPast] = useState<SignItem[][]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [current, setCurrent] = useState(1);
  const [style, setStyle] = useState({ color: COLORS[0].value, size: 12 });
  const [storeFailed, setStoreFailed] = useState(false);
  const textInput = useRef<HTMLInputElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const endDrag = useRef<(() => void) | null>(null);
  const job = useJob<SavedFile>();

  useEffect(() => () => endDrag.current?.(), []);

  // Keeps "Page 2 of 5" right while scrolling.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const middle = innerHeight / 2;
      const nearest = pageElements()
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return { page: Number(el.dataset.signPage), distance: Math.max(rect.top - middle, middle - rect.bottom, 0) };
        })
        .reduce((best, next) => (next.distance < best.distance ? next : best), { page: 1, distance: Infinity });
      setCurrent(nearest.page);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const pageSize = (page: number) => displaySize(view.boxes[page - 1]);
  const remember = () => {
    job.reset();
    setPast((p) => [...p, items].slice(-100));
  };
  const patch = (id: string, change: (item: SignItem) => SignItem) =>
    setItems((all) => all.map((item) => (item.id === id ? change(item) : item)));
  const keepOnPage = (item: SignItem): SignItem => ({
    ...item,
    ...clampToPage(item.x, item.y, sizeOnPage(item), pageSize(item.page)),
  });

  /** Put a new item in the middle of the part of the page that is on screen. */
  const place = (what: NewItem) => {
    const top = Math.max(0, bars.current?.getBoundingClientRect().bottom ?? 0);
    const shown = pageElements()
      .map((el) => {
        const rect = el.getBoundingClientRect();
        const from = Math.max(rect.top, top);
        const to = Math.min(rect.bottom, innerHeight);
        return { el, rect, middle: (from + to) / 2, height: to - from };
      })
      .reduce((best, next) => (next.height > best.height ? next : best));
    const page = Number(shown.el.dataset.signPage);
    const size = pageSize(page);
    const visible = shown.height > 0 ? (shown.middle - shown.rect.top) / shown.rect.height : 0.5;
    const base = { id: crypto.randomUUID(), page, x: 0, y: 0 };
    let item: SignItem;
    if (what.kind === "image") {
      const box = fitInside(what, { width: Math.min(180, size.width * 0.5), height: Math.min(60, size.height * 0.3) });
      item = { ...base, kind: "image", src: what.src, ...box };
    } else if (what.kind === "mark") {
      item = { ...base, kind: "mark", mark: what.mark, width: 14, height: 14, color: style.color };
    } else {
      item = { ...base, kind: "text", text: what.text, ...style };
    }
    const box = sizeOnPage(item);
    const middle = clampToPage(size.width / 2 - box.width / 2, size.height * visible - box.height / 2, box, size);
    // Items added one after another go below each other instead of on top.
    const others = items.filter((other) => other.page === page).map((other) => ({ ...other, ...sizeOnPage(other) }));
    let spot = middle;
    for (let i = 0; i <= others.length; i++) {
      const hit = others.find(
        (o) =>
          spot.x < o.x + o.width && o.x < spot.x + box.width && spot.y < o.y + o.height && o.y < spot.y + box.height,
      );
      if (!hit) break;
      const y = hit.y + hit.height + 6;
      if (y + box.height > size.height) {
        spot = clampToPage(middle.x + 12, middle.y + 12, box, size);
        break;
      }
      spot = { x: spot.x, y };
    }
    // The text field has to exist before it can take focus, and phones only open
    // their keyboard when that happens within the tap.
    flushSync(() => {
      remember();
      setItems([...items, { ...item, ...spot }]);
      setSelected(item.id);
    });
    if (item.kind === "text") textInput.current?.focus({ preventScroll: true });
  };

  const addSignature = (image: SignatureImage, keep: boolean) => {
    const next = [...signatures, { ...image, id: crypto.randomUUID(), saved: keep }];
    setSignatures(next);
    setStoreFailed(keep && !storeSaved(next));
    place({ kind: "image", ...image });
  };
  const forgetSignature = (id: string) => {
    const next = signatures.filter((s) => s.id !== id);
    setSignatures(next);
    storeSaved(next);
  };

  const undo = () => {
    // Focusing a field saves a step even when nothing was changed after it.
    const last = past.findLastIndex((step) => step !== items);
    if (last === -1) return;
    job.reset();
    setItems(past[last]);
    setPast(past.slice(0, last));
  };
  const remove = (id: string) => {
    remember();
    setItems(items.filter((item) => item.id !== id));
    setSelected(null);
  };

  const grab = (event: PointerEvent<HTMLElement>, item: SignItem, resize: boolean) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.stopPropagation();
    setSelected(item.id);
    const start = { x: event.clientX, y: event.clientY };
    const holder = event.currentTarget.closest<HTMLElement>("[data-sign-page]");
    if (!holder) return;
    const rect = holder.getBoundingClientRect();
    const scale = rect.width / pageSize(item.page).width;
    const box = sizeOnPage(item);
    const offset = { x: (start.x - rect.left) / scale - item.x, y: (start.y - rect.top) / scale - item.y };
    let moved = false;

    const move = (e: globalThis.PointerEvent) => {
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 3) return;
      if (!moved) {
        moved = true;
        remember();
      }
      if (resize) {
        const page = pageSize(item.page);
        const wanted = Math.max(
          (box.width + (e.clientX - start.x) / scale) / box.width,
          (box.height + (e.clientY - start.y) / scale) / box.height,
        );
        const limit = Math.min((page.width - item.x) / box.width, (page.height - item.y) / box.height);
        const factor = Math.max(6 / Math.max(box.width, box.height), Math.min(wanted, Math.max(limit, 0.1)));
        patch(item.id, () =>
          item.kind === "text"
            ? { ...item, size: Math.max(4, Math.round(item.size * factor * 2) / 2) }
            : { ...item, width: item.width * factor, height: item.height * factor },
        );
        return;
      }
      const target =
        pageElements().find((el) => {
          const r = el.getBoundingClientRect();
          return e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right;
        }) ?? pageElements().find((el) => Number(el.dataset.signPage) === item.page);
      if (!target) return;
      const page = Number(target.dataset.signPage);
      const r = target.getBoundingClientRect();
      const k = r.width / pageSize(page).width;
      patch(item.id, (now) =>
        keepOnPage({ ...now, page, x: (e.clientX - r.left) / k - offset.x, y: (e.clientY - r.top) / k - offset.y }),
      );
    };
    const end = () => {
      endDrag.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    endDrag.current?.();
    endDrag.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const itemKey = (event: KeyboardEvent<HTMLElement>, item: SignItem) => {
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const by = moves[event.key];
    if (by) {
      event.preventDefault();
      if (!event.repeat) remember();
      patch(item.id, (now) => keepOnPage({ ...now, x: now.x + by[0], y: now.y + by[1] }));
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(item.id);
    } else if (event.key === "Escape") {
      event.currentTarget.blur();
      setSelected(null);
    } else if (event.key === "Enter" && item.kind === "text") {
      event.preventDefault();
      textInput.current?.focus({ preventScroll: true });
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      undo();
    }
  };

  const goTo = (page: number) => {
    const element = pageElements().find((el) => Number(el.dataset.signPage) === page);
    if (!element) return;
    const covered = (bars.current?.offsetHeight ?? 0) + 56 + 12;
    window.scrollTo({ top: element.getBoundingClientRect().top + scrollY - covered, behavior: "smooth" });
  };

  const everyPage = (item: SignItem) => {
    remember();
    const copies = allPages(view.pageCount)
      .filter((page) => page !== item.page)
      .map((page) => keepOnPage({ ...item, id: crypto.randomUUID(), page }));
    setItems([...items, ...copies]);
  };

  const active = items.find((item) => item.id === selected) ?? null;
  const written = items.filter((item) => item.kind !== "text" || item.text.trim());

  const save = () =>
    job.run(
      "Writing the PDF",
      async () => {
        const [{ applySignItems }, { openForEditing, saveDocument, pdfBlob }] = await Promise.all([
          import("@/lib/pdf/sign"),
          import("@/lib/pdf/document"),
        ]);
        const doc = await openForEditing(view.file);
        await applySignItems(doc, written, textToImage);
        const blob = pdfBlob(await saveDocument(doc));
        const name = `${stripExtension(view.file.name)}-signed.pdf`;
        const again = () => downloadBlob(blob, name);
        again();
        return { name, detail: `${plural(view.pageCount, "page")}, ${formatBytes(blob.size)}`, again };
      },
      "The signed PDF couldn't be written. Open the original in a PDF viewer, print it to a new PDF and sign that copy.",
    );

  const setColor = (color: string) => {
    setStyle((s) => ({ ...s, color }));
    if (active && active.kind !== "image") {
      remember();
      patch(active.id, (item) => (item.kind === "image" ? item : { ...item, color }));
    }
  };

  return (
    <>
      <WorkspaceBar>
        <OpenFile view={view} dirty={items.length > 0} onClose={onClose} />
      </WorkspaceBar>
      <div ref={bars} className="sticky top-14 z-20 border-b border-border bg-card shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2">
          <Button type="button" variant={signatures.length === 0 ? "default" : "outline"} onClick={() => setMaking(true)}>
            <PenLine /> {signatures.length === 0 ? "Signature" : "New signature"}
          </Button>
          <Button type="button" variant="outline" onClick={() => place({ kind: "text", text: "" })}>
            <Type /> <span className="max-sm:sr-only">Text</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => place({ kind: "text", text: new Date().toLocaleDateString() })}
          >
            <Calendar /> <span className="max-sm:sr-only">Date</span>
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Add a check mark" title="Check mark" onClick={() => place({ kind: "mark", mark: "check" })}>
            <Check />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Add a cross" title="Cross" onClick={() => place({ kind: "mark", mark: "cross" })}>
            <X />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Undo" title="Undo" disabled={past.length === 0} onClick={undo}>
            <Undo2 />
          </Button>
          <div className="ml-auto flex items-center">
            <span className="px-1 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
              Page {current} of {view.pageCount}
            </span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous page" disabled={current <= 1} onClick={() => goTo(current - 1)}>
              <ChevronUp />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Next page" disabled={current >= view.pageCount} onClick={() => goTo(current + 1)}>
              <ChevronDown />
            </Button>
          </div>
        <Button type="button" onClick={save} disabled={job.busy || written.length === 0}>
          <Download /> {job.busy ? "Saving" : "Download PDF"}
        </Button>
        </div>

        {signatures.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-border px-3 py-2">
            <span className="shrink-0 text-sm text-muted-foreground">Place</span>
            {signatures.map((signature, i) => (
              <span key={signature.id} className="relative shrink-0">
                <button
                  type="button"
                  aria-label={`Place signature ${i + 1}`}
                  onClick={() => place({ kind: "image", src: signature.src, width: signature.width, height: signature.height })}
                  className="flex h-10 w-28 items-center justify-center rounded-lg border border-input bg-white p-1 pr-6 outline-none hover:border-brand focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={signature.src} alt="" className="max-h-full max-w-full" />
                </button>
                <button
                  type="button"
                  aria-label={signature.saved ? `Remove signature ${i + 1} from this browser` : `Remove signature ${i + 1}`}
                  title={signature.saved ? "Remove from this browser" : "Remove"}
                  onClick={() => forgetSignature(signature.id)}
                  className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded text-neutral-600 outline-none hover:bg-neutral-200 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {active && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
            {active.kind === "text" && (
              <>
                <Input
                  ref={textInput}
                  aria-label="Text"
                  placeholder="Type your text"
                  value={active.text}
                  onFocus={remember}
                  onChange={(e) => {
                    const text = e.target.value;
                    job.reset();
                    patch(active.id, (item) => (item.kind === "text" ? keepOnPage({ ...item, text }) : item));
                  }}
                  className="w-full sm:w-64"
                />
                <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  Size
                  <Input
                    type="number"
                    min={4}
                    max={144}
                    value={active.size}
                    onFocus={remember}
                    onChange={(e) => {
                      const size = Math.min(144, Math.max(4, e.target.valueAsNumber || 12));
                      job.reset();
                      setStyle((s) => ({ ...s, size }));
                      patch(active.id, (item) => (item.kind === "text" ? keepOnPage({ ...item, size }) : item));
                    }}
                    className="w-18"
                  />
                </label>
              </>
            )}
            {active.kind !== "image" && (
              <div role="group" aria-label="Color" className="flex gap-1.5 px-1">
                {COLORS.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    aria-label={color.label}
                    title={color.label}
                    aria-pressed={active.color === color.value}
                    onClick={() => setColor(color.value)}
                    className="size-6 rounded-full border-2 border-card ring-1 ring-input outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-2 aria-pressed:ring-brand"
                    style={{ backgroundColor: color.value }}
                  />
                ))}
              </div>
            )}
            {active.kind === "image" && <span className="text-sm text-muted-foreground">Drag to move, pull the handle to resize</span>}
            <div className="ml-auto flex items-center gap-1">
              {view.pageCount > 1 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => everyPage(active)}>
                  <Copy /> Every page
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => remove(active.id)}>
                <Trash2 /> Delete
              </Button>
            </div>
          </div>
        )}
        {(job.progress || job.error || job.result) && (
          <div className="border-t border-border px-3 py-2">
            <JobStatus {...job} />
          </div>
        )}
      </div>

      <div className="space-y-4 bg-muted/40 p-3 sm:p-5">
        {storeFailed && (
          <Notice tone="warning">
            This browser didn&apos;t allow the signature to be saved. You can still use it until you leave the page.
          </Notice>
        )}
        <SignedWarning show={view.signed} />
        <p className="text-center text-sm text-muted-foreground">{VISUAL_ONLY}</p>
        {allPages(view.pageCount).map((page) => (
          <SignPage
            key={page}
            view={view}
            page={page}
            items={items.filter((item) => item.page === page)}
            selected={selected}
            onGrab={grab}
            onItemKey={itemKey}
            onSelect={setSelected}
            onEditText={() => textInput.current?.focus({ preventScroll: true })}
          />
        ))}
      </div>
      <SignatureDialog open={making} onOpenChange={setMaking} onCreate={addSignature} />
    </>
  );
}

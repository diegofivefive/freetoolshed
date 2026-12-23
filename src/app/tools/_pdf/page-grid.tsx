"use client";

import { useRef, type ReactNode } from "react";
import { Check } from "lucide-react";
import { displaySize } from "@/lib/pdf/geometry";
import { clickSelect } from "@/lib/pdf/list";
import { allPages } from "@/lib/pdf/ranges";
import type { PdfView } from "@/lib/pdf/view";
import { cn } from "@/lib/utils";
import { PageThumb } from "./page-thumb";

export const GRID_CLASS = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]";

export const TILE_CLASS =
  "group relative flex w-full flex-col gap-1.5 rounded-xl border border-transparent bg-muted/60 p-2 text-sm outline-none transition-colors hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50";

export function SelectedMark({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-3 left-3 z-10 flex size-5 items-center justify-center rounded-md border shadow-sm",
        selected ? "border-brand bg-brand text-brand-foreground" : "border-neutral-400 bg-white/90 text-transparent",
      )}
    >
      <Check className="size-3.5" />
    </span>
  );
}

interface PageGridProps {
  view: PdfView;
  /** With onSelect: page numbers that are picked. */
  selected?: ReadonlySet<number>;
  onSelect?: (pages: Set<number>) => void;
  /** Instead of selecting. */
  onPageClick?: (page: number) => void;
  pageLabel?: (page: number) => string;
  /** Shown under the page number. */
  note?: (page: number) => ReactNode;
  tileClass?: (page: number) => string | undefined;
}

/** All pages of a document as buttons. Shift-click picks everything in between. */
export function PageGrid({ view, selected, onSelect, onPageClick, pageLabel, note, tileClass }: PageGridProps) {
  const anchor = useRef<number | null>(null);
  const pages = allPages(view.pageCount);

  const click = (page: number, shift: boolean) => {
    if (onPageClick) {
      onPageClick(page);
      return;
    }
    if (!onSelect || !selected) return;
    const ids = pages.map(String);
    const next = clickSelect(ids, new Set([...selected].map(String)), page - 1, anchor.current, shift);
    anchor.current = page - 1;
    onSelect(new Set([...next].map(Number)));
  };

  return (
    <div className={GRID_CLASS}>
      {pages.map((page) => {
        const on = selected?.has(page) ?? false;
        const box = view.boxes[page - 1];
        return (
          <button
            key={page}
            type="button"
            aria-pressed={selected ? on : undefined}
            aria-label={pageLabel?.(page) ?? `Page ${page}`}
            // Shift-clicking would otherwise select text on the page.
            onMouseDown={(e) => e.shiftKey && e.preventDefault()}
            onClick={(e) => click(page, e.shiftKey)}
            className={cn(TILE_CLASS, on && "border-brand bg-brand/10 hover:border-brand", tileClass?.(page))}
          >
            {selected && <SelectedMark selected={on} />}
            <PageThumb view={view} page={page} size={box && displaySize(box)} />
            <span className="flex min-h-5 items-center justify-center gap-1.5 tabular-nums">
              {page}
              {note?.(page)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

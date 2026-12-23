"use client";

import type { PointerEvent } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ReorderProps {
  /** Unique id, used to keep focus on the control after a move. */
  id: string;
  index: number;
  count: number;
  /** What moves, e.g. "line item 2". */
  label: string;
  onMove: (from: number, to: number) => void;
}

/**
 * Update the page at once, then focus. Waiting for the next frame would drop
 * keys typed while the preview is being drawn.
 */
export function updateThenFocus(update: () => void, id: string) {
  flushSync(update);
  document.getElementById(id)?.focus();
}

/**
 * Drag handle. The row must have data-reorder-item and be a direct child of its
 * list. Arrow keys move the row too.
 */
export function ReorderHandle({ id, index, count, label, onMove }: ReorderProps) {
  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const row = event.currentTarget.closest<HTMLElement>("[data-reorder-item]");
    const list = row?.parentElement;
    if (!row || !list) return;
    const rows = () => [...list.children].filter((el): el is HTMLElement => el instanceof HTMLElement && "reorderItem" in el.dataset);
    let current = index;
    row.dataset.dragging = "true";
    const move = (e: globalThis.PointerEvent) => {
      const all = rows();
      // Wait for the previous move to reach the page.
      if (all.indexOf(row) !== current) return;
      const middle = (el: HTMLElement) => {
        const box = el.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      const previous = all[current - 1];
      const next = all[current + 1];
      let target = current;
      if (previous && e.clientY < middle(previous)) target = current - 1;
      else if (next && e.clientY > middle(next)) target = current + 1;
      if (target !== current) {
        onMove(current, target);
        current = target;
      }
    };
    const stop = () => {
      delete row.dataset.dragging;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  return (
    <button
      id={id}
      type="button"
      aria-label={`Move ${label}. Drag, or press the up and down arrow keys.`}
      title="Drag to reorder"
      disabled={count < 2}
      onPointerDown={start}
      onKeyDown={(e) => {
        const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        const target = index + step;
        if (target < 0 || target >= count) return;
        updateThenFocus(() => onMove(index, target), id);
      }}
      className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing disabled:cursor-default disabled:opacity-30"
    >
      <GripVertical className="size-4" aria-hidden="true" />
    </button>
  );
}

export function MoveButtons({ id, index, count, label, onMove }: ReorderProps) {
  return (
    <div className="flex">
      {([-1, 1] as const).map((step) => {
        const Icon = step < 0 ? ChevronUp : ChevronDown;
        const target = index + step;
        const buttonId = `${id}${step < 0 ? "-up" : "-down"}`;
        return (
          <Button
            key={step}
            id={buttonId}
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Move ${label} ${step < 0 ? "up" : "down"}`}
            disabled={target < 0 || target >= count}
            onClick={() => {
              updateThenFocus(() => onMove(index, target), buttonId);
            }}
          >
            <Icon />
          </Button>
        );
      })}
    </div>
  );
}

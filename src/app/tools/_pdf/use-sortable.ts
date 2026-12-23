"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

interface SortableOptions {
  /** "list" drops above or below an item, "grid" to its left or right. */
  layout: "list" | "grid";
  /** Text that follows the pointer. */
  label: (index: number) => string;
  /** Put the item before the one now at `before`; the list's length means the end. */
  onDrop: (from: number, before: number) => void;
}

const START_DISTANCE = 6;
const EDGE = 90;

/**
 * Pointer-based reordering. Put data-sort-list on the container, itemProps on
 * each item, and data-drag-handle on the part that works with touch.
 */
export function useSortable({ layout, label, onDrop }: SortableOptions) {
  const [drag, setDrag] = useState<{ from: number; before: number } | null>(null);
  const latest = useRef({ label, onDrop });
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    latest.current = { label, onDrop };
  });
  useEffect(() => () => stop.current?.(), []);

  const start = (event: ReactPointerEvent<HTMLElement>, from: number) => {
    const target = event.target as HTMLElement;
    if (event.button !== 0 || !event.isPrimary) return;
    if (event.pointerType === "touch" && !target.closest("[data-drag-handle]")) return;
    if (target.closest("input, textarea, select, [data-no-drag]")) return;
    const list = event.currentTarget.closest("[data-sort-list]");
    if (!list) return;

    const origin = { x: event.clientX, y: event.clientY };
    let pointer = origin;
    let before = from;
    let ghost: HTMLElement | null = null;
    let frame = 0;

    const locate = () => {
      const item = document
        .elementsFromPoint(pointer.x, pointer.y)
        .map((el) => el.closest<HTMLElement>("[data-sort-index]"))
        .find((el) => el && list.contains(el));
      if (!item) return;
      const rect = item.getBoundingClientRect();
      const after =
        layout === "grid" ? pointer.x > rect.left + rect.width / 2 : pointer.y > rect.top + rect.height / 2;
      const next = Number(item.dataset.sortIndex) + (after ? 1 : 0);
      if (next !== before) {
        before = next;
        setDrag({ from, before });
      }
    };

    const scroll = () => {
      const speed =
        pointer.y < EDGE ? -(EDGE - pointer.y) / 6 : pointer.y > innerHeight - EDGE ? (pointer.y - innerHeight + EDGE) / 6 : 0;
      if (speed !== 0) {
        window.scrollBy({ top: speed, behavior: "instant" });
        locate();
      }
      frame = requestAnimationFrame(scroll);
    };

    const move = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
      if (!ghost) {
        if (Math.hypot(pointer.x - origin.x, pointer.y - origin.y) < START_DISTANCE) return;
        ghost = document.createElement("div");
        ghost.className =
          "pointer-events-none fixed top-0 left-0 z-50 max-w-60 truncate rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-lg";
        ghost.textContent = latest.current.label(from);
        document.body.append(ghost);
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
        setDrag({ from, before });
        frame = requestAnimationFrame(scroll);
      }
      e.preventDefault();
      ghost.style.transform = `translate(${pointer.x + 14}px, ${pointer.y + 14}px)`;
      locate();
    };

    const finish = (drop: boolean) => {
      stop.current = null;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      if (!ghost) return;
      ghost.remove();
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      setDrag(null);
      // The click that ends a drag must not also select the item.
      const swallow = (e: MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      if (drop && before !== from && before !== from + 1) latest.current.onDrop(from, before);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        finish(false);
      }
    };

    stop.current?.();
    stop.current = cancel;
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  };

  return {
    drag,
    itemProps: (index: number) => ({
      "data-sort-index": index,
      onPointerDown: (event: ReactPointerEvent<HTMLElement>) => start(event, index),
      // Browsers' own image dragging would end ours.
      onDragStart: (event: React.DragEvent) => event.preventDefault(),
    }),
    /** Where to draw the drop line on this item. */
    dropSide: (index: number, count: number): "before" | "after" | null => {
      if (!drag || drag.before === drag.from || drag.before === drag.from + 1) return null;
      if (drag.before === index) return "before";
      return drag.before === count && index === count - 1 ? "after" : null;
    },
  };
}

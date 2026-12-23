"use client";

import { useRef, useState, type PointerEvent } from "react";
import { SHAPES } from "@/lib/flowchart/constants";
import type { NodeShapeType } from "@/lib/flowchart/types";
import { ShapeIcon } from "./shape-icon";

interface ShapePaletteProps {
  /** Click or keyboard: add it somewhere sensible. */
  onAdd: (shape: NodeShapeType) => void;
  /** Dropped at a point on the page. False when that isn't on the canvas. */
  onDrop: (shape: NodeShapeType, at: { clientX: number; clientY: number }) => void;
}

/** Shapes to click or drag onto the canvas. */
export function ShapePalette({ onAdd, onDrop }: ShapePaletteProps) {
  const [ghost, setGhost] = useState<{ shape: NodeShapeType; x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);

  const move = (event: PointerEvent, shape: NodeShapeType) => {
    if (!start.current || event.pointerType === "touch") return;
    if (!ghost && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) < 5) return;
    dragged.current = true;
    setGhost({ shape, x: event.clientX, y: event.clientY });
  };

  return (
    <div role="group" aria-label="Shapes" className="flex gap-1 overflow-x-auto p-2 lg:h-full lg:flex-col lg:overflow-x-visible lg:overflow-y-auto">
      {SHAPES.map(({ type, label, meaning }) => (
        <button
          key={type}
          type="button"
          title={`${meaning}. Click to add, or drag onto the canvas.`}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            dragged.current = false;
            start.current = { x: event.clientX, y: event.clientY };
            if (event.pointerType !== "touch") event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => move(event, type)}
          onPointerUp={(event) => {
            start.current = null;
            setGhost(null);
            if (dragged.current) onDrop(type, event);
          }}
          onPointerCancel={() => {
            start.current = null;
            setGhost(null);
          }}
          onClick={() => {
            if (!dragged.current) onAdd(type);
            dragged.current = false;
          }}
          className="flex shrink-0 cursor-grab items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ShapeIcon shape={type} className="h-5 w-7 shrink-0 text-brand" />
          {label}
        </button>
      ))}
      {ghost && (
        <div className="pointer-events-none fixed z-50 -translate-1/2" style={{ left: ghost.x, top: ghost.y }}>
          <ShapeIcon shape={ghost.shape} className="h-14 w-20 text-brand" />
        </div>
      )}
    </div>
  );
}

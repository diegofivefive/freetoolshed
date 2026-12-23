"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { boundsOf, move, resize, type Handle, type Orientation, type Rect, type Size } from "@/lib/image-cropper/geometry";

interface CropStageProps {
  url: string;
  image: Size;
  frame: Size;
  orientation: Orientation;
  crop: Rect;
  ratio: number | null;
  circle: boolean;
  onCropChange: (crop: Rect) => void;
}

const HANDLES: { handle: Handle; name: string; cursor: string }[] = [
  { handle: { x: -1, y: -1 }, name: "Top left corner", cursor: "cursor-nwse-resize" },
  { handle: { x: 1, y: -1 }, name: "Top right corner", cursor: "cursor-nesw-resize" },
  { handle: { x: 1, y: 1 }, name: "Bottom right corner", cursor: "cursor-nwse-resize" },
  { handle: { x: -1, y: 1 }, name: "Bottom left corner", cursor: "cursor-nesw-resize" },
  { handle: { x: 0, y: -1 }, name: "Top edge", cursor: "cursor-ns-resize" },
  { handle: { x: 1, y: 0 }, name: "Right edge", cursor: "cursor-ew-resize" },
  { handle: { x: 0, y: 1 }, name: "Bottom edge", cursor: "cursor-ns-resize" },
  { handle: { x: -1, y: 0 }, name: "Left edge", cursor: "cursor-ew-resize" },
];

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function CropStage({ url, image, frame, orientation, crop, ratio, circle, onCropChange }: CropStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; crop: Rect; handle: Handle | null } | null>(null);
  const [stage, setStage] = useState<Size>({ width: 0, height: 0 });
  const { angle, turns, flipX, flipY } = orientation;

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setStage({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bounds = boundsOf(frame, angle);
  const margin = 28;
  const scale = Math.max(0.0001, Math.min((stage.width - margin) / bounds.width, (stage.height - margin) / bounds.height));
  const left = stage.width / 2 + (crop.x - frame.width / 2) * scale;
  const top = stage.height / 2 + (crop.y - frame.height / 2) * scale;
  const width = crop.width * scale;
  const height = crop.height * scale;

  const start = (event: React.PointerEvent, handle: Handle | null) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, crop, handle };
  };
  const onMove = (event: React.PointerEvent) => {
    const from = drag.current;
    if (!from || from.id !== event.pointerId) return;
    const dx = (event.clientX - from.x) / scale;
    const dy = (event.clientY - from.y) / scale;
    onCropChange(
      from.handle ? resize(from.crop, from.handle, dx, dy, ratio, frame, angle) : move(from.crop, dx, dy, frame, angle),
    );
  };
  const end = () => {
    drag.current = null;
  };
  const onKey = (event: React.KeyboardEvent, handle: Handle | null) => {
    const arrow = ARROWS[event.key];
    if (!arrow || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 10 : 1;
    const [dx, dy] = [arrow[0] * step, arrow[1] * step];
    onCropChange(handle ? resize(crop, handle, dx, dy, ratio, frame, angle) : move(crop, dx, dy, frame, angle));
  };

  return (
    <div
      ref={stageRef}
      className="relative h-[22rem] overflow-hidden rounded-lg bg-[repeating-conic-gradient(var(--muted)_0_25%,var(--card)_0_50%)] bg-size-[1.25rem_1.25rem] select-none sm:h-[34rem]"
    >
      {stage.width > 0 && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt="The image being cropped"
            draggable={false}
            className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            style={{
              width: image.width * scale,
              height: image.height * scale,
              transform: `translate(-50%, -50%) rotate(${angle + turns * 90}deg) scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})`,
            }}
          />
          <div
            role="group"
            tabIndex={0}
            aria-label="Crop area. Use the arrow keys to move it, with Shift for bigger steps."
            className="absolute cursor-move touch-none outline-none focus-visible:ring-3 focus-visible:ring-ring"
            style={{ left, top, width, height }}
            onPointerDown={(event) => start(event, null)}
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={end}
            onKeyDown={(event) => onKey(event, null)}
          >
            {/* The shadow darkens everything outside the crop. */}
            <div
              className={cn(
                "pointer-events-none absolute inset-0 shadow-[0_0_0_200vmax_oklch(0_0_0/0.55)] outline-2 outline-white",
                circle && "rounded-full",
              )}
            />
            {!circle && (
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 *:border-white/40 *:not-nth-[3n]:border-r *:nth-[-n+6]:border-b">
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={i} />
                ))}
              </div>
            )}
            {HANDLES.map(({ handle, name, cursor }) => (
              <button
                key={name}
                type="button"
                aria-label={`${name}. Use the arrow keys to resize.`}
                className={cn(
                  "group absolute flex size-8 -translate-1/2 touch-none items-center justify-center outline-none",
                  cursor,
                  // Edge handles would cover a small crop.
                  handle.x === 0 && width < 72 && "hidden",
                  handle.y === 0 && height < 72 && "hidden",
                )}
                style={{ left: `${(handle.x + 1) * 50}%`, top: `${(handle.y + 1) * 50}%` }}
                onPointerDown={(event) => start(event, handle)}
                onPointerMove={(event) => {
                  event.stopPropagation();
                  onMove(event);
                }}
                onPointerUp={end}
                onPointerCancel={end}
                onKeyDown={(event) => onKey(event, handle)}
              >
                <span className="size-3.5 rounded-full border-2 border-white bg-primary shadow group-focus-visible:ring-3 group-focus-visible:ring-ring" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

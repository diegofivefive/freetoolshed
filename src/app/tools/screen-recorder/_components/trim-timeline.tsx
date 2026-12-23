"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { formatPrecise } from "@/lib/screen-recorder/format";
import type { TrimRange } from "@/lib/screen-recorder/types";
import { cn } from "@/lib/utils";

export const MIN_TRIM_SECONDS = 0.2;

interface TrimTimelineProps {
  total: number;
  trim: TrimRange;
  current: number;
  onTrim: (trim: TrimRange) => void;
  onSeek: (seconds: number) => void;
}

type Grip = "start" | "end" | "playhead";

export function TrimTimeline({ total, trim, current, onTrim, onSeek }: TrimTimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const gripRef = useRef<Grip | null>(null);

  const place = (grip: Grip, seconds: number) => {
    if (grip === "playhead") {
      onSeek(Math.min(total, Math.max(0, seconds)));
      return;
    }
    const start = grip === "start" ? Math.max(0, Math.min(seconds, trim.end - MIN_TRIM_SECONDS)) : trim.start;
    const end = grip === "end" ? Math.min(total, Math.max(seconds, trim.start + MIN_TRIM_SECONDS)) : trim.end;
    onTrim({ start, end });
    onSeek(grip === "start" ? start : end);
  };

  const secondsAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 ? ((clientX - rect.left) / rect.width) * total : 0;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const handle = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-grip]") : null;
    const grip = (handle?.dataset.grip as Grip | undefined) ?? "playhead";
    gripRef.current = grip;
    event.currentTarget.setPointerCapture(event.pointerId);
    handle?.focus();
    if (grip === "playhead") place(grip, secondsAt(event.clientX));
    event.preventDefault();
  };

  const onKeyDown = (grip: Grip, value: number) => (event: KeyboardEvent) => {
    const step = event.shiftKey ? 1 : 0.1;
    const next =
      event.key === "ArrowLeft" ? value - step
      : event.key === "ArrowRight" ? value + step
      : event.key === "Home" ? 0
      : event.key === "End" ? total
      : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    place(grip, next);
  };

  const percent = (seconds: number) => (total > 0 ? Math.min(100, Math.max(0, (seconds / total) * 100)) : 0);

  return (
    <div className="px-3">
      <div
        ref={trackRef}
        data-testid="trim-track"
        className="relative h-12 cursor-pointer touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={(event) => {
          if (gripRef.current) place(gripRef.current, secondsAt(event.clientX));
        }}
        onPointerUp={() => (gripRef.current = null)}
        onPointerCancel={() => (gripRef.current = null)}
      >
        <div className="absolute inset-y-2 inset-x-0 rounded-md bg-secondary" />
        <div
          className="absolute inset-y-2 border-y-2 border-brand bg-brand/20"
          style={{ left: `${percent(trim.start)}%`, right: `${100 - percent(trim.end)}%` }}
        />
        {(["start", "end"] as const).map((grip) => (
          <div
            key={grip}
            role="slider"
            tabIndex={0}
            data-grip={grip}
            aria-label={grip === "start" ? "Trim start" : "Trim end"}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={trim[grip]}
            aria-valuetext={formatPrecise(trim[grip])}
            onKeyDown={onKeyDown(grip, trim[grip])}
            className={cn(
              "absolute inset-y-1 z-10 flex w-3 cursor-ew-resize items-center justify-center bg-brand outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              grip === "start" ? "-translate-x-full rounded-l-md" : "rounded-r-md",
            )}
            style={{ left: `${percent(trim[grip])}%` }}
          >
            <span className="h-4 w-0.5 rounded-full bg-brand-foreground" />
          </div>
        ))}
        <div
          role="slider"
          tabIndex={0}
          data-grip="playhead"
          aria-label="Position"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={current}
          aria-valuetext={formatPrecise(current)}
          onKeyDown={onKeyDown("playhead", current)}
          className="absolute inset-y-0 z-20 w-0.5 rounded-full bg-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          style={{ left: `${percent(current)}%` }}
        />
      </div>
    </div>
  );
}

"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { formatClock } from "@/lib/media-toolkit/time";
import type { Range } from "@/lib/media-toolkit/trim";
import type { View } from "./timeline-art";

export type TrimMode = "keep" | "remove" | "split";

interface TrimTimelineProps {
  duration: number;
  mode: TrimMode;
  range: Range;
  onRange: (range: Range) => void;
  markers: number[];
  onMarkers: (markers: number[]) => void;
  playhead: number;
  onSeek: (time: number) => void;
  /** Where a copied cut can start. Drawn as ticks. */
  keyframes?: number[];
  /** Seconds moved by Alt+arrow, arrow and Shift+arrow. */
  steps: [number, number, number];
  /** Waveform or filmstrip for the visible part. */
  children: (view: View) => ReactNode;
}

const MIN_LENGTH = 0.05;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];

export function TrimTimeline({
  duration, mode, range, onRange, markers, onMarkers, playhead, onSeek, keyframes, steps, children,
}: TrimTimelineProps) {
  const track = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [from, setFrom] = useState(0);
  const length = duration / zoom;
  const start = clamp(from, 0, duration - length);
  const view = { start, end: start + length };
  const maxZoom = Math.max(1, duration / 2);

  const left = (time: number) => `${((time - view.start) / length) * 100}%`;
  const inView = (time: number) => time >= view.start - 1e-6 && time <= view.end + 1e-6;

  const zoomTo = (next: number, center: number) => {
    const value = clamp(next, 1, maxZoom);
    setZoom(value);
    setFrom(center - duration / value / 2);
  };
  const reveal = (time: number) => {
    if (!inView(time)) setFrom(time - length / 2);
  };
  const zoomToSelection = () => {
    const span = Math.max(range.end - range.start, 1) * 1.3;
    zoomTo(duration / span, (range.start + range.end) / 2);
  };

  const timeAt = (event: PointerEvent, snap = false) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return 0;
    const time = clamp(view.start + ((event.clientX - box.left) / box.width) * length, 0, duration);
    const near = (6 / box.width) * length;
    return snap && Math.abs(time - playhead) < near ? playhead : time;
  };

  const setStart = (time: number) => onRange({ start: clamp(time, 0, range.end - MIN_LENGTH), end: range.end });
  const setEnd = (time: number) => onRange({ start: range.start, end: clamp(time, range.start + MIN_LENGTH, duration) });
  const setMarker = (index: number, time: number) => {
    const low = (markers[index - 1] ?? 0) + MIN_LENGTH;
    const high = (markers[index + 1] ?? duration) - MIN_LENGTH;
    onMarkers(markers.map((m, i) => (i === index ? clamp(time, low, high) : m)));
  };

  const tick = NICE.find((n) => length / n <= 8) ?? 14400;
  const ticks: number[] = [];
  for (let t = Math.ceil(view.start / tick) * tick; t <= view.end + 1e-6; t += tick) ticks.push(t);
  const visibleKeys = keyframes?.filter(inView) ?? [];

  const shade = (a: number, b: number, className: string) => {
    const lo = clamp(a, view.start, view.end);
    const hi = clamp(b, view.start, view.end);
    return hi > lo && <div className={cn("pointer-events-none absolute inset-y-0", className)} style={{ left: left(lo), width: `${((hi - lo) / length) * 100}%` }} />;
  };

  return (
    <div className="select-none">
      <div className="px-3">
        <div className="relative h-5 text-xs text-muted-foreground tabular-nums" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: left(t) }}>
              {(t - view.start) / length < 0.96 && formatClock(t, tick < 1 ? 1 : 0)}
            </span>
          ))}
        </div>
        <div
          ref={track}
          data-testid="track"
          className="relative h-24 cursor-pointer touch-none"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            onSeek(timeAt(e));
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onSeek(timeAt(e))}
        >
          <div className="absolute inset-0 overflow-hidden rounded-md bg-muted">{children(view)}</div>
          {mode === "keep" && (
            <>
              {shade(0, range.start, "bg-background/75")}
              {shade(range.end, duration, "bg-background/75")}
              {shade(range.start, range.end, "border-y-2 border-brand")}
            </>
          )}
          {mode === "remove" && shade(range.start, range.end, "border-y-2 border-pink-500 bg-background/75")}
          {visibleKeys.length <= 150 &&
            visibleKeys.map((t) => <span key={t} className="pointer-events-none absolute bottom-0 h-2 w-px bg-marigold" style={{ left: left(t) }} />)}

          {mode === "split"
            ? markers.map(
                (m, i) =>
                  inView(m) && (
                    <Handle
                      // Position in the list is what identifies a marker.
                      key={i}
                      label={`Cut ${i + 1}`}
                      side="middle"
                      value={m}
                      max={duration}
                      left={left(m)}
                      steps={steps}
                      onDrag={(e) => setMarker(i, timeAt(e, true))}
                      onStep={(t) => {
                        setMarker(i, t);
                        reveal(t);
                      }}
                      onRemove={() => onMarkers(markers.filter((_, n) => n !== i))}
                    />
                  ),
              )
            : (["start", "end"] as const).map((side) => (
                <Handle
                  key={side}
                  label={side === "start" ? "Start" : "End"}
                  side={side}
                  value={range[side]}
                  max={duration}
                  left={left(clamp(range[side], view.start, view.end))}
                  hidden={!inView(range[side])}
                  steps={steps}
                  onDrag={(e) => (side === "start" ? setStart : setEnd)(timeAt(e, true))}
                  onStep={(t) => {
                    (side === "start" ? setStart : setEnd)(t);
                    reveal(t);
                  }}
                />
              ))}
          {inView(playhead) && (
            <div className="pointer-events-none absolute -top-1 -bottom-1 z-20 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: left(playhead) }}>
              <span className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-foreground" />
            </div>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 px-1">
        <Button type="button" variant="ghost" size="icon" aria-label="Zoom out" title="Zoom out" disabled={zoom <= 1} onClick={() => zoomTo(zoom / 2, start + length / 2)}>
          <ZoomOut />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Zoom in" title="Zoom in" disabled={zoom >= maxZoom} onClick={() => zoomTo(zoom * 2, inView(playhead) ? playhead : start + length / 2)}>
          <ZoomIn />
        </Button>
        {mode !== "split" && (
          <Button type="button" variant="ghost" size="sm" onClick={zoomToSelection}>
            Zoom to selection
          </Button>
        )}
        {zoom > 1 && (
          <>
            <Button type="button" variant="ghost" size="sm" onClick={() => setZoom(1)}>
              <Maximize2 />
              Show all
            </Button>
            <Slider aria-label="Scroll the timeline" className="ml-2 max-w-72 flex-1" min={0} max={duration - length} step={length / 50} value={start} onValueChange={setFrom} />
          </>
        )}
      </div>
    </div>
  );
}

function Handle({
  label, side, value, max, left, hidden = false, steps, onDrag, onStep, onRemove,
}: {
  label: string;
  side: "start" | "end" | "middle";
  value: number;
  max: number;
  left: string;
  hidden?: boolean;
  steps: [number, number, number];
  onDrag: (event: PointerEvent) => void;
  onStep: (time: number) => void;
  onRemove?: () => void;
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.altKey ? steps[0] : event.shiftKey ? steps[2] : steps[1];
    const moves: Record<string, number> = {
      ArrowLeft: value - step, ArrowDown: value - step, ArrowRight: value + step, ArrowUp: value + step,
      PageDown: value - 10, PageUp: value + 10, Home: 0, End: max,
    };
    if (event.key in moves) onStep(moves[event.key]);
    else if (onRemove && (event.key === "Delete" || event.key === "Backspace")) onRemove();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Number(value.toFixed(2))}
      aria-valuetext={formatClock(value, 2)}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.focus();
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        if (e.currentTarget.hasPointerCapture(e.pointerId)) onDrag(e);
      }}
      className={cn(
        "group/handle absolute inset-y-0 z-10 flex w-6 cursor-ew-resize touch-none outline-none",
        side === "start" && "-translate-x-full justify-end",
        side === "middle" && "-translate-x-1/2 justify-center",
        hidden && "pointer-events-none opacity-0",
      )}
      style={{ left }}
    >
      <span
        className={cn(
          "flex w-3 items-center justify-center bg-brand transition-shadow group-hover/handle:ring-3 group-hover/handle:ring-brand/25 group-focus-visible/handle:ring-3 group-focus-visible/handle:ring-ring",
          side === "start" && "rounded-l-md",
          side === "end" && "rounded-r-md",
          side === "middle" && "w-1.5 rounded-full",
        )}
      >
        {side !== "middle" && <span className="h-6 w-0.5 rounded-full bg-brand-foreground/80" />}
      </span>
    </div>
  );
}


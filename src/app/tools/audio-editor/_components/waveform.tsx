"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useTheme } from "next-themes";
import { clipDuration, clipLength } from "@/lib/audio/clip";
import { buildPeaks, peakBetween, type Peaks } from "@/lib/audio/peaks";
import type { Clip, Region } from "@/lib/audio/types";
import { clampView, formatTime, rulerStep, zoomView, type View } from "@/lib/audio/view";

const RULER = 24;
const EDGE_PIXELS = 7;
const DRAG_PIXELS = 3;

interface WaveformProps {
  clip: Clip;
  view: View;
  selection: Region | null;
  playhead: number;
  onView: (view: View) => void;
  onSelect: (selection: Region | null) => void;
  onSeek: (time: number) => void;
}

type Drag =
  | { kind: "new"; anchor: number; x: number; moved: boolean }
  | { kind: "edge"; anchor: number }
  | null;

function setUp(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d");
  context?.scale(ratio, ratio);
  const styles = getComputedStyle(canvas);
  return { context, color: (name: string) => styles.getPropertyValue(name).trim() };
}

function drawWave(
  context: CanvasRenderingContext2D,
  data: Float32Array,
  peaks: Peaks,
  from: number,
  perPixel: number,
  width: number,
  top: number,
  height: number,
) {
  const middle = top + height / 2;
  const scale = height * 0.47;
  for (let x = 0; x < width; x++) {
    const start = from + x * perPixel;
    if (start >= data.length) break;
    const [low, high] = peakBetween(data, peaks, start, start + perPixel);
    const y = middle - Math.min(1, high) * scale;
    context.fillRect(x, y, 1, Math.max(1, middle - Math.max(-1, low) * scale - y));
  }
}

export function Waveform({ clip, view, selection, playhead, onView, onSelect, onSeek }: WaveformProps) {
  const { resolvedTheme } = useTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<Drag>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [cursor, setCursor] = useState<"text" | "ew-resize">("text");
  const duration = clipDuration(clip);
  const peaks = useMemo(() => clip.channels.map((data) => buildPeaks(data)), [clip]);
  const { width, height } = size;
  const zoomed = view.span < duration * 0.999;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = mainRef.current;
    if (!canvas || width === 0) return;
    const { context, color } = setUp(canvas, width, height);
    if (!context) return;
    const x = (time: number) => ((time - view.start) / view.span) * width;

    const step = rulerStep(view.span, width);
    const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
    context.font = `11px ${getComputedStyle(canvas).fontFamily}`;
    for (let i = Math.floor(view.start / step); i * step <= view.start + view.span; i++) {
      const at = Math.round(x(i * step)) + 0.5;
      context.fillStyle = color("--color-border");
      context.fillRect(at, 0, 1, height);
      context.fillStyle = color("--color-muted-foreground");
      context.fillText(formatTime(i * step, decimals), at + 5, 15);
    }

    const perPixel = (view.span * clip.sampleRate) / width;
    const lane = (height - RULER) / clip.channels.length;
    context.fillStyle = color("--color-brand");
    clip.channels.forEach((data, i) => {
      drawWave(context, data, peaks[i], view.start * clip.sampleRate, perPixel, width, RULER + lane * i, lane);
    });
  }, [clip, peaks, view, width, height, resolvedTheme]);

  useEffect(() => {
    const canvas = mapRef.current;
    // The overview is only on the page while zoomed in.
    if (!canvas || !zoomed || width === 0) return;
    const { context, color } = setUp(canvas, width, 36);
    if (!context) return;
    context.fillStyle = color("--color-muted-foreground");
    drawWave(context, clip.channels[0], peaks[0], 0, clipLength(clip) / width, width, 0, 36);
  }, [clip, peaks, width, zoomed, resolvedTheme]);

  const wheelRef = useRef<(event: WheelEvent) => void>(() => undefined);
  useEffect(() => {
    wheelRef.current = (event) => {
      const rect = mainRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const anchor = view.start + ((event.clientX - rect.left) / rect.width) * view.span;
        onView(zoomView(view, Math.exp(-event.deltaY * 0.005), anchor, duration));
        return;
      }
      // Plain up/down scrolling is left to the page.
      const sideways = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
      if (Math.abs(sideways) <= Math.abs(event.shiftKey ? 0 : event.deltaY)) return;
      event.preventDefault();
      onView(clampView({ ...view, start: view.start + (sideways / rect.width) * view.span }, duration));
    };
  });
  useEffect(() => {
    const box = boxRef.current;
    const onWheel = (event: WheelEvent) => wheelRef.current(event);
    box?.addEventListener("wheel", onWheel, { passive: false });
    return () => box?.removeEventListener("wheel", onWheel);
  }, []);

  const timeAt = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const time = view.start + ((event.clientX - rect.left) / rect.width) * view.span;
    return Math.min(duration, Math.max(0, time));
  };

  /** The fixed end, when the pointer is over an edge of the selection. */
  const edgeAnchor = (event: PointerEvent<HTMLElement>): number | null => {
    if (!selection) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (time: number) => rect.left + ((time - view.start) / view.span) * rect.width;
    const toStart = Math.abs(event.clientX - x(selection.start));
    const toEnd = Math.abs(event.clientX - x(selection.end));
    if (Math.min(toStart, toEnd) > EDGE_PIXELS) return null;
    return toStart < toEnd ? selection.end : selection.start;
  };

  const between = (a: number, b: number): Region => ({ start: Math.min(a, b), end: Math.max(a, b) });

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const anchor = edgeAnchor(event);
    const time = timeAt(event);
    if (anchor !== null) dragRef.current = { kind: "edge", anchor };
    else if (event.shiftKey) {
      const from = selection ? (time < selection.start ? selection.end : selection.start) : playhead;
      dragRef.current = { kind: "edge", anchor: from };
      onSelect(between(from, time));
    } else dragRef.current = { kind: "new", anchor: time, x: event.clientX, moved: false };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      setCursor(edgeAnchor(event) === null ? "text" : "ew-resize");
      return;
    }
    if (drag.kind === "new" && !drag.moved) {
      if (Math.abs(event.clientX - drag.x) < DRAG_PIXELS) return;
      drag.moved = true;
    }
    onSelect(between(drag.anchor, timeAt(event)));
  };

  const onPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.kind === "new" && !drag.moved) {
      onSelect(null);
      onSeek(drag.anchor);
    }
  };

  const moveMap = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const time = ((event.clientX - rect.left) / rect.width) * duration;
    onView(clampView({ ...view, start: time - view.span / 2 }, duration));
  };

  const inView = (time: number) => `${((time - view.start) / view.span) * 100}%`;
  const inAll = (time: number) => `${(time / duration) * 100}%`;

  return (
    <div>
      <div
        ref={boxRef}
        role="group"
        aria-label="Waveform. Drag to select, click to move the playhead."
        data-testid="waveform"
        className="relative h-56 touch-pan-y overflow-hidden rounded-lg border border-border bg-background select-none"
        style={{ cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (dragRef.current = null)}
      >
        <canvas ref={mainRef} className="absolute inset-0 size-full" aria-hidden="true" />
        {selection && (
          <div
            data-testid="selection"
            className="pointer-events-none absolute bottom-0 border-x-2 border-marigold bg-marigold/25"
            style={{ top: RULER, left: inView(selection.start), width: `${((selection.end - selection.start) / view.span) * 100}%` }}
          />
        )}
        {playhead >= view.start && playhead <= view.start + view.span && (
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground"
            style={{ left: inView(playhead) }}
          />
        )}
      </div>
      {zoomed && (
        <div
          aria-hidden="true"
          data-testid="overview"
          className="relative mt-2 h-9 cursor-pointer touch-none overflow-hidden rounded-md border border-border bg-background"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            moveMap(event);
          }}
          onPointerMove={(event) => {
            if (event.buttons === 1) moveMap(event);
          }}
        >
          <canvas ref={mapRef} className="absolute inset-0 size-full" />
          <div
            className="pointer-events-none absolute inset-y-0 min-w-1 rounded-sm border-2 border-brand bg-brand/15"
            style={{ left: inAll(view.start), width: inAll(view.span) }}
          />
          <div className="pointer-events-none absolute inset-y-0 w-px bg-foreground" style={{ left: inAll(playhead) }} />
        </div>
      )}
    </div>
  );
}

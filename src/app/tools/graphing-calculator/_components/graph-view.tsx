"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Crosshair, Download, Home, Minus, Plus, Settings2, Waypoints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/download";
import { MAX_KEY_POINTS, type KeyPoint } from "@/lib/graphing-calculator/analysis";
import { drawGraph, polarPoint, type DrawnCurve, type Palette, type Scene } from "@/lib/graphing-calculator/render";
import { CURVE_COLORS, type AngleMode, type CanvasSize, type Point, type View } from "@/lib/graphing-calculator/types";
import {
  canvasToWorld,
  formatCoordinate,
  formatExact,
  pan,
  toViewport,
  worldToCanvas,
  zoomAt,
} from "@/lib/graphing-calculator/view";

export const KIND_LABEL: Record<KeyPoint["kind"], string> = {
  zero: "Zero",
  maximum: "Maximum",
  minimum: "Minimum",
  intersection: "Intersection",
  "y-intercept": "y-intercept",
};

interface GraphViewProps {
  curves: DrawnCurve[];
  view: View;
  size: CanvasSize;
  onSizeChange: (size: CanvasSize) => void;
  onViewChange: (update: (view: View) => View) => void;
  onHome: () => void;
  onFit: () => void;
  onOpenWindow: () => void;
  tRange: [number, number];
  angle: AngleMode;
  piAxis: boolean;
  scatter: Point[];
  keyPoints: KeyPoint[];
  showKeyPoints: boolean;
  onShowKeyPoints: (show: boolean) => void;
  tracing: boolean;
  onTracing: (tracing: boolean) => void;
  /** A key point picked from the list. */
  focused: KeyPoint | null;
}

interface Readout extends Point {
  title: string;
  text: string;
  color?: string;
}

function readPalette(element: Element): Palette {
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    background: token("--card"),
    text: token("--muted-foreground"),
    line: token("--border"),
    curves: CURVE_COLORS.map((color) => token(color.token)),
  };
}

const isTraceable = ({ curve }: DrawnCurve) =>
  curve.kind === "function" || curve.kind === "polar" || curve.kind === "parametric";

export function GraphView(props: GraphViewProps) {
  const { curves, view, size, onSizeChange, onViewChange, tRange, angle, piAxis, scatter, keyPoints, showKeyPoints } = props;
  const { tracing, onTracing, focused } = props;
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const [theme, setTheme] = useState(0);
  const [pointer, setPointer] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);
  const [trace, setTrace] = useState<{ id: string; at: number } | null>(null);

  const viewport = useMemo(() => toViewport(view, size), [view, size]);
  const tooMany = keyPoints.length > MAX_KEY_POINTS;
  const dots = useMemo(
    () => (showKeyPoints && keyPoints.length <= MAX_KEY_POINTS ? keyPoints : []),
    [showKeyPoints, keyPoints],
  );
  const scene = useMemo<Scene>(
    () => ({ size, viewport, curves, tRange, angle, piAxis, keyPoints: dots, scatter }),
    [size, viewport, curves, tRange, angle, piAxis, dots, scatter],
  );

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      if (width > 0 && height > 0) onSizeChange({ width, height });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [onSizeChange]);

  // Canvas colors don't follow CSS variables by themselves.
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme((count) => count + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || scene.size.width === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(scene.size.width * ratio);
    canvas.height = Math.round(scene.size.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawGraph(ctx, scene, readPalette(canvas));
  }, [scene, theme]);

  // React attaches wheel listeners as passive, which can't stop the page from scrolling.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let lastScroll = 0;
    const onScroll = () => {
      lastScroll = performance.now();
    };
    const onWheel = (event: WheelEvent) => {
      // Let a page scroll that passes over the graph carry on.
      if (!event.ctrlKey && performance.now() - lastScroll < 200) return;
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      const delta = (event.deltaY || event.deltaX) * (event.deltaMode === 1 ? 16 : 1);
      const speed = event.ctrlKey ? 0.01 : 0.002;
      const factor = Math.exp(Math.max(-0.5, Math.min(0.5, delta * speed)));
      const axis = event.shiftKey ? "x" : event.altKey ? "y" : "both";
      onViewChange((current) =>
        zoomAt(current, size, event.clientX - rect.left, event.clientY - rect.top, factor, axis),
      );
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("scroll", onScroll);
      box.removeEventListener("wheel", onWheel);
    };
  }, [onViewChange, size]);

  const position = (event: React.PointerEvent): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const zoomCenter = (factor: number) =>
    onViewChange((current) => zoomAt(current, size, size.width / 2, size.height / 2, factor));

  // Trace
  const traceable = curves.filter(isTraceable);
  const traced = tracing ? (traceable.find((drawn) => drawn.id === trace?.id) ?? traceable[0]) : undefined;
  const isFunction = traced?.curve.kind === "function";
  const traceAt = trace && trace.id === traced?.id ? trace.at : isFunction ? view.cx : tRange[0];

  const moveTrace = (steps: number) => {
    if (!traced) return;
    if (isFunction) {
      const at = traceAt + steps * view.ux;
      setTrace({ id: traced.id, at });
      // Follow the point when it leaves the graph.
      if (at < viewport.xMin || at > viewport.xMax) onViewChange((current) => ({ ...current, cx: at }));
    } else {
      const at = traceAt + (steps * (tRange[1] - tRange[0])) / 360;
      setTrace({ id: traced.id, at: Math.min(tRange[1], Math.max(tRange[0], at)) });
    }
  };

  const switchTrace = (direction: number) => {
    if (!traced) return;
    const index = traceable.indexOf(traced);
    const next = traceable[(index + direction + traceable.length) % traceable.length];
    const keep = next.curve.kind === "function" && isFunction;
    setTrace({ id: next.id, at: keep ? traceAt : next.curve.kind === "function" ? view.cx : tRange[0] });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const amount = event.shiftKey ? 10 : 1;
    const shift = event.shiftKey ? 100 : 25;
    const panBy = (dx: number, dy: number) => onViewChange((current) => pan(current, dx, dy));
    const actions: Record<string, () => void> = {
      ArrowLeft: () => (traced ? moveTrace(-amount) : panBy(shift, 0)),
      ArrowRight: () => (traced ? moveTrace(amount) : panBy(-shift, 0)),
      ArrowUp: () => (traced ? switchTrace(-1) : panBy(0, shift)),
      ArrowDown: () => (traced ? switchTrace(1) : panBy(0, -shift)),
      "+": () => zoomCenter(0.8),
      "=": () => zoomCenter(0.8),
      "-": () => zoomCenter(1.25),
      _: () => zoomCenter(1.25),
      "0": props.onHome,
      Escape: () => onTracing(false),
    };
    const action = actions[event.key];
    if (!action || (event.key === "Escape" && !tracing)) return;
    event.preventDefault();
    action();
  };

  const colorOf = (id: string) => {
    const drawn = curves.find((curve) => curve.id === id);
    return drawn && `var(${CURVE_COLORS[drawn.color].token})`;
  };
  const labelOf = (id: string) => curves.find((curve) => curve.id === id)?.label ?? "";
  const pair = (x: number, y: number) => `(${formatCoordinate(x, view.ux)}, ${formatCoordinate(y, view.uy)})`;
  const keyReadout = (point: KeyPoint): Readout => ({
    x: point.x,
    y: point.y,
    title: `${KIND_LABEL[point.kind]} ${point.rows.map(labelOf).join(" and ")}`,
    text: `(${formatExact(point.x)}, ${formatExact(point.y)})`,
    color: point.kind === "intersection" ? undefined : colorOf(point.rows[0]),
  });

  const readout = ((): Readout | null => {
    if (traced) {
      const { curve } = traced;
      const point =
        curve.kind === "function"
          ? { x: traceAt, y: curve.f(traceAt) }
          : curve.kind === "polar"
            ? polarPoint(curve.r, traceAt, angle)
            : curve.kind === "parametric"
              ? { x: curve.px(traceAt), y: curve.py(traceAt) }
              : { x: 0, y: 0 };
      const parameter = isFunction ? "" : `, ${curve.kind === "polar" ? "θ" : "t"} = ${formatExact(Number(traceAt.toFixed(4)))}`;
      return { ...point, title: `Trace ${traced.label}`, text: `${pair(point.x, point.y)}${parameter}`, color: colorOf(traced.id) };
    }
    if (pointer && !dragging) {
      const near = dots
        .map((point) => {
          const at = worldToCanvas(point.x, point.y, viewport, size);
          return { point, distance: Math.hypot(at.x - pointer.x, at.y - pointer.y) };
        })
        .filter(({ distance }) => distance < 12)
        .sort((a, b) => a.distance - b.distance)[0];
      if (near) return keyReadout(near.point);
      const world = canvasToWorld(pointer.x, pointer.y, viewport, size);
      const closest = curves
        .flatMap((drawn) => {
          if (drawn.curve.kind !== "function") return [];
          const y = drawn.curve.f(world.x);
          const distance = Math.abs(worldToCanvas(world.x, y, viewport, size).y - pointer.y);
          return distance < 24 ? [{ drawn, y, distance }] : [];
        })
        .sort((a, b) => a.distance - b.distance)[0];
      if (closest) {
        return { x: world.x, y: closest.y, title: closest.drawn.label, text: pair(world.x, closest.y), color: colorOf(closest.drawn.id) };
      }
    }
    return focused ? keyReadout(focused) : null;
  })();

  const spot = readout && Number.isFinite(readout.x) && Number.isFinite(readout.y)
    ? worldToCanvas(readout.x, readout.y, viewport, size)
    : null;
  const spotInView = spot && spot.x >= 0 && spot.x <= size.width && spot.y >= 0 && spot.y <= size.height;
  const pointerWorld = pointer && canvasToWorld(pointer.x, pointer.y, viewport, size);

  const saveImage = () => {
    const canvas = document.createElement("canvas");
    const scale = Math.max(2, window.devicePixelRatio || 1);
    canvas.width = size.width * scale;
    canvas.height = size.height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx || !boxRef.current) return;
    ctx.scale(scale, scale);
    drawGraph(ctx, scene, readPalette(boxRef.current));
    canvas.toBlob((blob) => blob && downloadBlob(blob, "graph.png"), "image/png");
  };

  return (
    <div className="flex min-w-0 flex-col lg:min-h-[41.5rem]">
      <div className="relative flex-1">
        <div
          ref={boxRef}
          role="application"
          tabIndex={0}
          aria-label="Graph. Use the arrow keys to move, plus and minus to zoom, and 0 to reset."
          className="h-96 cursor-crosshair touch-none overflow-hidden outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset data-dragging:cursor-grabbing sm:h-[30rem] lg:absolute lg:inset-0 lg:h-auto"
          data-dragging={dragging || undefined}
          onKeyDown={onKeyDown}
          onDoubleClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const at = { x: event.clientX - rect.left, y: event.clientY - rect.top };
            onViewChange((current) => zoomAt(current, size, at.x, at.y, 0.5));
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            pointers.current.set(event.pointerId, position(event));
            setPointer(position(event));
          }}
          onPointerMove={(event) => {
            const now = position(event);
            const active = pointers.current;
            const before = active.get(event.pointerId);
            setPointer(now);
            if (!before) {
              if (traced && isFunction) setTrace({ id: traced.id, at: viewport.xMin + now.x * view.ux });
              return;
            }
            const other = [...active].find(([id]) => id !== event.pointerId)?.[1];
            active.set(event.pointerId, now);
            if (!dragging) setDragging(true);
            if (!other) {
              onViewChange((current) => pan(current, now.x - before.x, now.y - before.y));
              return;
            }
            const distance = (a: Point, b: Point) => Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
            const factor = distance(before, other) / distance(now, other);
            const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
            onViewChange((current) =>
              zoomAt(
                pan(current, (now.x - before.x) / 2, (now.y - before.y) / 2),
                size,
                middle.x,
                middle.y,
                factor,
              ),
            );
          }}
          onPointerUp={(event) => {
            pointers.current.delete(event.pointerId);
            if (pointers.current.size === 0) setDragging(false);
          }}
          onPointerCancel={(event) => {
            pointers.current.delete(event.pointerId);
            setDragging(false);
          }}
          onPointerLeave={() => setPointer(null)}
        >
          <canvas ref={canvasRef} className="block size-full" />
        </div>

        {spot && spotInView && readout && (
          <>
            <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
              {traced && (
                <path
                  d={`M${spot.x} 0V${size.height}M0 ${spot.y}H${size.width}`}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="3 4"
                  opacity={0.6}
                />
              )}
              <circle cx={spot.x} cy={spot.y} r={6} fill={readout.color ?? "var(--foreground)"} stroke="var(--card)" strokeWidth={2} />
            </svg>
            <div
              className="pointer-events-none absolute z-10 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-sm whitespace-nowrap shadow-md"
              style={{
                left: spot.x,
                top: spot.y,
                transform: `translate(${spot.x > size.width / 2 ? "calc(-100% - 12px)" : "12px"}, ${spot.y < 70 ? "12px" : "calc(-100% - 12px)"})`,
              }}
            >
              <span className="text-muted-foreground">{readout.title}</span>
              <br />
              <span className="font-medium tabular-nums">{readout.text}</span>
            </div>
          </>
        )}

        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <Button variant="outline" size="icon" className="bg-card" aria-label="Zoom in" title="Zoom in (+)" onClick={() => zoomCenter(0.7)}>
            <Plus />
          </Button>
          <Button variant="outline" size="icon" className="bg-card" aria-label="Zoom out" title="Zoom out (-)" onClick={() => zoomCenter(1 / 0.7)}>
            <Minus />
          </Button>
          <Button variant="outline" size="icon" className="bg-card" aria-label="Reset the view" title="Reset the view (0)" onClick={props.onHome}>
            <Home />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-muted/60 px-3 py-2">
        <Button
          variant={tracing ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={tracing}
          disabled={!tracing && traceable.length === 0}
          onClick={() => {
            onTracing(!tracing);
            if (!tracing) boxRef.current?.focus();
          }}
        >
          <Crosshair /> Trace
        </Button>
        <Button
          variant={showKeyPoints ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={showKeyPoints}
          onClick={() => props.onShowKeyPoints(!showKeyPoints)}
        >
          <Waypoints /> Key points
        </Button>
        <Button variant="ghost" size="sm" onClick={props.onFit}>
          <ArrowUpDown /> Fit
        </Button>
        <Button variant="ghost" size="sm" onClick={props.onOpenWindow}>
          <Settings2 /> Window
        </Button>
        <Button variant="ghost" size="sm" onClick={saveImage}>
          <Download /> Save image
        </Button>
        <p className="ml-auto text-sm text-muted-foreground tabular-nums" aria-live={tracing ? "polite" : "off"}>
          {traced && readout
            ? readout.text
            : pointerWorld
              ? pair(pointerWorld.x, pointerWorld.y)
              : showKeyPoints && tooMany
                ? "Zoom in to see key points."
                : ""}
        </p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useTheme } from "next-themes";
import { WHITE } from "@/lib/flowchart/constants";
import { addEdge, addNode, growToFit, makeNode, moveNodes, updateEdges, updateNodes, type EdgeEnd } from "@/lib/flowchart/editor";
import {
  ANCHORS,
  anchorAt,
  boxFromPoints,
  centerOf,
  contains,
  facingAnchor,
  HANDLES,
  nearestAnchor,
  nodeBounds,
  overlaps,
  resizeBox,
  snapMove,
  toWorld,
  unionBox,
  zoomAt,
  type Anchor,
  type Box,
  type Guide,
  type Handle,
} from "@/lib/flowchart/geometry";
import { bendThrough, routeBetween, routeEdge, type Route } from "@/lib/flowchart/routing";
import { byDepth, LABEL_SIZE, labelBox } from "@/lib/flowchart/scene";
import { textArea } from "@/lib/flowchart/text-layout";
import type { AnchorPosition, FlowchartDiagram, FlowchartNode, Point, RouteType, Viewport } from "@/lib/flowchart/types";
import { EdgeView, NodeView } from "./drawing-view";
import { TextEditor } from "./text-editor";

export interface ChangeOptions {
  select?: string[];
  from?: FlowchartDiagram;
  key?: string;
}

interface CanvasProps {
  diagram: FlowchartDiagram;
  selection: string[];
  view: Viewport;
  hand: boolean;
  routeType: RouteType;
  editing: string | null;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onView: (view: Viewport) => void;
  onSize: (size: { width: number; height: number }) => void;
  onSelect: (ids: string[]) => void;
  onPreview: (diagram: FlowchartDiagram) => void;
  onChange: (diagram: FlowchartDiagram, options?: ChangeOptions) => void;
  onEdit: (id: string | null) => void;
}

type Drag = { start: Point; screen: Point; moved: boolean; base: FlowchartDiagram; next: FlowchartDiagram | null } & (
  | { kind: "pan"; view: Viewport }
  | { kind: "marquee"; keep: string[] }
  | { kind: "move"; ids: string[]; clicked: string; single: boolean }
  | { kind: "resize"; node: FlowchartNode; handle: Handle }
  | { kind: "rotate"; node: FlowchartNode }
  | { kind: "connect"; from: EdgeEnd }
  | { kind: "end"; edgeId: string; end: "source" | "target"; fixed: EdgeEnd }
  | { kind: "bend"; edgeId: string; route: Route }
  | { kind: "edge"; edgeId: string }
);

/** What is drawn on top while dragging. */
interface Overlay {
  guides?: Guide[];
  marquee?: Box;
  /** A line being drawn. */
  line?: string;
  target?: EdgeEnd | null;
}

const DRAG_START = 3;
const DOUBLE_CLICK = 400;

export function Canvas(props: CanvasProps) {
  const { diagram, selection, view, hand, routeType, editing, canvasRef, onView, onSize, onSelect, onPreview, onChange, onEdit } = props;
  const { nodes, edges } = diagram;
  const { resolvedTheme } = useTheme();
  const dragRef = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastClick = useRef({ id: "", at: 0 });
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [dragging, setDragging] = useState<Drag["kind"] | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [space, setSpace] = useState(false);

  const followsTheme = diagram.backgroundColor === WHITE;
  const dark = followsTheme && resolvedTheme === "dark";
  const paper = followsTheme ? "var(--color-background)" : diagram.backgroundColor;
  /** Screen pixels in diagram units, for handles that keep their size. */
  const px = 1 / view.zoom;

  const routes = useMemo(() => new Map(edges.map((edge) => [edge.id, routeEdge(edge, nodes)])), [edges, nodes]);
  const sortedNodes = useMemo(() => byDepth(nodes), [nodes]);
  const sortedEdges = useMemo(() => byDepth(edges), [edges]);

  const selectedNodes = nodes.filter((node) => selection.includes(node.id));
  const only = selectedNodes.length === 1 && selection.length === 1 ? selectedNodes[0] : null;
  const onlyEdge = selection.length === 1 ? edges.find((edge) => edge.id === selection[0]) : undefined;
  const onlyRoute = onlyEdge && routes.get(onlyEdge.id);

  /* ---------- size, wheel, space ---------- */

  const latest = useRef({ view, onView, onSize });
  useEffect(() => {
    latest.current = { view, onView, onSize };
  });

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      latest.current.onSize({ width, height });
    });
    observer.observe(element);

    const onWheel = (event: WheelEvent) => {
      const { view: now, onView: change } = latest.current;
      const rect = element.getBoundingClientRect();
      const unit = event.deltaMode === 1 ? 16 : 1;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const speed = Math.exp(-Math.max(-60, Math.min(60, event.deltaY * unit)) * 0.008);
        change(zoomAt(now, now.zoom * speed, { x: event.clientX - rect.left, y: event.clientY - rect.top }));
      } else if (element.contains(document.activeElement)) {
        // Until the canvas is clicked, scrolling moves the page.
        event.preventDefault();
        const sideways = event.shiftKey && event.deltaX === 0;
        change({
          ...now,
          panX: now.panX - (sideways ? event.deltaY : event.deltaX) * unit,
          panY: now.panY - (sideways ? 0 : event.deltaY) * unit,
        });
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " ") return;
      if (event.type === "keyup") setSpace(false);
      else if (document.activeElement === element) {
        event.preventDefault();
        setSpace(true);
      }
    };
    const onBlur = () => setSpace(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, [canvasRef]);

  /* ---------- helpers ---------- */

  const nodeAt = (point: Point, reach = 0, except?: string): FlowchartNode | undefined => {
    const near = [...sortedNodes].reverse().filter((node) => {
      if (node.id === except) return false;
      const box = nodeBounds(node);
      return contains({ x: box.x - reach, y: box.y - reach, width: box.width + reach * 2, height: box.height + reach * 2 }, point);
    });
    return near.find((node) => contains(nodeBounds(node), point)) ?? near[0];
  };

  /** Where a line dropped at this point would attach. */
  const attachAt = (point: Point, from: Anchor, except: string): EdgeEnd | null => {
    const node = nodeAt(point, 14 * px, except);
    if (!node) return null;
    const near = nearestAnchor(node, point);
    const anchor = anchorAt(node, near);
    const close = Math.hypot(anchor.x - point.x, anchor.y - point.y) < Math.max(18 * px, Math.min(node.width, node.height) * 0.25);
    return { nodeId: node.id, side: close ? near : facingAnchor(node, from) };
  };

  const anchorOf = ({ nodeId, side }: EdgeEnd): Anchor | null => {
    const node = nodes.find((item) => item.id === nodeId);
    return node ? anchorAt(node, side) : null;
  };

  const draftLine = (from: EdgeEnd, to: Point, target: EdgeEnd | null, type: RouteType, reversed = false): string | undefined => {
    const start = anchorOf(from);
    if (!start) return undefined;
    const attached = target && anchorOf(target);
    const loose: Anchor =
      Math.abs(to.x - start.x) > Math.abs(to.y - start.y)
        ? { ...to, dx: Math.sign(start.x - to.x), dy: 0 }
        : { ...to, dx: 0, dy: Math.sign(start.y - to.y) || -1 };
    const end = attached || loose;
    const ends = [from, target].flatMap((item) => nodes.filter((node) => node.id === item?.nodeId).map(nodeBounds));
    return (reversed ? routeBetween(end, start, type, { ends }) : routeBetween(start, end, type, { ends })).d;
  };

  const addConnectedStep = (from: EdgeEnd, center: Point, base: FlowchartDiagram) => {
    const start = anchorOf(from);
    if (!start) return;
    const node = makeNode(base, "process", center);
    const withNode = addNode(base, node);
    const joined = addEdge(withNode, from, { nodeId: node.id, side: facingAnchor(node, start) }, routeType);
    onChange(joined.diagram, { select: [node.id], from: base });
    onEdit(node.id);
  };

  const position = (event: { clientX: number; clientY: number }): Point => {
    const rect = canvasRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };

  /* ---------- pointer ---------- */

  const stopDrag = () => {
    dragRef.current = null;
    setDragging(null);
    setOverlay(null);
  };
  const cancelDrag = () => {
    const drag = dragRef.current;
    if (drag?.next) onPreview(drag.base);
    if (drag?.kind === "pan") onView(drag.view);
    stopDrag();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    element.focus({ preventScroll: true });
    const screen = position(event);
    pointers.current.set(event.pointerId, screen);
    if (pointers.current.size === 2) {
      // A second finger turns whatever was going on into a pinch.
      cancelDrag();
      return;
    }
    if (pointers.current.size > 2 || dragRef.current) return;

    const start = toWorld(screen, view);
    const base = { start, screen, moved: false, base: diagram, next: null };
    const begin = (drag: Drag) => {
      dragRef.current = drag;
      element.setPointerCapture(event.pointerId);
    };
    const target = event.target instanceof Element ? event.target.closest<SVGElement>("[data-part]") : null;
    const { part, id = "", value = "" } = target?.dataset ?? {};

    if (event.button === 1 || (event.button === 0 && (hand || space))) {
      event.preventDefault();
      begin({ ...base, kind: "pan", view });
      return;
    }
    if (event.button !== 0) return;
    const adding = event.shiftKey || event.metaKey || event.ctrlKey;
    const node = nodes.find((item) => item.id === id);
    const edge = edges.find((item) => item.id === id);

    if (part === "anchor") begin({ ...base, kind: "connect", from: { nodeId: id, side: value as AnchorPosition } });
    else if (part === "resize" && node) begin({ ...base, kind: "resize", node, handle: HANDLES[Number(value)] });
    else if (part === "rotate" && node) begin({ ...base, kind: "rotate", node });
    else if (part === "end" && edge) {
      const end = value as "source" | "target";
      const fixed: EdgeEnd =
        end === "source"
          ? { nodeId: edge.targetNodeId, side: edge.targetAnchor }
          : { nodeId: edge.sourceNodeId, side: edge.sourceAnchor };
      begin({ ...base, kind: "end", edgeId: id, end, fixed });
    } else if (part === "bend" && edge && onlyRoute) begin({ ...base, kind: "bend", edgeId: id, route: onlyRoute });
    else if (part === "node" && node) {
      const selected = selection.includes(id);
      if (adding) {
        onSelect(selected ? selection.filter((item) => item !== id) : [...selection, id]);
        if (selected) return;
      } else if (!selected) onSelect([id]);
      const ids = selected || adding ? [...selection, id] : [id];
      begin({ ...base, kind: "move", ids, clicked: id, single: !adding });
    } else if (part === "edge" && edge) {
      const selected = selection.includes(id);
      if (adding) onSelect(selected ? selection.filter((item) => item !== id) : [...selection, id]);
      else onSelect([id]);
      begin({ ...base, kind: "edge", edgeId: id });
    } else if (event.pointerType === "touch") begin({ ...base, kind: "pan", view });
    else begin({ ...base, kind: "marquee", keep: adding ? selection : [] });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const screen = position(event);
    const before = pointers.current.get(event.pointerId);
    if (before) {
      const other = [...pointers.current].find(([key]) => key !== event.pointerId)?.[1];
      pointers.current.set(event.pointerId, screen);
      if (other) {
        const spread = (point: Point) => Math.hypot(point.x - other.x, point.y - other.y) || 1;
        const middle = (point: Point) => ({ x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 });
        const [from, to] = [middle(before), middle(screen)];
        const zoomed = zoomAt(view, (view.zoom * spread(screen)) / spread(before), from);
        onView({ ...zoomed, panX: zoomed.panX + to.x - from.x, panY: zoomed.panY + to.y - from.y });
        return;
      }
    }

    const point = toWorld(screen, view);
    const drag = dragRef.current;
    if (!drag) {
      if (event.pointerType !== "touch") setHovered(nodeAt(point, 24 * px)?.id ?? null);
      return;
    }
    if (!drag.moved) {
      if (Math.hypot(screen.x - drag.screen.x, screen.y - drag.screen.y) < DRAG_START) return;
      drag.moved = true;
      setDragging(drag.kind);
    }
    const delta = { x: point.x - drag.start.x, y: point.y - drag.start.y };
    const grid = diagram.gridSnap && !event.altKey ? diagram.gridSize : null;
    const show = (next: FlowchartDiagram) => {
      drag.next = next;
      onPreview(next);
    };

    switch (drag.kind) {
      case "pan":
        onView({ ...drag.view, panX: drag.view.panX + screen.x - drag.screen.x, panY: drag.view.panY + screen.y - drag.screen.y });
        break;
      case "marquee": {
        const marquee = boxFromPoints(drag.start, point);
        setOverlay({ marquee });
        const inside = nodes.filter((node) => overlaps(nodeBounds(node), marquee)).map((node) => node.id);
        const covered = new Set(inside);
        const lines = edges
          .filter((edge) => covered.has(edge.sourceNodeId) && covered.has(edge.targetNodeId))
          .map((edge) => edge.id);
        onSelect([...new Set([...drag.keep, ...inside, ...lines])]);
        break;
      }
      case "move": {
        const moving = drag.base.nodes.filter((node) => drag.ids.includes(node.id) && !node.locked);
        const box = unionBox(moving.map(nodeBounds));
        if (!box) break;
        // Shift keeps the move straight.
        const wanted = event.shiftKey ? (Math.abs(delta.x) > Math.abs(delta.y) ? { x: delta.x, y: 0 } : { x: 0, y: delta.y }) : delta;
        const others = event.altKey ? [] : drag.base.nodes.filter((node) => !moving.includes(node)).map(nodeBounds);
        const snapped = snapMove(box, wanted, others, grid, 6 * px);
        if (event.shiftKey) snapped.delta = { x: wanted.x === 0 ? 0 : snapped.delta.x, y: wanted.y === 0 ? 0 : snapped.delta.y };
        setOverlay({ guides: snapped.guides });
        show(moveNodes(drag.base, drag.ids, snapped.delta));
        break;
      }
      case "resize":
        show(updateNodes(drag.base, [drag.node.id], resizeBox(drag.node, drag.handle, delta, { grid, keepShape: event.shiftKey })));
        break;
      case "rotate": {
        const center = centerOf(drag.node);
        const angleOf = (at: Point) => (Math.atan2(at.y - center.y, at.x - center.x) * 180) / Math.PI;
        const angle = drag.node.rotation + angleOf(point) - angleOf(drag.start);
        const step = event.altKey ? 1 : 15;
        show(updateNodes(drag.base, [drag.node.id], { rotation: ((Math.round(angle / step) * step) % 360 + 360) % 360 }));
        break;
      }
      case "connect": {
        const from = anchorOf(drag.from);
        const target = from && attachAt(point, from, drag.from.nodeId);
        setOverlay({ line: draftLine(drag.from, point, target, routeType), target });
        break;
      }
      case "end": {
        const fixed = anchorOf(drag.fixed);
        const target = fixed && attachAt(point, fixed, drag.fixed.nodeId);
        const type = edges.find((edge) => edge.id === drag.edgeId)?.routeType ?? routeType;
        setOverlay({ line: draftLine(drag.fixed, point, target, type, drag.end === "source"), target });
        break;
      }
      case "bend": {
        const type = edges.find((edge) => edge.id === drag.edgeId)?.routeType ?? routeType;
        show(updateEdges(drag.base, [drag.edgeId], { controlPoints: bendThrough(point, drag.route, type) }));
        break;
      }
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const drag = dragRef.current;
    if (!drag) return;
    const point = toWorld(position(event), view);
    stopDrag();

    if (!drag.moved) {
      const id = drag.kind === "move" ? drag.clicked : drag.kind === "edge" || drag.kind === "bend" ? drag.edgeId : drag.kind;
      const now = event.timeStamp;
      const twice = lastClick.current.id === id && now - lastClick.current.at < DOUBLE_CLICK;
      lastClick.current = { id: twice ? "" : id, at: now };
      if (drag.kind === "move") {
        if (twice) onEdit(id);
        else if (drag.single && selection.length > 1) onSelect([id]);
      } else if (drag.kind === "edge" || drag.kind === "bend") {
        if (twice) onEdit(id);
      } else if (drag.kind === "marquee") {
        if (twice) {
          const node = makeNode(diagram, "process", point);
          onChange(addNode(diagram, node), { select: [node.id] });
          onEdit(node.id);
        } else onSelect(drag.keep);
      } else if (drag.kind === "pan" && event.pointerType === "touch") onSelect([]);
      else if (drag.kind === "connect") {
        // A click on a dot adds the next step on that side.
        const from = anchorOf(drag.from);
        if (from) {
          const gap = Math.abs(from.dx) > 0.5 ? 60 + 80 : 60 + 40;
          addConnectedStep(drag.from, { x: from.x + from.dx * gap, y: from.y + from.dy * gap }, drag.base);
        }
      }
      return;
    }

    if (drag.next) {
      onChange(drag.next, { from: drag.base });
      return;
    }
    if (drag.kind === "connect") {
      const from = anchorOf(drag.from);
      const target = from && attachAt(point, from, drag.from.nodeId);
      if (target) {
        const joined = addEdge(diagram, drag.from, target, routeType);
        onChange(joined.diagram, { select: [joined.id] });
      } else if (nodeAt(point, 24 * px)?.id !== drag.from.nodeId) addConnectedStep(drag.from, point, drag.base);
    }
    if (drag.kind === "end") {
      const fixed = anchorOf(drag.fixed);
      const target = fixed && attachAt(point, fixed, drag.fixed.nodeId);
      if (!target) return;
      const patch =
        drag.end === "source"
          ? { sourceNodeId: target.nodeId, sourceAnchor: target.side }
          : { targetNodeId: target.nodeId, targetAnchor: target.side };
      onChange(updateEdges(diagram, [drag.edgeId], { ...patch, controlPoints: [] }));
    }
  };

  /* ---------- text ---------- */

  const editedNode = nodes.find((node) => node.id === editing);
  const editedEdge = edges.find((edge) => edge.id === editing);
  const editedRoute = editedEdge && routes.get(editedEdge.id);
  const toScreen = (box: Box): Box => ({
    x: box.x * view.zoom + view.panX,
    y: box.y * view.zoom + view.panY,
    width: box.width * view.zoom,
    height: box.height * view.zoom,
  });
  const finishText = (id: string, text: string | null) => {
    onEdit(null);
    canvasRef.current?.focus({ preventScroll: true });
    if (text === null) return;
    const node = nodes.find((item) => item.id === id);
    const edge = edges.find((item) => item.id === id);
    if (node && node.text !== text) onChange(growToFit(updateNodes(diagram, [id], { text }), id));
    if (edge && edge.label !== text) onChange(updateEdges(diagram, [id], { label: text.trim() }));
  };

  /* ---------- drawing ---------- */

  const dotsFor =
    dragging === null && !hand && !editing
      ? nodes.filter((node) => node.id === hovered || node.id === only?.id)
      : [];
  const gridStep = diagram.gridSize * (view.zoom < 0.5 ? 4 : 1);
  const cursor = dragging === "pan" ? "grabbing" : hand || space ? "grab" : dragging === "connect" ? "crosshair" : "default";
  const targetNode = overlay?.target && nodes.find((node) => node.id === overlay.target?.nodeId);

  return (
    <div
      ref={canvasRef}
      tabIndex={0}
      role="application"
      aria-label="Flowchart canvas"
      data-testid="canvas"
      className="relative size-full touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
      style={{ background: paper, cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={(event) => {
        pointers.current.delete(event.pointerId);
        cancelDrag();
      }}
      onPointerLeave={() => setHovered(null)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && dragRef.current) {
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          cancelDrag();
        }
      }}
    >
      <svg className="absolute inset-0 size-full">
        {diagram.gridVisible && (
          <>
            <defs>
              <pattern
                id="flowchart-grid"
                width={gridStep}
                height={gridStep}
                patternUnits="userSpaceOnUse"
                patternTransform={`translate(${view.panX} ${view.panY}) scale(${view.zoom})`}
              >
                <circle cx={0} cy={0} r={1.1 * px} fill="var(--color-muted-foreground)" opacity={0.45} />
                <circle cx={gridStep} cy={0} r={1.1 * px} fill="var(--color-muted-foreground)" opacity={0.45} />
                <circle cx={0} cy={gridStep} r={1.1 * px} fill="var(--color-muted-foreground)" opacity={0.45} />
                <circle cx={gridStep} cy={gridStep} r={1.1 * px} fill="var(--color-muted-foreground)" opacity={0.45} />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#flowchart-grid)" />
          </>
        )}
        <g transform={`translate(${view.panX} ${view.panY}) scale(${view.zoom})`}>
          {sortedEdges.map((edge) => {
            const route = routes.get(edge.id);
            if (!route) return null;
            const label = edge.label.trim() ? labelBox(edge, route) : null;
            return (
              <g key={edge.id} data-part="edge" data-id={edge.id} className="cursor-pointer">
                <path d={route.d} fill="none" stroke="transparent" strokeWidth={Math.max(edge.style.strokeWidth, 14 * px)} pointerEvents="stroke" />
                {selection.includes(edge.id) && (
                  <path d={route.d} fill="none" stroke="var(--color-brand)" strokeOpacity={0.3} strokeWidth={edge.style.strokeWidth + 6 * px} />
                )}
                <EdgeView edge={edge} route={route} paper={paper} dark={dark} hideText={editing === edge.id} />
                {label && <rect {...label} fill="transparent" />}
              </g>
            );
          })}

          {sortedNodes.map((node) => (
            <g key={node.id} data-part="node" data-id={node.id} className={node.locked ? undefined : "cursor-move"}>
              <rect
                x={node.x}
                y={node.y}
                width={node.width}
                height={node.height}
                fill="transparent"
                transform={node.rotation ? `rotate(${node.rotation} ${node.x + node.width / 2} ${node.y + node.height / 2})` : undefined}
              />
              <NodeView node={node} dark={dark} hideText={editing === node.id} />
            </g>
          ))}

          {selectedNodes.map((node) => (
            <rect
              key={node.id}
              data-testid="selected"
              x={node.x - 4 * px}
              y={node.y - 4 * px}
              width={node.width + 8 * px}
              height={node.height + 8 * px}
              rx={3 * px}
              fill="none"
              stroke="var(--color-brand)"
              strokeWidth={1.5 * px}
              strokeDasharray={node.locked ? `${4 * px} ${3 * px}` : undefined}
              transform={node.rotation ? `rotate(${node.rotation} ${node.x + node.width / 2} ${node.y + node.height / 2})` : undefined}
              pointerEvents="none"
            />
          ))}

          {only && !only.locked && !editing && dragging !== "move" && <NodeHandles node={only} px={px} />}

          {dotsFor.map((node) =>
            ANCHORS.map((side) => {
              const anchor = anchorAt(node, side);
              const out = 14 * px;
              const [x, y] = [anchor.x + anchor.dx * out, anchor.y + anchor.dy * out];
              return (
                <g key={`${node.id}${side}`} data-part="anchor" data-id={node.id} data-value={side} className="group cursor-crosshair">
                  <title>Drag to connect, click to add a step</title>
                  <circle cx={x} cy={y} r={10 * px} fill="transparent" />
                  <circle
                    cx={x}
                    cy={y}
                    r={4.5 * px}
                    strokeWidth={1.5 * px}
                    className="fill-card stroke-brand group-hover:fill-brand"
                  />
                </g>
              );
            }),
          )}

          {onlyEdge && onlyRoute && !editing && dragging !== "end" && (
            <>
              {(["source", "target"] as const).map((end) => {
                const at = end === "source" ? onlyRoute.start : onlyRoute.end;
                return (
                  <circle
                    key={end}
                    data-part="end"
                    data-id={onlyEdge.id}
                    data-value={end}
                    cx={at.x}
                    cy={at.y}
                    r={6 * px}
                    strokeWidth={1.5 * px}
                    className="cursor-grab fill-card stroke-brand"
                  >
                    <title>Drag to another shape</title>
                  </circle>
                );
              })}
              <rect
                data-part="bend"
                data-id={onlyEdge.id}
                x={onlyRoute.middle.x - 5 * px}
                y={onlyRoute.middle.y - 5 * px + (onlyEdge.label ? 20 * px : 0)}
                width={10 * px}
                height={10 * px}
                rx={2 * px}
                strokeWidth={1.5 * px}
                className="cursor-move fill-card stroke-brand"
              >
                <title>Drag to bend, double-click to write a label</title>
              </rect>
            </>
          )}

          {targetNode && (
            <>
              <rect
                {...nodeBounds(targetNode)}
                fill="var(--color-brand)"
                fillOpacity={0.12}
                stroke="var(--color-brand)"
                strokeWidth={2 * px}
                rx={4 * px}
                pointerEvents="none"
              />
              {overlay?.target && (
                <circle
                  cx={anchorAt(targetNode, overlay.target.side).x}
                  cy={anchorAt(targetNode, overlay.target.side).y}
                  r={5 * px}
                  fill="var(--color-brand)"
                  pointerEvents="none"
                />
              )}
            </>
          )}
          {overlay?.line && (
            <path d={overlay.line} fill="none" stroke="var(--color-brand)" strokeWidth={2 * px} strokeDasharray={`${6 * px} ${4 * px}`} pointerEvents="none" />
          )}
          {overlay?.marquee && (
            <rect {...overlay.marquee} fill="var(--color-brand)" fillOpacity={0.08} stroke="var(--color-brand)" strokeWidth={px} pointerEvents="none" />
          )}
          {overlay?.guides?.map(({ axis, at }) => (
            <line
              key={axis}
              {...(axis === "x"
                ? { x1: at, x2: at, y1: -view.panY * px, y2: (-view.panY + 4000) * px }
                : { y1: at, y2: at, x1: -view.panX * px, x2: (-view.panX + 4000) * px })}
              stroke="var(--color-marigold)"
              strokeWidth={1.5 * px}
              pointerEvents="none"
            />
          ))}
        </g>
      </svg>

      {editedNode && (
        <TextEditor
          key={editedNode.id}
          label="Shape text"
          box={(() => {
            const area = textArea(editedNode);
            return toScreen({ ...area, x: editedNode.x + area.x - 4, y: editedNode.y + area.y, width: area.width + 8 });
          })()}
          text={editedNode.text}
          fontSize={editedNode.style.fontSize * view.zoom}
          bold={editedNode.style.fontWeight === "bold"}
          align={editedNode.style.textAlign}
          onDone={(text) => finishText(editedNode.id, text)}
        />
      )}
      {editedEdge && editedRoute && (
        <TextEditor
          key={editedEdge.id}
          label="Line label"
          box={{
            x: editedRoute.middle.x * view.zoom + view.panX - 70,
            y: editedRoute.middle.y * view.zoom + view.panY - 15,
            width: 140,
            height: 30,
          }}
          text={editedEdge.label}
          fontSize={Math.max(12, LABEL_SIZE * view.zoom)}
          bold={false}
          align="center"
          onDone={(text) => finishText(editedEdge.id, text)}
        />
      )}
    </div>
  );
}

function NodeHandles({ node, px }: { node: FlowchartNode; px: number }) {
  const { x, y, width, height, rotation } = node;
  const pad = 4 * px;
  const thick = 8 * px;
  return (
    <g transform={rotation ? `rotate(${rotation} ${x + width / 2} ${y + height / 2})` : undefined}>
      {HANDLES.map(([hx, hy], i) => {
        const cx = x + (width * (hx + 1)) / 2 + hx * pad;
        const cy = y + (height * (hy + 1)) / 2 + hy * pad;
        const cursor = hx === 0 ? "ns-resize" : hy === 0 ? "ew-resize" : hx === hy ? "nwse-resize" : "nesw-resize";
        // Whole sides can be dragged; only corners are drawn, so the connection dots stay free.
        return hx === 0 || hy === 0 ? (
          <rect
            key={i}
            data-part="resize"
            data-id={node.id}
            data-value={i}
            x={hx === 0 ? x : cx - thick / 2}
            y={hy === 0 ? y : cy - thick / 2}
            width={hx === 0 ? width : thick}
            height={hy === 0 ? height : thick}
            fill="transparent"
            style={{ cursor }}
          />
        ) : (
          <rect
            key={i}
            data-part="resize"
            data-id={node.id}
            data-value={i}
            x={cx - 5 * px}
            y={cy - 5 * px}
            width={10 * px}
            height={10 * px}
            rx={2 * px}
            strokeWidth={1.5 * px}
            className="fill-card stroke-brand"
            style={{ cursor }}
          />
        );
      })}
      <circle
        data-part="rotate"
        data-id={node.id}
        cx={x + width + 22 * px}
        cy={y - 22 * px}
        r={6 * px}
        strokeWidth={1.5 * px}
        className="cursor-grab fill-marigold stroke-card"
      >
        <title>Drag to rotate</title>
      </circle>
    </g>
  );
}

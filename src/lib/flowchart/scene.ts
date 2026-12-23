import { WHITE } from "./constants";
import { centerOf, nodeBounds, unionBox, type Box } from "./geometry";
import { routeEdge, type Route } from "./routing";
import { getShapeOverlays, getShapePath, isOpenShape } from "./shapes";
import { textArea, textWidth, wrapText } from "./text-layout";
import type { ArrowHead, FlowchartDiagram, FlowchartEdge, FlowchartNode, Point } from "./types";

/**
 * What a diagram looks like, as plain paths and lines of text. The editor, SVG
 * and PDF all draw from this, so exports match the screen.
 */

export interface PathPart {
  kind: "path";
  d: string;
  /** Offset of the path. */
  x: number;
  y: number;
  fill: string | null;
  stroke: string | null;
  width: number;
  dash: number[];
  opacity: number;
}

export interface TextPart {
  kind: "text";
  lines: string[];
  x: number;
  /** Baseline of the first line. */
  y: number;
  lineHeight: number;
  size: number;
  bold: boolean;
  color: string;
  align: "left" | "center" | "right";
  opacity: number;
}

export type Part = PathPart | TextPart;

export interface Drawing {
  parts: Part[];
  /** Clockwise degrees around a center. */
  rotation: number;
  center: Point;
}

const isClear = (color: string) => color === "transparent" || color === "none";

export function drawNode(node: FlowchartNode): Drawing {
  const { x, y, width, height, style } = node;
  const path = (d: string, fill: string | null, strokeWidth: number): PathPart => ({
    kind: "path",
    d,
    x,
    y,
    fill,
    stroke: strokeWidth > 0 ? style.stroke : null,
    width: strokeWidth,
    dash: [],
    opacity: style.opacity,
  });
  const filled = !isOpenShape(node.shape) && !isClear(style.fill);
  const parts: Part[] = [
    path(getShapePath(node.shape, width, height), filled ? style.fill : null, style.strokeWidth),
    ...getShapeOverlays(node.shape, width, height).map((d) => path(d, null, style.strokeWidth)),
  ];
  if (node.text.trim()) {
    const area = textArea(node);
    const bold = style.fontWeight === "bold";
    const lines = wrapText(node.text, area.width, (text) => textWidth(text, style.fontSize, bold));
    const lineHeight = style.fontSize * 1.3;
    const part = style.textAlign === "left" ? 0 : style.textAlign === "right" ? 1 : 0.5;
    parts.push({
      kind: "text",
      lines,
      x: x + area.x + area.width * part,
      y: y + area.y + area.height / 2 - ((lines.length - 1) * lineHeight) / 2 + style.fontSize * 0.35,
      lineHeight,
      size: style.fontSize,
      bold,
      color: style.textColor,
      align: style.textAlign,
      opacity: style.opacity,
    });
  }
  return { parts, rotation: node.rotation, center: centerOf(node) };
}

/** An arrowhead with its tip at `tip`, pointing away from `from`. */
function arrowPath(type: ArrowHead, tip: Point, from: Point, size: number): string {
  const length = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const ux = (tip.x - from.x) / length;
  const uy = (tip.y - from.y) / length;
  const p = (back: number, side: number) =>
    `${(tip.x - ux * back * size - uy * side * size).toFixed(2)} ${(tip.y - uy * back * size + ux * side * size).toFixed(2)}`;
  switch (type) {
    case "diamond":
      return `M ${p(0, 0)} L ${p(0.6, 0.4)} L ${p(1.2, 0)} L ${p(0.6, -0.4)} Z`;
    case "circle": {
      const r = (size * 0.4).toFixed(2);
      return `M ${p(0, 0)} A ${r} ${r} 0 1 1 ${p(0.8, 0)} A ${r} ${r} 0 1 1 ${p(0, 0)} Z`;
    }
    case "arrow":
      return `M ${p(1, 0.45)} L ${p(0, 0)} L ${p(1, -0.45)}`;
    default:
      return `M ${p(0, 0)} L ${p(1, 0.45)} L ${p(1, -0.45)} Z`;
  }
}

/** Stop the line inside its filled arrowheads, so thick lines don't stick out past the tip. */
function trimmed(route: Route, atStart: number, atEnd: number): string {
  const back = (tip: Point, from: Point, by: number) => {
    const length = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
    const part = Math.min(by, length * 0.9) / length;
    return `${(tip.x + (from.x - tip.x) * part).toFixed(2)} ${(tip.y + (from.y - tip.y) * part).toFixed(2)}`;
  };
  let { d } = route;
  if (atEnd > 0) d = d.replace(/\S+ \S+$/, back(route.end, route.beforeEnd, atEnd));
  if (atStart > 0) d = d.replace(/^M \S+ \S+/, `M ${back(route.start, route.afterStart, atStart)}`);
  return d;
}

export const LABEL_SIZE = 12;

export function drawEdge(edge: FlowchartEdge, route: Route, paper: string | null): Drawing {
  const { style } = edge;
  const base = { kind: "path" as const, x: 0, y: 0, opacity: style.opacity, width: style.strokeWidth };
  const scale = Math.max(1, style.strokeWidth / 2);
  const size = 7 + style.strokeWidth * 2;
  const trim = (type: ArrowHead) => (type === "none" || type === "arrow" ? 0 : size * 0.7);
  const parts: Part[] = [
    {
      ...base,
      d: trimmed(route, trim(style.arrowTail), trim(style.arrowHead)),
      fill: null,
      stroke: style.stroke,
      dash: style.dashArray.split(/\s+/).filter(Boolean).map((value) => Number(value) * scale),
    },
  ];
  for (const [type, tip, from] of [
    [style.arrowHead, route.end, route.beforeEnd],
    [style.arrowTail, route.start, route.afterStart],
  ] as const) {
    if (type === "none") continue;
    const open = type === "arrow";
    parts.push({
      ...base,
      d: arrowPath(type, tip, from, size),
      fill: open ? null : style.stroke,
      stroke: style.stroke,
      width: open ? style.strokeWidth : 0.5,
      dash: [],
    });
  }
  if (edge.label.trim()) {
    const lines = edge.label.split("\n");
    const lineHeight = LABEL_SIZE * 1.3;
    const box = labelBox(edge, route);
    if (paper) {
      parts.push({
        ...base,
        d: `M 0 0 H ${box.width.toFixed(2)} V ${box.height.toFixed(2)} H 0 Z`,
        x: box.x,
        y: box.y,
        fill: paper,
        stroke: null,
        dash: [],
        opacity: 1,
      });
    }
    parts.push({
      kind: "text",
      lines,
      x: route.middle.x,
      y: route.middle.y - ((lines.length - 1) * lineHeight) / 2 + LABEL_SIZE * 0.35,
      lineHeight,
      size: LABEL_SIZE,
      bold: false,
      color: "#111827",
      align: "center",
      opacity: 1,
    });
  }
  return { parts, rotation: 0, center: route.middle };
}

export function labelBox(edge: FlowchartEdge, route: Route): Box {
  const lines = edge.label.split("\n");
  const width = Math.max(...lines.map((line) => textWidth(line, LABEL_SIZE, false))) + 8;
  const height = lines.length * LABEL_SIZE * 1.3 + 4;
  return { x: route.middle.x - width / 2, y: route.middle.y - height / 2, width, height };
}

export const byDepth = <T extends { zIndex: number }>(items: T[]): T[] => [...items].sort((a, b) => a.zIndex - b.zIndex);

/** Numbers in path data, as points. Good enough for bounds: curves stay within their control points. */
function pathBox(route: Route): Box {
  const numbers = route.d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const xs = numbers.filter((_, i) => i % 2 === 0);
  const ys = numbers.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Everything visible, lines and labels included. */
export function diagramBounds(diagram: FlowchartDiagram): Box | null {
  const boxes = diagram.nodes.map(nodeBounds);
  for (const edge of diagram.edges) {
    const route = routeEdge(edge, diagram.nodes);
    if (!route) continue;
    boxes.push(pathBox(route));
    if (edge.label.trim()) boxes.push(labelBox(edge, route));
  }
  return unionBox(boxes);
}

/** Lines first, so shapes cover their ends. `paper` null leaves the background open. */
export function drawDiagram(diagram: FlowchartDiagram, paper: string | null = WHITE): Drawing[] {
  return [
    ...byDepth(diagram.edges).flatMap((edge) => {
      const route = routeEdge(edge, diagram.nodes);
      return route ? [drawEdge(edge, route, paper)] : [];
    }),
    ...byDepth(diagram.nodes).map(drawNode),
  ];
}

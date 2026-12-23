import { MIN_NODE_SIZE, ZOOM_MAX, ZOOM_MIN } from "./constants";
import { pointInset } from "./shapes";
import type { AnchorPosition, FlowchartNode, Point, Viewport } from "./types";

export interface Box extends Point {
  width: number;
  height: number;
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const snap = (value: number, step: number) => Math.round(value / step) * step;

export function rotatePoint(point: Point, center: Point, degrees: number): Point {
  if (degrees === 0) return point;
  const angle = (degrees * Math.PI) / 180;
  const x = point.x - center.x;
  const y = point.y - center.y;
  return {
    x: center.x + x * Math.cos(angle) - y * Math.sin(angle),
    y: center.y + x * Math.sin(angle) + y * Math.cos(angle),
  };
}

export const centerOf = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** The upright box around a node, also when it is rotated. */
export function nodeBounds(node: FlowchartNode): Box {
  if (node.rotation % 180 === 0) return { x: node.x, y: node.y, width: node.width, height: node.height };
  const center = centerOf(node);
  const angle = (node.rotation * Math.PI) / 180;
  const width = Math.abs(node.width * Math.cos(angle)) + Math.abs(node.height * Math.sin(angle));
  const height = Math.abs(node.width * Math.sin(angle)) + Math.abs(node.height * Math.cos(angle));
  return { x: center.x - width / 2, y: center.y - height / 2, width, height };
}

export function unionBox(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

export function boxFromPoints(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export const contains = (box: Box, { x, y }: Point) =>
  x >= box.x && y >= box.y && x <= box.x + box.width && y <= box.y + box.height;

/* Anchors: the four points on a shape where lines attach. */

export const ANCHORS: AnchorPosition[] = ["top", "right", "bottom", "left"];

export interface Anchor extends Point {
  /** Unit vector pointing away from the shape. */
  dx: number;
  dy: number;
}

const DIRECTIONS: Record<AnchorPosition, [number, number]> = {
  top: [0, -1],
  right: [1, 0],
  bottom: [0, 1],
  left: [-1, 0],
};

export function anchorAt(node: FlowchartNode, side: AnchorPosition): Anchor {
  const [dx, dy] = DIRECTIONS[side];
  const center = centerOf(node);
  let halfWidth = node.width / 2;
  let halfHeight = node.height / 2;
  // Slanted and round shapes don't reach the edge of their box everywhere.
  const inset = pointInset(node.shape, node.width, node.height);
  halfWidth -= inset;
  if (node.shape === "decision") halfHeight -= inset;
  if (node.shape === "io") halfWidth -= node.width * 0.075;
  if (node.shape === "connector") halfWidth = halfHeight = Math.min(halfWidth, halfHeight);
  if (node.shape === "manual-input" && side === "top") halfHeight -= node.height * 0.1;
  if (node.shape === "document" && side === "bottom") halfHeight -= node.height * 0.12;
  const point = rotatePoint({ x: center.x + dx * halfWidth, y: center.y + dy * halfHeight }, center, node.rotation);
  const direction = rotatePoint({ x: dx, y: dy }, { x: 0, y: 0 }, node.rotation);
  return { ...point, dx: direction.x, dy: direction.y };
}

export function nearestAnchor(node: FlowchartNode, point: Point): AnchorPosition {
  const distance = (side: AnchorPosition) => {
    const at = anchorAt(node, side);
    return Math.hypot(at.x - point.x, at.y - point.y);
  };
  return ANCHORS.reduce((best, side) => (distance(side) < distance(best) ? side : best));
}

/** The side of `node` that faces a point, for lines dropped on the middle of a shape. */
export function facingAnchor(node: FlowchartNode, from: Point): AnchorPosition {
  const center = centerOf(node);
  const score = (side: AnchorPosition) => {
    const { dx, dy } = anchorAt(node, side);
    return (dx * (from.x - center.x)) / node.width + (dy * (from.y - center.y)) / node.height;
  };
  return ANCHORS.reduce((best, side) => (score(side) > score(best) ? side : best));
}

/* Viewport */

export function toWorld(screen: Point, view: Viewport): Point {
  return { x: (screen.x - view.panX) / view.zoom, y: (screen.y - view.panY) / view.zoom };
}

/** Zoom while the given screen point stays where it is. */
export function zoomAt(view: Viewport, zoom: number, screen: Point): Viewport {
  const next = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
  const world = toWorld(screen, view);
  return { zoom: next, panX: screen.x - world.x * next, panY: screen.y - world.y * next };
}

export function fitView(box: Box | null, size: { width: number; height: number }, padding = 48): Viewport {
  if (!box || size.width === 0) return { zoom: 1, panX: 0, panY: 0 };
  const zoom = clamp(
    Math.min((size.width - padding * 2) / box.width, (size.height - padding * 2) / box.height),
    ZOOM_MIN,
    1.25,
  );
  const center = centerOf(box);
  return { zoom, panX: size.width / 2 - center.x * zoom, panY: size.height / 2 - center.y * zoom };
}

/* Moving and resizing */

export interface Guide {
  axis: "x" | "y";
  at: number;
}

/**
 * Adjust a move so that the box lines up with another shape, or else with the grid.
 * `reach` is how close edges or centers must be to line up.
 */
export function snapMove(
  box: Box,
  delta: Point,
  others: Box[],
  grid: number | null,
  reach: number,
): { delta: Point; guides: Guide[] } {
  const guides: Guide[] = [];
  const along = (axis: "x" | "y") => {
    const size = axis === "x" ? "width" : "height";
    const start = box[axis] + delta[axis];
    let best: { shift: number; at: number } | null = null;
    for (const other of others) {
      const targets = [0, 0.5, 1].map((part) => other[axis] + other[size] * part);
      for (const part of [0, 0.5, 1]) {
        const mine = start + box[size] * part;
        for (const [i, at] of targets.entries()) {
          // Centers line up with centers, edges with edges.
          if ((part === 0.5) !== (i === 1)) continue;
          const shift = at - mine;
          if (Math.abs(shift) <= reach && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, at };
        }
      }
    }
    if (best) {
      guides.push({ axis, at: best.at });
      return delta[axis] + best.shift;
    }
    return grid ? snap(start, grid) - box[axis] : delta[axis];
  };
  return { delta: { x: along("x"), y: along("y") }, guides };
}

/** Which way a resize handle points: -1, 0 or 1 on each axis. */
export type Handle = [-1 | 0 | 1, -1 | 0 | 1];

export const HANDLES: Handle[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
];

/** Drag a handle of a (possibly rotated) box; the opposite side stays in place. */
export function resizeBox(
  box: Box & { rotation: number },
  [hx, hy]: Handle,
  delta: Point,
  { grid = null, keepShape = false }: { grid?: number | null; keepShape?: boolean } = {},
): Box {
  const local = rotatePoint(delta, { x: 0, y: 0 }, -box.rotation);
  const straight = box.rotation === 0;
  const size = (length: number, direction: number, moved: number, start: number) => {
    if (direction === 0) return length;
    let next = length + direction * moved;
    if (grid && straight) {
      const edge = snap(direction > 0 ? start + next : start + length - next, grid);
      next = direction > 0 ? edge - start : start + length - edge;
    }
    return Math.max(MIN_NODE_SIZE, next);
  };
  let width = size(box.width, hx, local.x, box.x);
  let height = size(box.height, hy, local.y, box.y);
  if (keepShape) {
    const scale = hx === 0 ? height / box.height : hy === 0 ? width / box.width : Math.max(width / box.width, height / box.height);
    width = box.width * scale;
    height = box.height * scale;
  }
  const shift = rotatePoint(
    { x: (hx * (width - box.width)) / 2, y: (hy * (height - box.height)) / 2 },
    { x: 0, y: 0 },
    box.rotation,
  );
  const center = centerOf(box);
  return { x: center.x + shift.x - width / 2, y: center.y + shift.y - height / 2, width, height };
}

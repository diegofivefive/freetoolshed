import { anchorAt, nodeBounds, type Anchor, type Box } from "./geometry";
import type { FlowchartEdge, FlowchartNode, Point, RouteType } from "./types";

export interface Route {
  /** SVG path data. */
  d: string;
  start: Point;
  end: Point;
  /** Points just inside each end, which give the arrowheads their direction. */
  afterStart: Point;
  beforeEnd: Point;
  /** Where the label goes, and the handle for bending the line. */
  middle: Point;
}

/** How far lines run straight out of a shape before turning. */
const LEAD = 24;
const CORNER = 8;

const round = (value: number) => Math.round(value * 100) / 100;
const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function cubic(start: Point, a: Point, b: Point, end: Point): Route {
  const mix = (axis: "x" | "y") => (start[axis] + 3 * a[axis] + 3 * b[axis] + end[axis]) / 8;
  return {
    d: `M ${at(start)} C ${at(a)} ${at(b)} ${at(end)}`,
    start,
    end,
    afterStart: a,
    beforeEnd: b,
    middle: { x: mix("x"), y: mix("y") },
  };
}

function curveThrough(start: Point, control: Point, end: Point): Route {
  return {
    d: `M ${at(start)} Q ${at(control)} ${at(end)}`,
    start,
    end,
    afterStart: control,
    beforeEnd: control,
    middle: { x: (start.x + 2 * control.x + end.x) / 4, y: (start.y + 2 * control.y + end.y) / 4 },
  };
}

function polyline(points: Point[]): Route {
  const parts = [`M ${at(points[0])}`];
  let length = 0;
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
  let left = length / 2;
  let middle = points[0];
  for (let i = 1; i < points.length; i++) {
    const [from, to] = [points[i - 1], points[i]];
    const segment = distance(from, to);
    if (left >= 0 && left <= segment && segment > 0) {
      middle = { x: from.x + ((to.x - from.x) * left) / segment, y: from.y + ((to.y - from.y) * left) / segment };
    }
    left -= segment;
    const next = points[i + 1];
    if (!next) {
      parts.push(`L ${at(to)}`);
      continue;
    }
    const radius = Math.min(CORNER, segment / 2, distance(to, next) / 2);
    const toward = (target: Point) => {
      const d = distance(to, target) || 1;
      return { x: to.x + ((target.x - to.x) * radius) / d, y: to.y + ((target.y - to.y) * radius) / d };
    };
    parts.push(`L ${at(toward(from))} Q ${at(to)} ${at(toward(next))}`);
  }
  return {
    d: parts.join(" "),
    start: points[0],
    end: points[points.length - 1],
    afterStart: points[1],
    beforeEnd: points[points.length - 2],
    middle,
  };
}

/** Drop repeated points and points in the middle of a straight run. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const point of points) {
    const last = out[out.length - 1];
    if (last && distance(last, point) < 0.5) continue;
    const before = out[out.length - 2];
    if (before && last) {
      const sameX = Math.abs(before.x - last.x) < 0.5 && Math.abs(last.x - point.x) < 0.5;
      const sameY = Math.abs(before.y - last.y) < 0.5 && Math.abs(last.y - point.y) < 0.5;
      const forward = (last.x - before.x) * (point.x - last.x) + (last.y - before.y) * (point.y - last.y) >= 0;
      if ((sameX || sameY) && forward) out.pop();
    }
    out.push(point);
  }
  return out.length > 1 ? out : [points[0], points[points.length - 1]];
}

function crosses(a: Point, b: Point, box: Box): boolean {
  // A little slack, so lines may touch the edge they start from.
  const slack = 2;
  return (
    Math.max(a.x, b.x) > box.x + slack &&
    Math.min(a.x, b.x) < box.x + box.width - slack &&
    Math.max(a.y, b.y) > box.y + slack &&
    Math.min(a.y, b.y) < box.y + box.height - slack
  );
}

/** The way a line leaves. Rotated shapes use the nearest axis. */
function axisOf(anchor: Anchor): Point {
  return Math.abs(anchor.dx) >= Math.abs(anchor.dy)
    ? { x: Math.sign(anchor.dx), y: 0 }
    : { x: 0, y: Math.sign(anchor.dy) };
}

/** The first and last corner. Closer than two leads apart, facing sides meet halfway. */
function leads(source: Anchor, target: Anchor): [Point, Point] {
  const [out, into] = [axisOf(source), axisOf(target)];
  let length = LEAD;
  if (out.x === -into.x && out.y === -into.y) {
    const apart = (target.x - source.x) * out.x + (target.y - source.y) * out.y;
    if (apart > 0) length = Math.min(LEAD, apart / 2);
  }
  return [
    { x: source.x + out.x * length, y: source.y + out.y * length },
    { x: target.x + into.x * length, y: target.y + into.y * length },
  ];
}

/**
 * A line of horizontal and vertical parts. Tries the usual ways to connect two
 * points and keeps the best: around the shapes, with few corners, and short.
 */
function withCorners(source: Anchor, target: Anchor, ends: Box[], others: Box[], bend: Point | undefined): Point[] {
  const [a, b] = leads(source, target);
  const all = [...ends, { x: a.x, y: a.y, width: 0, height: 0 }, { x: b.x, y: b.y, width: 0, height: 0 }];
  const xs = bend
    ? [bend.x]
    : [
        (a.x + b.x) / 2,
        Math.min(...all.map((box) => box.x)) - LEAD,
        Math.max(...all.map((box) => box.x + box.width)) + LEAD,
      ];
  const ys = bend
    ? [bend.y]
    : [
        (a.y + b.y) / 2,
        Math.min(...all.map((box) => box.y)) - LEAD,
        Math.max(...all.map((box) => box.y + box.height)) + LEAD,
      ];
  const middles: Point[][] = [
    ...xs.map((x) => [{ x, y: a.y }, { x, y: b.y }]),
    ...ys.map((y) => [{ x: a.x, y }, { x: b.x, y }]),
  ];
  if (!bend) middles.push([{ x: b.x, y: a.y }], [{ x: a.x, y: b.y }]);

  let best: Point[] = [];
  let bestCost = Infinity;
  for (const middle of middles) {
    const points = simplify([source, a, ...middle, b, target]);
    let cost = 0;
    for (let i = 1; i < points.length; i++) {
      const [from, to] = [points[i - 1], points[i]];
      cost += distance(from, to) + 30;
      cost += ends.filter((box) => crosses(from, to, box)).length * 4000;
      cost += others.filter((box) => crosses(from, to, box)).length * 400;
      const next = points[i + 1];
      // Doubling back over itself.
      if (next && (to.x - from.x) * (next.x - to.x) + (to.y - from.y) * (next.y - to.y) < -0.5) cost += 8000;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = points;
    }
  }
  return best;
}

export function routeBetween(
  source: Anchor,
  target: Anchor,
  type: RouteType,
  { controlPoints = [], ends = [], others = [] }: { controlPoints?: Point[]; ends?: Box[]; others?: Box[] } = {},
): Route {
  if (controlPoints.length === 2) return cubic(source, controlPoints[0], controlPoints[1], target);
  if (controlPoints.length > 2) return polyline([source, ...controlPoints, target]);
  if (type === "orthogonal") return polyline(withCorners(source, target, ends, others, controlPoints[0]));
  if (controlPoints.length === 1) return curveThrough(source, controlPoints[0], target);
  if (type === "straight") return polyline([source, target]);
  const reach = Math.min(200, Math.max(40, distance(source, target) * 0.4));
  return cubic(
    source,
    { x: source.x + source.dx * reach, y: source.y + source.dy * reach },
    { x: target.x + target.dx * reach, y: target.y + target.dy * reach },
    target,
  );
}

/** The route of a line, or null when one of its shapes is gone. */
export function routeEdge(edge: FlowchartEdge, nodes: FlowchartNode[]): Route | null {
  const source = nodes.find((node) => node.id === edge.sourceNodeId);
  const target = nodes.find((node) => node.id === edge.targetNodeId);
  if (!source || !target) return null;
  return routeBetween(anchorAt(source, edge.sourceAnchor), anchorAt(target, edge.targetAnchor), edge.routeType, {
    controlPoints: edge.controlPoints,
    ends: [nodeBounds(source), nodeBounds(target)],
    others: nodes.filter((node) => node !== source && node !== target && node.shape !== "comment").map(nodeBounds),
  });
}

/** Control points that make a line pass through the point its handle was dragged to. */
export function bendThrough(point: Point, route: Route, type: RouteType): Point[] {
  if (type === "orthogonal") return [point];
  const { start, end } = route;
  return [{ x: 2 * point.x - (start.x + end.x) / 2, y: 2 * point.y - (start.y + end.y) / 2 }];
}

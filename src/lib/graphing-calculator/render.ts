import type { KeyPoint } from "./analysis";
import { sampleFunction, sampleImplicit, sampleParametric, type Polyline } from "./curves";
import type { Curve } from "./rows";
import type { AngleMode, CanvasSize, Point, Viewport } from "./types";
import { axisTicks, worldToCanvas } from "./view";

export interface DrawnCurve {
  id: string;
  label: string;
  curve: Curve;
  color: number;
}

export interface Palette {
  background: string;
  text: string;
  line: string;
  curves: string[];
}

export interface Scene {
  size: CanvasSize;
  viewport: Viewport;
  curves: DrawnCurve[];
  tRange: [number, number];
  angle: AngleMode;
  piAxis: boolean;
  keyPoints: KeyPoint[];
  scatter: Point[];
}

/** The point on a polar curve. A negative r points the other way, as usual. */
export function polarPoint(r: (theta: number) => number, theta: number, angle: AngleMode): Point {
  const radians = angle === "degree" ? (theta * Math.PI) / 180 : theta;
  const radius = r(theta);
  return { x: radius * Math.cos(radians), y: radius * Math.sin(radians) };
}

function curveLines({ curve }: DrawnCurve, scene: Scene): Polyline[] {
  const { size, viewport, tRange, angle } = scene;
  switch (curve.kind) {
    case "function":
      return sampleFunction(curve.f, viewport, Math.max(200, Math.round(size.width * 0.75)));
    case "vertical":
      return Number.isFinite(curve.x)
        ? [[{ x: curve.x, y: viewport.yMin }, { x: curve.x, y: viewport.yMax }]]
        : [];
    case "polar":
      return sampleParametric((t) => polarPoint(curve.r, t, angle), tRange, viewport);
    case "parametric":
      return sampleParametric((t) => ({ x: curve.px(t), y: curve.py(t) }), tRange, viewport);
    case "implicit":
      return sampleImplicit(curve.f, viewport, Math.ceil(size.width / 6), Math.ceil(size.height / 6));
    default:
      return [];
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, scene: Scene, palette: Palette) {
  const { size, viewport, piAxis } = scene;
  const { width, height } = size;
  const ux = (viewport.xMax - viewport.xMin) / width;
  const uy = (viewport.yMax - viewport.yMin) / height;
  const xAxis = axisTicks(viewport.xMin, viewport.xMax, ux, 80, piAxis);
  const yAxis = axisTicks(viewport.yMin, viewport.yMax, uy, 60);
  const px = (x: number) => Math.round((x - viewport.xMin) / ux) + 0.5;
  const py = (y: number) => Math.round((viewport.yMax - y) / uy) + 0.5;

  const lines = (positions: number[], vertical: boolean) => {
    ctx.beginPath();
    for (const p of positions) {
      ctx.moveTo(vertical ? p : 0, vertical ? 0 : p);
      ctx.lineTo(vertical ? p : width, vertical ? height : p);
    }
    ctx.stroke();
  };
  const minor = (min: number, max: number, step: number) => {
    const first = Math.ceil(min / step);
    const last = Math.floor(max / step);
    return Array.from({ length: Math.min(400, Math.max(0, last - first + 1)) }, (_, i) => (first + i) * step);
  };
  const divisions = (step: number) => (Math.round(step / 10 ** Math.floor(Math.log10(step) + 1e-9)) === 2 ? 4 : 5);

  ctx.lineWidth = 1;
  ctx.strokeStyle = palette.line;
  ctx.globalAlpha = 0.4;
  lines(minor(viewport.xMin, viewport.xMax, xAxis.step / (piAxis ? 4 : divisions(xAxis.step))).map(px), true);
  lines(minor(viewport.yMin, viewport.yMax, yAxis.step / divisions(yAxis.step)).map(py), false);
  ctx.globalAlpha = 1;
  lines(xAxis.ticks.map((tick) => px(tick.value)), true);
  lines(yAxis.ticks.map((tick) => py(tick.value)), false);

  ctx.strokeStyle = palette.text;
  ctx.globalAlpha = 0.75;
  if (viewport.xMin <= 0 && viewport.xMax >= 0) lines([px(0)], true);
  if (viewport.yMin <= 0 && viewport.yMax >= 0) lines([py(0)], false);
  ctx.globalAlpha = 1;

  // Numbers sit by the axes, or at the edge when an axis is out of view.
  const font = getComputedStyle(document.body).fontFamily;
  ctx.font = `12px ${font}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = palette.background;
  ctx.fillStyle = palette.text;
  const label = (text: string, x: number, y: number) => {
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const labelY = Math.min(height - 18, Math.max(4, py(0) + 5));
  for (const tick of xAxis.ticks) {
    const x = px(tick.value);
    if (tick.value !== 0 && x > 14 && x < width - 14) label(tick.label, x, labelY);
  }
  ctx.textBaseline = "middle";
  const axisX = px(0) - 6;
  const widest = Math.max(0, ...yAxis.ticks.map((tick) => ctx.measureText(tick.label).width));
  const atLeft = axisX - widest < 4;
  ctx.textAlign = atLeft ? "left" : "right";
  const labelX = atLeft ? 5 : Math.min(width - 5, axisX);
  for (const tick of yAxis.ticks) {
    const y = py(tick.value);
    if (tick.value !== 0 && y > 10 && y < height - 10) label(tick.label, labelX, y);
  }
}

export function drawGraph(ctx: CanvasRenderingContext2D, scene: Scene, palette: Palette): void {
  const { size, viewport } = scene;
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, size.width, size.height);
  drawGrid(ctx, scene, palette);

  // Far-off points confuse some canvas implementations, so keep them near the edge.
  const limit = size.height * 3;
  const at = (p: Point) => {
    const { x, y } = worldToCanvas(p.x, p.y, viewport, size);
    return { x: Math.min(size.width + limit, Math.max(-limit, x)), y: Math.min(size.height + limit, Math.max(-limit, y)) };
  };

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const drawn of scene.curves) {
    const color = palette.curves[drawn.color] ?? palette.curves[0];
    const { curve } = drawn;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    if (curve.kind === "point") {
      if (Number.isFinite(curve.x) && Number.isFinite(curve.y)) dot(ctx, at(curve), 5, color, palette.background);
      continue;
    }
    const lines = curveLines(drawn, scene);
    if (curve.kind === "function" && curve.shade) {
      const edge = curve.shade === "below" ? size.height + limit : -limit;
      ctx.globalAlpha = 0.16;
      for (const line of lines) {
        if (line.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(at(line[0]).x, edge);
        for (const point of line) {
          const { x, y } = at(point);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(at(line[line.length - 1]).x, edge);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (curve.strict) ctx.setLineDash([8, 7]);
    }
    ctx.beginPath();
    for (const line of lines) {
      line.forEach((point, i) => {
        const { x, y } = at(point);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const point of scene.scatter) dot(ctx, at(point), 4.5, palette.text, palette.background);
  const colorOf = new Map(scene.curves.map((drawn) => [drawn.id, palette.curves[drawn.color]]));
  for (const point of scene.keyPoints) {
    const color = point.kind === "intersection" ? palette.text : (colorOf.get(point.rows[0]) ?? palette.text);
    dot(ctx, at(point), 4, palette.background, color);
  }
}

function dot(ctx: CanvasRenderingContext2D, { x, y }: Point, radius: number, fill: string, ring: string) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ring;
  ctx.stroke();
}

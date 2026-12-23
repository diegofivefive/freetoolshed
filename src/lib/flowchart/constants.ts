import type { ArrowHead, EdgeStyle, FlowchartDiagram, NodeShapeType, NodeStyle, RouteType } from "./types";

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
export const MAX_UNDO = 100;
export const GRID_SIZES = [10, 20, 40];
export const MIN_NODE_SIZE = 20;
export const WHITE = "#ffffff";

/** Available on every system, so the drawing looks the same in exported files. */
export const FONT_FAMILY = "Helvetica, Arial, sans-serif";

export const DEFAULT_NODE_STYLE: NodeStyle = {
  fill: WHITE,
  stroke: "#374151",
  strokeWidth: 1.5,
  fontSize: 14,
  fontWeight: "normal",
  textAlign: "center",
  textColor: "#111827",
  opacity: 1,
};

export const DEFAULT_EDGE_STYLE: EdgeStyle = {
  stroke: "#374151",
  strokeWidth: 1.5,
  dashArray: "",
  arrowHead: "filled-arrow",
  arrowTail: "none",
  opacity: 1,
};

export interface ShapePreset {
  type: NodeShapeType;
  label: string;
  /** What the symbol stands for. */
  meaning: string;
  width: number;
  height: number;
  fill: string;
}

export const SHAPES: ShapePreset[] = [
  { type: "terminal", label: "Start or end", meaning: "Where the process starts or stops", width: 160, height: 60, fill: "#d1fae5" },
  { type: "process", label: "Step", meaning: "Something that is done", width: 160, height: 80, fill: WHITE },
  { type: "decision", label: "Decision", meaning: "A question with two or more answers", width: 160, height: 120, fill: "#fef9c3" },
  { type: "io", label: "Input or output", meaning: "Information going in or out", width: 160, height: 80, fill: "#dbeafe" },
  { type: "document", label: "Document", meaning: "A form, letter or report", width: 160, height: 80, fill: "#fce7f3" },
  { type: "predefined-process", label: "Subprocess", meaning: "A process described elsewhere", width: 160, height: 80, fill: "#ede9fe" },
  { type: "manual-input", label: "Manual input", meaning: "Information typed in by hand", width: 160, height: 80, fill: "#ccfbf1" },
  { type: "preparation", label: "Preparation", meaning: "Setup before the next step", width: 160, height: 80, fill: "#fef3c7" },
  { type: "database", label: "Database", meaning: "Stored information", width: 120, height: 100, fill: "#e0f2fe" },
  { type: "connector", label: "Connector", meaning: "A jump to another part of the chart", width: 40, height: 40, fill: WHITE },
  { type: "comment", label: "Note", meaning: "A remark beside the chart", width: 160, height: 80, fill: "transparent" },
];

export function shapePreset(type: NodeShapeType): ShapePreset {
  return SHAPES.find((shape) => shape.type === type) ?? SHAPES[1];
}

export const DASHES = [
  { label: "Solid", value: "none" },
  { label: "Dashed", value: "8 4" },
  { label: "Dotted", value: "2 4" },
  { label: "Dash and dot", value: "8 4 2 4" },
];

export const ARROW_HEADS: { label: string; value: ArrowHead }[] = [
  { label: "Nothing", value: "none" },
  { label: "Arrow", value: "filled-arrow" },
  { label: "Open arrow", value: "arrow" },
  { label: "Diamond", value: "diamond" },
  { label: "Dot", value: "circle" },
];

export const ROUTES: { label: string; value: RouteType }[] = [
  { label: "Corners", value: "orthogonal" },
  { label: "Curve", value: "bezier" },
  { label: "Straight", value: "straight" },
];

export const FILL_COLORS: [string, string][] = [
  [WHITE, "White"],
  ["#f3f4f6", "Gray"],
  ["#d1fae5", "Green"],
  ["#ccfbf1", "Teal"],
  ["#dbeafe", "Blue"],
  ["#ede9fe", "Purple"],
  ["#fce7f3", "Pink"],
  ["#ffedd5", "Orange"],
  ["#fef9c3", "Yellow"],
];

export const LINE_COLORS: [string, string][] = [
  ["#111827", "Black"],
  ["#374151", "Dark gray"],
  ["#9ca3af", "Gray"],
  ["#059669", "Green"],
  ["#0891b2", "Teal"],
  ["#2563eb", "Blue"],
  ["#7c3aed", "Purple"],
  ["#db2777", "Pink"],
  ["#d97706", "Orange"],
];

export function newId(): string {
  return crypto.randomUUID();
}

export function emptyDiagram(): FlowchartDiagram {
  return {
    id: newId(),
    name: "Untitled flowchart",
    nodes: [],
    edges: [],
    gridSize: 20,
    gridSnap: true,
    gridVisible: true,
    backgroundColor: WHITE,
  };
}

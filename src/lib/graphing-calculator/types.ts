export type AngleMode = "radian" | "degree";
export type CalcMode = "graph" | "table" | "stat" | "matrix" | "distribution";

export interface Point {
  x: number;
  y: number;
}

export interface CanvasSize {
  width: number;
  height: number;
}

/** What the canvas shows: its center and how many units one pixel covers. */
export interface View {
  cx: number;
  cy: number;
  ux: number;
  uy: number;
}

export interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/** One line of the function list, as the visitor typed it. */
export interface GraphRow {
  id: string;
  text: string;
  /** Index into CURVE_COLORS. */
  color: number;
  visible: boolean;
}

export interface Slider {
  value: number;
  min: number;
  max: number;
}

export type Matrix = number[][];
export type RegressionType = "linear" | "quadratic" | "exponential" | "power";
export type ListName = (typeof LIST_NAMES)[number];
export type MatrixName = (typeof MATRIX_NAMES)[number];

export const LIST_NAMES = ["L1", "L2", "L3", "L4", "L5", "L6"] as const;
export const MATRIX_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;
export const MAX_MATRIX_SIZE = 10;
export const MAX_ROWS = 20;

/** CSS variables, so curves follow the light or dark theme. */
export const CURVE_COLORS = [
  { name: "Blue", token: "--chart-1" },
  { name: "Copper", token: "--chart-5" },
  { name: "Oxblood", token: "--chart-3" },
  { name: "Brass", token: "--chart-2" },
  { name: "Plum", token: "--chart-4" },
  { name: "Slate", token: "--cat-text" },
  { name: "Walnut", token: "--cat-business" },
  { name: "Grey", token: "--muted-foreground" },
] as const;

/** Everything that is saved between visits. */
export interface CalcDoc {
  angle: AngleMode;
  rows: GraphRow[];
  sliders: Record<string, Slider>;
  view: View | null;
  /** Expressions, so "2pi" stays readable. */
  tRange: [string, string];
  piAxis: boolean;
  keyPoints: boolean;
  table: { start: string; step: string };
  lists: Record<ListName, string[]>;
  xList: ListName;
  yList: ListName;
  regression: RegressionType;
  /** Draw the list data on the graph. */
  scatter: boolean;
  matrices: Record<MatrixName, string[][]>;
}

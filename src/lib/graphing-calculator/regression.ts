import { evaluateExpression } from "./engine";
import { exponentialRegression, linearRegression, powerRegression, quadraticRegression } from "./stats";
import type { Point, RegressionType } from "./types";

export const REGRESSIONS: Record<RegressionType, { name: string; form: string }> = {
  linear: { name: "Linear", form: "y = ax + b" },
  quadratic: { name: "Quadratic", form: "y = ax² + bx + c" },
  exponential: { name: "Exponential", form: "y = a·bˣ" },
  power: { name: "Power", form: "y = a·xᵇ" },
};

/** Cells as numbers. Blank and unreadable cells are NaN, so rows stay lined up. */
export function readCells(cells: string[]): number[] {
  return cells.map((text) => (text.trim() ? evaluateExpression(text) : NaN));
}

/** Rows where both lists have a number. */
export function pairLists(x: string[], y: string[]): Point[] {
  const xs = readCells(x);
  const ys = readCells(y);
  return xs.flatMap((value, i) => (Number.isFinite(value) && Number.isFinite(ys[i]) ? [{ x: value, y: ys[i] }] : []));
}

export interface Fit {
  coefficients: { name: string; value: number }[];
  r?: number;
  r2: number;
  /** An equation the graph can draw. */
  equation: string;
  predict: (x: number) => number;
}

const digits = (value: number) => String(Number(value.toPrecision(10)));
const term = (value: number, variable: string) => `${value < 0 ? " - " : " + "}${digits(Math.abs(value))}${variable}`;

/** Fit a model. Throws with a plain explanation when the data can't support it. */
export function fit(type: RegressionType, points: Point[]): Fit {
  const x = points.map((point) => point.x);
  const y = points.map((point) => point.y);
  const least = type === "quadratic" ? 3 : 2;
  if (points.length < least) throw new Error(`This model needs at least ${least} points with both an x and a y.`);
  if (new Set(x).size < least) throw new Error(`This model needs at least ${least} different x values.`);
  if (type === "exponential" && y.some((value) => value <= 0)) throw new Error("An exponential fit needs every y to be more than 0.");
  if (type === "power" && (y.some((value) => value <= 0) || x.some((value) => value <= 0))) {
    throw new Error("A power fit needs every x and y to be more than 0.");
  }
  if (type === "linear") {
    const { a, b, r, r2 } = linearRegression(x, y);
    return { coefficients: [{ name: "a", value: a }, { name: "b", value: b }], r, r2, equation: `y = ${digits(a)}x${term(b, "")}`, predict: (v) => a * v + b };
  }
  if (type === "quadratic") {
    const { a, b, c, r2 } = quadraticRegression(x, y);
    return {
      coefficients: [{ name: "a", value: a }, { name: "b", value: b }, { name: "c", value: c }],
      r2,
      equation: `y = ${digits(a)}x^2${term(b, "x")}${term(c, "")}`,
      predict: (v) => (a * v + b) * v + c,
    };
  }
  const { a, b, r, r2 } = type === "exponential" ? exponentialRegression(x, y) : powerRegression(x, y);
  return {
    coefficients: [{ name: "a", value: a }, { name: "b", value: b }],
    r,
    r2,
    equation: type === "exponential" ? `y = ${digits(a)}*${digits(b)}^x` : `y = ${digits(a)}*x^(${digits(b)})`,
    predict: (v) => (type === "exponential" ? a * b ** v : a * v ** b),
  };
}

import { compile, ExpressionError, normalizeExpression } from "./engine";
import type { AngleMode, GraphRow } from "./types";

type Of1 = (value: number) => number;

/** What a typed line means. */
export type Curve =
  | { kind: "empty" }
  | { kind: "error"; message: string }
  | { kind: "value"; value: number }
  | { kind: "function"; f: Of1; shade?: "above" | "below"; strict?: boolean }
  | { kind: "vertical"; x: number }
  | { kind: "polar"; r: Of1 }
  | { kind: "parametric"; px: Of1; py: Of1 }
  | { kind: "point"; x: number; y: number }
  | { kind: "implicit"; f: (x: number, y: number) => number };

export interface ParsedRow {
  curve: Curve;
  /** Letters that need a slider. */
  sliders: string[];
}

const BUILT_IN = new Set(["x", "y", "t", "theta"]);

/** Split at a character that isn't inside brackets. */
function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (depth === 0 && text[i] === separator) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function wrapsWhole(text: string): boolean {
  if (!text.startsWith("(") || !text.endsWith(")")) return false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i === text.length - 1;
  }
  return false;
}

export function parseRow(text: string, angle: AngleMode, params: Record<string, number>): ParsedRow {
  const sliders = new Set<string>();
  const compileText = (source: string) => {
    const compiled = compile(source, angle, params);
    for (const name of compiled.names) if (!BUILT_IN.has(name)) sliders.add(name);
    return compiled;
  };
  try {
    return { curve: readRow(text, compileText), sliders: [...sliders].sort() };
  } catch (error) {
    return {
      curve: { kind: "error", message: error instanceof ExpressionError ? error.message : "This can't be read as math." },
      sliders: [],
    };
  }
}

function readRow(text: string, compileText: (source: string) => ReturnType<typeof compile>): Curve {
  const source = normalizeExpression(text);
  if (!source) return { kind: "empty" };
  const zero = { x: 0, y: 0, t: 0, theta: 0 };

  if (wrapsWhole(source)) {
    const parts = splitTopLevel(source.slice(1, -1), ",");
    if (parts.length === 2) {
      const px = compileText(parts[0]);
      const py = compileText(parts[1]);
      const names = new Set([...px.names, ...py.names]);
      if (["x", "y", "theta"].some((name) => names.has(name))) {
        throw new ExpressionError("Use t as the variable, such as (cos(t), sin(t)).");
      }
      if (!names.has("t")) return { kind: "point", x: px.evaluate(zero), y: py.evaluate(zero) };
      return {
        kind: "parametric",
        px: (t) => px.evaluate({ ...zero, t }),
        py: (t) => py.evaluate({ ...zero, t }),
      };
    }
  }

  // y = x < 0 ? -x : x^2
  const pieces = /^y\s*=(?!=)(.*\?.*)$/.exec(source);
  if (pieces) {
    const compiled = compileText(pieces[1]);
    if (["y", "t", "theta"].some((name) => compiled.names.has(name))) {
      throw new ExpressionError("Use x as the variable after y =.");
    }
    return { kind: "function", f: (x) => compiled.evaluate({ ...zero, x }) };
  }

  const relation = /^([^<>=]+)(<=|>=|<|>|=)([^<>=]+)$/.exec(source);
  if (!relation && /[<>=]/.test(source) && !source.includes("?")) {
    throw new ExpressionError(/=\s*$/.test(source) ? "Type something after the equals sign." : "Use one =, < or > per line.");
  }

  if (relation && !source.includes("?")) {
    const left = relation[1].trim();
    const sign = relation[2];
    const right = relation[3].trim();
    const isY = left === "y" || /^[a-zA-Z]\s*\*?\s*\(\s*x\s*\)$/.test(left);

    if (sign !== "=") {
      if (left !== "y") throw new ExpressionError("Inequalities need y on the left, such as y < x^2.");
      const compiled = compileText(right);
      if (compiled.names.has("y")) throw new ExpressionError("Solve for y first, such as y < x^2.");
      return {
        kind: "function",
        f: (x) => compiled.evaluate({ ...zero, x }),
        shade: sign.startsWith("<") ? "below" : "above",
        strict: sign.length === 1,
      };
    }
    if (left === "r" || /^r\s*\*?\s*\(\s*theta\s*\)$/.test(left)) return readPolar(compileText(right));
    if (isY) {
      const compiled = compileText(right);
      if (compiled.names.has("t") || compiled.names.has("theta")) throw new ExpressionError("Use x as the variable after y =.");
      if (!compiled.names.has("y")) return { kind: "function", f: (x) => compiled.evaluate({ ...zero, x }) };
    }
    if (left === "x") {
      const compiled = compileText(right);
      if (compiled.names.size === 0 || ![...BUILT_IN].some((name) => compiled.names.has(name))) {
        return { kind: "vertical", x: compiled.evaluate(zero) };
      }
    }
    if (/^[a-zA-Z]$/.test(left) && left !== "x" && left !== "y") {
      throw new ExpressionError(`Use ${left} inside an equation and a slider for it appears below.`);
    }
    const a = compileText(left);
    const b = compileText(right);
    if ([a, b].some(({ names }) => names.has("t") || names.has("theta"))) {
      throw new ExpressionError("Equations like this can only use x and y.");
    }
    if (![a, b].some(({ names }) => names.has("x") || names.has("y"))) {
      throw new ExpressionError("There is no x or y to draw.");
    }
    return {
      kind: "implicit",
      f: (x, y) => {
        const scope = { x, y, t: 0, theta: 0 };
        return a.evaluate(scope) - b.evaluate(scope);
      },
    };
  }

  const compiled = compileText(source);
  if (compiled.names.has("theta")) return readPolar(compiled);
  if (compiled.names.has("t")) throw new ExpressionError("Write curves in t as (cos(t), sin(t)).");
  if (compiled.names.has("y")) throw new ExpressionError("Add an equals sign, such as x^2 + y^2 = 25.");
  if (compiled.names.size === 0) return { kind: "value", value: compiled.evaluate(zero) };
  return { kind: "function", f: (x) => compiled.evaluate({ ...zero, x }) };
}

function readPolar(compiled: ReturnType<typeof compile>): Curve {
  if (["x", "y", "t"].some((name) => compiled.names.has(name))) {
    throw new ExpressionError("Use theta as the variable after r =.");
  }
  return { kind: "polar", r: (theta) => compiled.evaluate({ x: 0, y: 0, t: 0, theta }) };
}

/** Labels like Y1, r2 and P3 for the table, key points and list. */
export function rowLabel(curve: Curve, index: number): string {
  if (curve.kind === "polar") return `r${index + 1}`;
  if (curve.kind === "parametric" || curve.kind === "point") return `P${index + 1}`;
  return `Y${index + 1}`;
}

export function newRow(text: string, rows: GraphRow[]): GraphRow {
  const used = new Set(rows.map((row) => row.color));
  const free = [0, 1, 2, 3, 4, 5, 6, 7].find((color) => !used.has(color));
  return { id: crypto.randomUUID(), text, color: free ?? rows.length % 8, visible: true };
}

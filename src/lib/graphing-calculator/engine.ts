import { create, parseDependencies, type MathNode } from "mathjs";
import type { AngleMode } from "./types";

const { parse } = create(parseDependencies);

/** Values an expression can read while it is being drawn. */
export interface Scope {
  x: number;
  y: number;
  t: number;
  theta: number;
}

type Evaluate = (scope: Scope) => number;

export class ExpressionError extends Error {}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: 2 * Math.PI,
  phi: (1 + Math.sqrt(5)) / 2,
  Infinity: Infinity,
};

const VARIABLES = ["x", "y", "t", "theta"] as const;
const isVariable = (name: string): name is keyof Scope => (VARIABLES as readonly string[]).includes(name);

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  if (n > 170) return Infinity;
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function permutations(n: number, r: number): number {
  if (![n, r].every(Number.isInteger) || n < 0 || r < 0) return NaN;
  if (r > n) return 0;
  let result = 1;
  for (let i = 0; i < r; i++) result *= n - i;
  return result;
}

function combinations(n: number, r: number): number {
  if (![n, r].every(Number.isInteger) || n < 0 || r < 0) return NaN;
  if (r > n) return 0;
  const k = Math.min(r, n - r);
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Real powers. (-8)^(1/3) is -2, as on a graphing calculator. */
function power(base: number, exponent: number): number {
  if (base >= 0 || Number.isInteger(exponent)) return base ** exponent;
  for (let denominator = 3; denominator <= 99; denominator += 2) {
    const numerator = exponent * denominator;
    const rounded = Math.round(numerator);
    if (Math.abs(numerator - rounded) < 1e-11) {
      return (rounded % 2 === 0 ? 1 : -1) * Math.abs(base) ** exponent;
    }
  }
  return NaN;
}

const mod = (a: number, b: number) => a - b * Math.floor(a / b);

interface FunctionEntry {
  /** Smallest and largest number of arguments. */
  args: [number, number];
  run: (...args: number[]) => number;
}

const one = (run: (x: number) => number): FunctionEntry => ({ args: [1, 1], run });

const PLAIN_FUNCTIONS: Record<string, FunctionEntry> = {
  sinh: one(Math.sinh),
  cosh: one(Math.cosh),
  tanh: one(Math.tanh),
  asinh: one(Math.asinh),
  acosh: one(Math.acosh),
  atanh: one(Math.atanh),
  sqrt: one(Math.sqrt),
  cbrt: one(Math.cbrt),
  root: { args: [2, 2], run: (x, n) => power(x, 1 / n) },
  abs: one(Math.abs),
  ceil: one(Math.ceil),
  floor: one(Math.floor),
  round: { args: [1, 2], run: (x, digits = 0) => Math.round(x * 10 ** digits) / 10 ** digits },
  sign: one(Math.sign),
  ln: one(Math.log),
  log: { args: [1, 2], run: (x, base) => (base === undefined ? Math.log10(x) : Math.log(x) / Math.log(base)) },
  log10: one(Math.log10),
  log2: one(Math.log2),
  exp: one(Math.exp),
  pow: { args: [2, 2], run: power },
  mod: { args: [2, 2], run: mod },
  min: { args: [1, 20], run: Math.min },
  max: { args: [1, 20], run: Math.max },
  factorial: one(factorial),
  nCr: { args: [2, 2], run: combinations },
  nPr: { args: [2, 2], run: permutations },
};

/** Trig depends on the angle mode. Exact zeros stay exact, so tan(pi/2) is undefined and sin(180°) is 0. */
function trigFunctions(angle: AngleMode): Record<string, FunctionEntry> {
  const toRadians = angle === "degree" ? Math.PI / 180 : 1;
  const sin = (x: number) => (angle === "degree" && x % 180 === 0 ? 0 : Math.sin(x * toRadians));
  const cos = (x: number) => (angle === "degree" && (x - 90) % 180 === 0 ? 0 : Math.cos(x * toRadians));
  const over = (a: number, b: number) => (b === 0 ? NaN : a / b);
  return {
    sin: one(sin),
    cos: one(cos),
    tan: one((x) => over(sin(x), cos(x))),
    sec: one((x) => over(1, cos(x))),
    csc: one((x) => over(1, sin(x))),
    cot: one((x) => over(cos(x), sin(x))),
    asin: one((x) => Math.asin(x) / toRadians),
    acos: one((x) => Math.acos(x) / toRadians),
    atan: one((x) => Math.atan(x) / toRadians),
    atan2: { args: [2, 2], run: (y, x) => Math.atan2(y, x) / toRadians },
  };
}

const FUNCTIONS: Record<AngleMode, Record<string, FunctionEntry>> = {
  radian: { ...PLAIN_FUNCTIONS, ...trigFunctions("radian") },
  degree: { ...PLAIN_FUNCTIONS, ...trigFunctions("degree") },
};

const FUNCTION_NAMES = Object.keys(FUNCTIONS.radian);
const NAME_BY_LOWER = new Map(FUNCTION_NAMES.map((name) => [name.toLowerCase(), name]));

/** Position of the bracket that closes the one at `open`, or -1. */
function closingBracket(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

const SUPERSCRIPT_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/** Turn the ways people write math into what the parser expects. */
export function normalizeExpression(input: string): string {
  let text = input
    .replace(/[−–]/g, "-")
    .replace(/[×·⋅]/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, " pi ")
    .replace(/θ/g, " theta ")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√\s*([\w.]+)/g, "sqrt($1)")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => `^${[...run].map((char) => SUPERSCRIPT_DIGITS.indexOf(char)).join("")}`)
    .replace(/\*\*/g, "^");

  // |x| becomes abs(x). Bars can't be nested.
  text = text.replace(/\|([^|]+)\|/g, " abs($1)");
  // Sin(x), COS(x), arcsin(x)
  text = text.replace(/\barc(sin|cos|tan)\b/gi, "a$1");
  text = text.replace(/[A-Za-z]\w*(?=\s*[(^])/g, (name) => NAME_BY_LOWER.get(name.toLowerCase()) ?? name);
  text = text.replace(/\bPI\b/gi, "pi").replace(/\btheta\b/gi, "theta");

  // sin^2(x) means (sin(x))^2, and sin^-1(x) means asin(x).
  text = text.replace(/\b(sin|cos|tan)\s*\^\s*(?:\(\s*-1\s*\)|-1)\s*(?=\()/g, "a$1");
  for (let guard = 0; guard < 20; guard++) {
    const match = /\b(sin|cos|tan|sec|csc|cot|sinh|cosh|tanh|ln|log)\s*\^\s*(\d+)\s*\(/.exec(text);
    if (!match) break;
    const open = match.index + match[0].length - 1;
    const close = closingBracket(text, open);
    if (close < 0) break;
    text = `${text.slice(0, match.index)}(${match[1]}${text.slice(open, close + 1)})^${match[2]}${text.slice(close + 1)}`;
  }

  // x(x+1) is a product, not a call to a function named x.
  text = text.replace(/\b(theta|pi|tau|phi|[a-zA-Z])\s*(?=\()/g, "$1*");
  return text.trim();
}

/** mathjs nodes carry these fields; its type only describes the common part. */
interface AnyNode {
  type: string;
  value?: unknown;
  name?: string;
  fn?: string | { name?: string };
  args?: MathNode[];
  content?: MathNode;
  condition?: MathNode;
  trueExpr?: MathNode;
  falseExpr?: MathNode;
}

const OPERATORS: Record<string, (a: number, b: number) => number> = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
  pow: power,
  mod,
  smaller: (a, b) => (a < b ? 1 : 0),
  larger: (a, b) => (a > b ? 1 : 0),
  smallerEq: (a, b) => (a <= b ? 1 : 0),
  largerEq: (a, b) => (a >= b ? 1 : 0),
  equal: (a, b) => (a === b ? 1 : 0),
  unequal: (a, b) => (a !== b ? 1 : 0),
  and: (a, b) => (a && b ? 1 : 0),
  or: (a, b) => (a || b ? 1 : 0),
};

const isSliderName = (name: string) => /^[a-zA-Z]$/.test(name) && !isVariable(name) && name !== "e";

interface BuildContext {
  functions: Record<string, FunctionEntry>;
  params: Record<string, number>;
  names: Set<string>;
}

function build(mathNode: MathNode, context: BuildContext): Evaluate {
  const node = mathNode as unknown as AnyNode;
  switch (node.type) {
    case "ConstantNode": {
      if (typeof node.value !== "number") throw new ExpressionError("Text can't be used in an equation.");
      const value = node.value;
      return () => value;
    }
    case "ParenthesisNode":
      return build(node.content as MathNode, context);
    case "SymbolNode": {
      const name = node.name ?? "";
      if (isVariable(name)) {
        context.names.add(name);
        return (scope) => scope[name];
      }
      if (name in CONSTANTS) {
        const value = CONSTANTS[name];
        return () => value;
      }
      if (name in context.functions) throw new ExpressionError(`${name} needs brackets, such as ${name}(x).`);
      if (isSliderName(name)) {
        context.names.add(name);
        const value = context.params[name] ?? 1;
        return () => value;
      }
      throw new ExpressionError(`"${name}" isn't a known name. Put * between letters to multiply them.`);
    }
    case "OperatorNode": {
      const name = typeof node.fn === "string" ? node.fn : "";
      const args = (node.args ?? []).map((arg) => build(arg, context));
      if (name === "unaryMinus") return (scope) => -args[0](scope);
      if (name === "unaryPlus") return args[0];
      if (name === "factorial") return (scope) => factorial(args[0](scope));
      const run = OPERATORS[name];
      if (!run || args.length !== 2) throw new ExpressionError("That operator isn't supported here.");
      const [left, right] = args;
      return (scope) => run(left(scope), right(scope));
    }
    case "FunctionNode": {
      const name = typeof node.fn === "string" ? node.fn : (node.fn?.name ?? "");
      const entry = context.functions[name];
      if (!entry) throw new ExpressionError(`"${name}" isn't a function this calculator knows.`);
      const args = (node.args ?? []).map((arg) => build(arg, context));
      const [least, most] = entry.args;
      if (args.length < least || args.length > most) {
        throw new ExpressionError(
          `${name} takes ${least === most ? least : `${least} to ${most}`} ${most === 1 ? "value" : "values"}.`,
        );
      }
      const { run } = entry;
      if (args.length === 1) {
        const [only] = args;
        return (scope) => run(only(scope));
      }
      return (scope) => run(...args.map((arg) => arg(scope)));
    }
    case "ConditionalNode": {
      const condition = build(node.condition as MathNode, context);
      const whenTrue = build(node.trueExpr as MathNode, context);
      const whenFalse = build(node.falseExpr as MathNode, context);
      return (scope) => (condition(scope) ? whenTrue(scope) : whenFalse(scope));
    }
    default:
      throw new ExpressionError("This isn't an expression the calculator can draw.");
  }
}

export interface Compiled {
  evaluate: Evaluate;
  /** Variables and slider letters the expression uses. */
  names: Set<string>;
}

/** Compile an expression, or throw an ExpressionError that says what is wrong with it. */
export function compile(text: string, angle: AngleMode = "radian", params: Record<string, number> = {}): Compiled {
  const normalized = normalizeExpression(text);
  if (!normalized) throw new ExpressionError("Type an expression.");
  let node: MathNode;
  try {
    node = parse(normalized) as MathNode;
  } catch (error) {
    throw new ExpressionError(explainSyntaxError(normalized, error));
  }
  const names = new Set<string>();
  return { evaluate: build(node, { functions: FUNCTIONS[angle], params, names }), names };
}

function explainSyntaxError(text: string, error: unknown): string {
  const opens = text.split("(").length;
  const closes = text.split(")").length;
  if (opens > closes) return "A closing bracket is missing.";
  if (closes > opens) return "There is one closing bracket too many.";
  if (error instanceof Error && /Unexpected end/.test(error.message)) return "The expression isn't finished.";
  return "This can't be read as math. Check the operators.";
}

const ORIGIN: Scope = { x: 0, y: 0, t: 0, theta: 0 };

/** Value of an expression, or NaN when it has none. */
export function evaluateExpression(
  text: string,
  values: Record<string, number> = {},
  angle: AngleMode = "radian",
): number {
  try {
    return compile(text, angle, values).evaluate({ ...ORIGIN, ...values });
  } catch {
    return NaN;
  }
}

export const FUNCTION_REFERENCE: { group: string; items: { insert: string; about: string }[] }[] = [
  {
    group: "Trigonometry",
    items: [
      { insert: "sin(", about: "sine" },
      { insert: "cos(", about: "cosine" },
      { insert: "tan(", about: "tangent" },
      { insert: "asin(", about: "inverse sine" },
      { insert: "acos(", about: "inverse cosine" },
      { insert: "atan(", about: "inverse tangent" },
      { insert: "sec(", about: "secant" },
      { insert: "csc(", about: "cosecant" },
      { insert: "cot(", about: "cotangent" },
      { insert: "sinh(", about: "hyperbolic sine" },
      { insert: "cosh(", about: "hyperbolic cosine" },
      { insert: "tanh(", about: "hyperbolic tangent" },
    ],
  },
  {
    group: "Powers and logs",
    items: [
      { insert: "sqrt(", about: "square root" },
      { insert: "cbrt(", about: "cube root" },
      { insert: "root(", about: "root(x, n), the nth root" },
      { insert: "exp(", about: "e to the power" },
      { insert: "ln(", about: "natural log" },
      { insert: "log(", about: "log base 10, or log(x, base)" },
      { insert: "log2(", about: "log base 2" },
    ],
  },
  {
    group: "Numbers",
    items: [
      { insert: "abs(", about: "absolute value" },
      { insert: "floor(", about: "round down" },
      { insert: "ceil(", about: "round up" },
      { insert: "round(", about: "nearest whole number" },
      { insert: "sign(", about: "-1, 0 or 1" },
      { insert: "mod(", about: "mod(a, b), the remainder" },
      { insert: "min(", about: "smallest value" },
      { insert: "max(", about: "largest value" },
      { insert: "factorial(", about: "same as n!" },
      { insert: "nCr(", about: "nCr(n, r), combinations" },
      { insert: "nPr(", about: "nPr(n, r), permutations" },
    ],
  },
  {
    group: "Constants",
    items: [
      { insert: "pi", about: "3.14159…" },
      { insert: "e", about: "2.71828…" },
      { insert: "tau", about: "2 pi" },
      { insert: "phi", about: "golden ratio" },
    ],
  },
];

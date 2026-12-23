import { z } from "zod";
import { CURVE_COLORS, LIST_NAMES, MATRIX_NAMES, MAX_MATRIX_SIZE, MAX_ROWS } from "./types";
import type { CalcDoc, ListName, MatrixName } from "./types";

const KEY = "freetoolshed-graphing-calculator";

const emptyMatrix = () => Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => "0"));

export function createDoc(): CalcDoc {
  return {
    angle: "radian",
    rows: [
      { id: "first", text: "y = x^2 - 4", color: 0, visible: true },
      { id: "second", text: "y = 2sin(x)", color: 1, visible: true },
    ],
    sliders: {},
    view: null,
    tRange: ["0", "2pi"],
    piAxis: false,
    keyPoints: true,
    table: { start: "-5", step: "1" },
    lists: Object.fromEntries(LIST_NAMES.map((name) => [name, []])) as unknown as Record<ListName, string[]>,
    xList: "L1",
    yList: "L2",
    regression: "linear",
    scatter: false,
    matrices: Object.fromEntries(MATRIX_NAMES.map((name) => [name, emptyMatrix()])) as Record<MatrixName, string[][]>,
  };
}

const cell = z.union([z.string(), z.number().transform(String)]);
const listOf = <T extends z.ZodType>(item: T) =>
  z.array(z.unknown()).transform((values) =>
    values.flatMap((value) => {
      const parsed = item.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    }),
  );

const rowSchema = z.object({
  id: z.string(),
  text: z.string(),
  color: z.number().int().min(0).max(CURVE_COLORS.length - 1),
  visible: z.boolean(),
});

const unit = z.number().positive().finite();
const matrixSchema = z
  .array(z.array(cell).min(1).max(MAX_MATRIX_SIZE))
  .min(1)
  .max(MAX_MATRIX_SIZE)
  .refine((rows) => rows.every((row) => row.length === rows[0].length));

/** The version before the redesign stored functions, statLists and named matrices. */
const oldSchema = z.object({
  angleMode: z.enum(["radian", "degree"]).catch("radian"),
  functions: listOf(
    z.object({
      expression: z.string(),
      expressionY: z.string().optional(),
      type: z.enum(["standard", "parametric", "polar"]),
      visible: z.boolean().catch(true),
    }),
  ).catch([]),
  statLists: listOf(z.object({ name: z.enum(LIST_NAMES), data: z.array(z.number()) })).catch([]),
  matrices: listOf(z.object({ name: z.string(), data: matrixSchema })).catch([]),
});

function upgradeOld(data: z.infer<typeof oldSchema>): CalcDoc {
  const doc = createDoc();
  doc.angle = data.angleMode;
  if (data.angleMode === "degree") doc.tRange = ["0", "360"];
  const rows = data.functions.filter((fn) => fn.expression.trim());
  if (rows.length > 0) {
    doc.rows = rows.slice(0, MAX_ROWS).map((fn, i) => ({
      id: `old-${i}`,
      // log used to mean the natural logarithm.
      text: (fn.type === "parametric"
        ? `(${fn.expression}, ${fn.expressionY ?? "0"})`
        : `${fn.type === "polar" ? "r" : "y"} = ${fn.expression}`
      ).replace(/\blog\s*\(/gi, "ln("),
      color: i % CURVE_COLORS.length,
      visible: fn.visible,
    }));
  }
  for (const list of data.statLists) doc.lists[list.name] = list.data.map(String);
  for (const matrix of data.matrices) {
    const name = MATRIX_NAMES.find((entry) => `[${entry}]` === matrix.name);
    if (name) doc.matrices[name] = matrix.data;
  }
  return doc;
}

export function parseDoc(raw: string | null): CalcDoc {
  const base = createDoc();
  if (!raw) return base;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return base;
  }
  if (typeof data !== "object" || data === null) return base;
  if ("functions" in data) {
    const old = oldSchema.safeParse(data);
    return old.success ? upgradeOld(old.data) : base;
  }
  const schema = z.object({
    angle: z.enum(["radian", "degree"]).catch(base.angle),
    rows: listOf(rowSchema).catch(base.rows),
    sliders: z.record(z.string(), z.object({ value: z.number(), min: z.number(), max: z.number() })).catch({}),
    view: z.object({ cx: z.number(), cy: z.number(), ux: unit, uy: unit }).nullable().catch(null),
    tRange: z.tuple([z.string(), z.string()]).catch(base.tRange),
    piAxis: z.boolean().catch(base.piAxis),
    keyPoints: z.boolean().catch(base.keyPoints),
    table: z.object({ start: z.string(), step: z.string() }).catch(base.table),
    lists: z.object(Object.fromEntries(LIST_NAMES.map((name) => [name, z.array(cell).catch([])]))).catch(base.lists),
    xList: z.enum(LIST_NAMES).catch("L1"),
    yList: z.enum(LIST_NAMES).catch("L2"),
    regression: z.enum(["linear", "quadratic", "exponential", "power"]).catch("linear"),
    scatter: z.boolean().catch(false),
    matrices: z
      .object(Object.fromEntries(MATRIX_NAMES.map((name) => [name, matrixSchema.catch(emptyMatrix())])))
      .catch(base.matrices),
  });
  const parsed = schema.safeParse(data);
  return parsed.success ? (parsed.data as CalcDoc) : base;
}

export function loadDoc(): CalcDoc {
  try {
    return parseDoc(localStorage.getItem(KEY));
  } catch {
    return createDoc();
  }
}

export function saveDoc(doc: CalcDoc): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(doc));
  } catch {
    // Storage can be full or turned off. The calculator still works.
  }
}

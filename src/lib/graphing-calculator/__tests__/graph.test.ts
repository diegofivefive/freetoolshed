import { describe, expect, it } from "vitest";
import { findExtrema, findIntersections, findKeyPoints, findZeros, fitRange } from "../analysis";
import { sampleFunction, sampleImplicit, sampleParametric } from "../curves";
import { parseRow } from "../rows";
import { createDoc, parseDoc } from "../storage";

const VIEW = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
const row = (text: string, params = {}, angle: "radian" | "degree" = "radian") => parseRow(text, angle, params);

describe("parseRow", () => {
  it.each([
    ["", "empty"], ["x^2", "function"], ["y = 2x + 1", "function"], ["f(x) = sin(x)", "function"], ["y > x", "function"],
    ["x = 3", "vertical"], ["r = 1 + cos(theta)", "polar"], ["2θ", "polar"], ["(cos(t), sin(t))", "parametric"], ["(2, 3)", "point"],
    ["x^2 + y^2 = 25", "implicit"], ["x = y^2", "implicit"], ["y = x + y^2", "implicit"], ["2 + 3*4", "value"], ["a x", "function"],
    ["y = x < 0 ? -1 : 1", "function"], ["(x+1)(x-1)", "function"],
    ["y =", "error"], ["x + y", "error"], ["r = x", "error"], ["a = 5", "error"], ["1 < x < 2", "error"], ["(x, t)", "error"], ["x > 2", "error"],
  ])("%s is %s", (text, kind) => expect(row(text).curve.kind).toBe(kind));

  it("evaluates and shades", () => {
    const result = row("y <= a*x + b", { a: 2, b: 1 });
    expect(result.sliders).toEqual(["a", "b"]);
    if (result.curve.kind !== "function") throw new Error("not a function");
    expect(result.curve.f(3)).toBe(7);
    expect(result.curve).toMatchObject({ shade: "below", strict: false });
  });
});

describe("sampleFunction", () => {
  it("keeps a smooth curve in one piece", () => {
    expect(sampleFunction(Math.sin, VIEW, 500)).toHaveLength(1);
    expect(sampleFunction((x) => 1000 * x, VIEW, 500)).toHaveLength(1);
  });
  it("cuts at asymptotes and jumps", () => {
    expect(sampleFunction((x) => 1 / x, VIEW, 501)).toHaveLength(2);
    expect(sampleFunction(Math.tan, VIEW, 500)).toHaveLength(7);
    expect(sampleFunction(Math.floor, { ...VIEW, xMin: 0.5, xMax: 3.5 }, 500)).toHaveLength(4);
  });
  it("reaches the edge of the domain", () => {
    const [line] = sampleFunction(Math.sqrt, { ...VIEW, xMin: -9.97 }, 100);
    expect(line[0].x).toBeLessThan(1e-4);
  });
});

describe("other curves", () => {
  it("draws a circle two ways", () => {
    const [circle] = sampleParametric((t) => ({ x: 5 * Math.cos(t), y: 5 * Math.sin(t) }), [0, 2 * Math.PI], VIEW);
    expect(circle.every((p) => Math.abs(Math.hypot(p.x, p.y) - 5) < 1e-9)).toBe(true);
    const pieces = sampleImplicit((x, y) => x * x + y * y - 25, VIEW, 100, 100);
    expect(pieces.length).toBeGreaterThan(100);
    expect(pieces.flat().every((p) => Math.abs(Math.hypot(p.x, p.y) - 5) < 1e-3)).toBe(true);
  });
  it("does not draw the asymptote of an implicit curve", () => {
    const pieces = sampleImplicit((x, y) => y - 1 / x, VIEW, 101, 101);
    expect(pieces.flat().every((p) => Math.abs(p.x * p.y - 1) < 0.01)).toBe(true);
  });
});

describe("key points", () => {
  it("finds zeros, including where the curve only touches", () => {
    expect(findZeros((x) => x * x - 4, -10, 10)).toEqual([-2, 2]);
    expect(findZeros((x) => (x - 1.5) ** 2, -10, 10)).toEqual([1.5]);
    expect(findZeros((x) => x ** 3, -10, 10)).toEqual([0]);
    expect(findZeros(Math.sqrt, -10, 10)[0]).toBeCloseTo(0, 8);
    expect(findZeros((x) => x * x - 2, 0, 10)[0]).toBeCloseTo(Math.SQRT2, 10);
  });
  it("does not report asymptotes or flat lines", () => {
    expect(findZeros((x) => 1 / x, -10, 10.1)).toEqual([]);
    expect(findZeros(Math.tan, -1, 4)).toHaveLength(2);
    expect(findZeros(() => 0, -10, 10)).toEqual([]);
    expect(findExtrema((x) => 1 / (x * x), -10, 10.1)).toEqual([]);
    expect(findExtrema(() => 3, -10, 10)).toEqual([]);
    expect(findExtrema(Math.floor, -3, 3)).toEqual([]);
  });
  it("finds extrema", () => {
    const [max, min] = findExtrema((x) => x ** 3 - 3 * x, -10, 10);
    expect(max).toEqual({ x: -1, y: 2, kind: "maximum" });
    expect(min).toEqual({ x: 1, y: -2, kind: "minimum" });
    expect(findExtrema(Math.abs, -10, 10)).toHaveLength(1);
    expect(findExtrema(Math.sin, 0, 6)[0].x).toBeCloseTo(Math.PI / 2, 7);
  });
  it("finds intersections, including tangent ones", () => {
    expect(findIntersections((x) => x * x, (x) => x + 2, -10, 10)).toEqual([{ x: -1, y: 1 }, { x: 2, y: 4 }]);
    expect(findIntersections((x) => x * x, (x) => 2 * x - 1, -10, 10)).toEqual([{ x: 1, y: 1 }]);
  });
  it("keeps to the view", () => {
    const points = findKeyPoints([{ id: "a", f: (x) => x * x - 20 }], VIEW);
    expect(points.map((point) => point.kind)).toEqual(["zero", "zero"]);
  });
  it("fits a y range", () => {
    expect(fitRange([(x) => x * x], -10, 10)).toEqual([-8, 108]);
    const [low, high] = fitRange([(x) => 1 / x], -10, 10) ?? [0, 0];
    expect(high - low).toBeLessThan(40);
  });
});

describe("saved work", () => {
  it("round-trips", () => {
    const doc = createDoc();
    expect(parseDoc(JSON.stringify(doc))).toEqual(doc);
    expect(parseDoc("nonsense").rows).toHaveLength(2);
  });
  it("upgrades the old format", () => {
    const doc = parseDoc(
      JSON.stringify({
        angleMode: "degree",
        functions: [
          { id: "1", label: "Y1", expression: "log(x)", type: "standard", color: "#fff", visible: true, lineWidth: 2 },
          { id: "2", label: "X", expression: "cos(t)", expressionY: "sin(t)", type: "parametric", color: "#fff", visible: false, lineWidth: 2 },
        ],
        viewport: {},
        statLists: [{ name: "L1", data: [1, 2] }],
        matrices: [{ name: "[B]", rows: 1, cols: 2, data: [[1, 2]] }],
      }),
    );
    expect(doc.rows.map((r) => r.text)).toEqual(["y = ln(x)", "(cos(t), sin(t))"]);
    expect(doc.angle).toBe("degree");
    expect(doc.lists.L1).toEqual(["1", "2"]);
    expect(doc.matrices.B).toEqual([["1", "2"]]);
  });
});

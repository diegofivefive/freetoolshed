import { describe, expect, it } from "vitest";
import { runDistribution, type DistributionId, type Region } from "../distribution-runs";
import { evaluateExpression } from "../engine";
import { fit, pairLists } from "../regression";

const V = { mean: 100, sd: 15, df: 10, n: 10, p: 0.5, lambda: 4, low: 1, high: 3, area: 0.975 };
const run = (id: DistributionId, region: Region, values: Partial<typeof V> = {}) => {
  const result = runDistribution(id, region, { ...V, ...values });
  if ("error" in result) throw new Error(result.error);
  return result;
};

describe("runDistribution", () => {
  it("matches published tables", () => {
    expect(run("normal", "between", { low: 85, high: 115 }).value).toBeCloseTo(0.6826894921, 9);
    expect(run("normal", "inverse").value).toBeCloseTo(129.399459, 5);
    expect(run("t", "above", { low: 1.812461 }).value).toBeCloseTo(0.05, 6);
    expect(run("chi2", "above", { low: 18.307038 }).value).toBeCloseTo(0.05, 6);
    expect(run("binomial", "exactly", { low: 5 }).value).toBeCloseTo(252 / 1024, 10);
    expect(run("binomial", "above", { low: 8 }).value).toBeCloseTo(56 / 1024, 10);
    expect(run("binomial", "between").value).toBeCloseTo(175 / 1024, 10);
    expect(run("poisson", "below", { high: 3 }).value).toBeCloseTo(0.4334701204, 9);
  });
  it("shows the TI-84 command", () => {
    expect(run("normal", "below", { high: 120 }).ti).toBe("normalcdf(-1E99, 120, 100, 15)");
    expect(run("binomial", "above", { low: 8 }).ti).toBe("1 - binomcdf(10, 0.5, 7)");
  });
  it("explains bad input", () => {
    expect(runDistribution("normal", "between", { ...V, sd: 0 })).toHaveProperty("error");
    expect(runDistribution("binomial", "exactly", { ...V, low: 1.5 })).toHaveProperty("error");
    expect(runDistribution("normal", "between", { ...V, area: NaN })).not.toHaveProperty("error");
  });
});

describe("fit", () => {
  const points = pairLists(["1", "2", "", "3", "4"], ["3", "5", "9", "7", "9"]);
  it("skips rows with a gap and gives an equation the graph can draw", () => {
    expect(points).toHaveLength(4);
    const line = fit("linear", points);
    expect(line.equation).toBe("y = 2x + 1");
    for (const type of ["linear", "quadratic", "exponential", "power"] as const) {
      const model = fit(type, points);
      expect(evaluateExpression(model.equation.slice(4), { x: 2.5 })).toBeCloseTo(model.predict(2.5), 6);
    }
  });
  it("explains what is missing", () => {
    expect(() => fit("quadratic", points.slice(0, 2))).toThrow("at least 3");
    expect(() => fit("power", [{ x: 0, y: 1 }, { x: 1, y: 2 }])).toThrow("more than 0");
  });
});

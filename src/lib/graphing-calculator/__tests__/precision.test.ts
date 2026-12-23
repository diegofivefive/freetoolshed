import { describe, expect, it } from "vitest";
import { chi2cdf, erf, erfc, invNorm, invT, normalcdf, tcdf, tpdf } from "../distributions";
import { determinant, inverse, rref } from "../matrix";
import { exponentialRegression, linearRegression, quadraticRegression } from "../stats";

describe("precision", () => {
  it("normal distribution", () => {
    expect(erf(1)).toBeCloseTo(0.8427007929497149, 13);
    expect(erfc(5) / 1.5374597944280349e-12).toBeCloseTo(1, 10);
    expect(normalcdf(-1.96, 1.96)).toBeCloseTo(0.9500042097035593, 12);
    expect(normalcdf(6, Infinity) / 9.865876450376981e-10).toBeCloseTo(1, 9);
    expect(invNorm(0.975)).toBeCloseTo(1.959963984540054, 12);
    expect(invNorm(1e-10)).toBeCloseTo(-6.361340902404056, 9);
  });
  it("t distribution with few and many degrees of freedom", () => {
    expect(invT(0.9999, 1)).toBeCloseTo(3183.0988, 3);
    expect(invT(0.975, 10)).toBeCloseTo(2.228138852, 8);
    expect(tpdf(0, 1000)).toBeCloseTo(0.3988425, 6);
    expect(tcdf(-2, 2, 10)).toBeCloseTo(0.9266119652, 8);
  });
  it("chi-square with many degrees of freedom", () => {
    expect(chi2cdf(0, 1000, 1000)).toBeCloseTo(0.5059472, 5);
  });
  it("singular matrices", () => {
    const singular = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
    expect(determinant(singular)).toBe(0);
    expect(() => inverse(singular)).toThrow("singular");
    expect(rref(singular)).toEqual([[1, 0, -1], [0, 1, 2], [0, 0, 0]]);
  });
  it("regression with years as x", () => {
    const years = [2000, 2001, 2002, 2003, 2004];
    const line = linearRegression(years, years.map((x) => 3 * x - 5990));
    expect(line.a).toBeCloseTo(3, 10);
    expect(line.b).toBeCloseTo(-5990, 6);
    const curve = quadraticRegression(years, years.map((x) => (x - 2002) ** 2));
    expect(curve.a).toBeCloseTo(1, 9);
    expect(curve.r2).toBeCloseTo(1, 12);
  });
  it("reports r of the straightened data, like a TI-84", () => {
    const fit = exponentialRegression([1, 2, 3, 4], [2.1, 3.9, 8.2, 15.7]);
    expect(fit.b).toBeCloseTo(1.9696, 4);
    expect(fit.r2).toBeCloseTo(fit.r ** 2, 12);
  });
});

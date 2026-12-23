import { describe, expect, it } from "vitest";
import { adjust, change, difference, discount, original, percentOf, pricing, readNumber, show, tip, whatPercent, wholeFrom, type Outcome } from "../percent";

const value = (outcome: Outcome) => ("error" in outcome ? outcome.error : outcome.value);

describe("questions", () => {
  it("answers each kind", () => {
    expect(value(percentOf(15, 80))).toBe(12);
    expect(value(whatPercent(12, 80))).toBeCloseTo(15, 12);
    expect(value(wholeFrom(12, 15))).toBeCloseTo(80, 12);
    expect(value(change(80, 100))).toBe(25);
    expect(value(change(100, 80))).toBe(-20);
    expect(value(change(-50, -25))).toBe(50);
    expect(value(adjust(80, 25, "up"))).toBe(100);
    expect(value(adjust(100, 20, "down"))).toBe(80);
    expect(value(original(100, 25, "up"))).toBe(80);
    expect(value(difference(40, 60))).toBe(40);
  });
  it("explains the impossible ones", () => {
    for (const outcome of [whatPercent(1, 0), wholeFrom(1, 0), change(0, 5), original(1, 100, "down"), difference(0, 0)]) {
      expect(outcome).toHaveProperty("error");
    }
  });
  it("shows clean working", () => {
    expect(percentOf(15, 80)).toHaveProperty("steps", ["15% = 15 ÷ 100 = 0.15", "0.15 × 80 = 12"]);
    expect(show(0.1 + 0.2)).toBe("0.3");
    expect(show(1234567.5)).toBe("1,234,567.5");
  });
});

describe("shopping and business", () => {
  it("stacks discounts instead of adding them", () => {
    const result = discount(100, [20, 10], 5);
    expect(result.beforeTax).toBeCloseTo(72, 10);
    expect(result.effective).toBeCloseTo(28, 10);
    expect(result.total).toBeCloseTo(75.6, 10);
  });
  it("splits a tip so the shares cover the bill", () => {
    expect(tip(100, 20, 4, false)).toMatchObject({ tip: 20, total: 120, perPerson: 30 });
    const three = tip(100, 0, 3, false);
    expect(three.perPerson).toBe(33.34);
    expect(three.perPerson * 3).toBeGreaterThanOrEqual(100);
    expect(tip(47.3, 18, 2, true)).toMatchObject({ perPerson: 28, total: 56, tip: 8.7 });
  });
  it("keeps markup and margin apart", () => {
    expect(pricing(80, "price", 100)).toMatchObject({ profit: 20, markup: 25, margin: 20 });
    expect(pricing(80, "markup", 25)).toMatchObject({ price: 100 });
    expect(pricing(80, "margin", 20)).toMatchObject({ price: 100 });
    expect(pricing(80, "margin", 100)).toHaveProperty("error");
  });
});

it("reads numbers", () => {
  expect(readNumber("$1,250.50")).toBe(1250.5);
  expect(readNumber("15%")).toBe(15);
  expect(readNumber("-$5")).toBe(-5);
  expect(readNumber(".5")).toBe(0.5);
  for (const text of ["", "abc", "1.2.3", "-"]) expect(readNumber(text)).toBeNaN();
});

import { describe, expect, it } from "vitest";
import { formatGroups, formatPages, groupsOf, parsePageRanges, toggleCut } from "../ranges";
import { clickSelect, moveBefore, moveGroupBefore, nudgeGroup } from "../list";

const groups = (text: string, total = 10) => {
  const result = parsePageRanges(text, total);
  return result.ok ? result.groups : result.error;
};

describe("parsePageRanges", () => {
  it("reads pages and ranges in the order given", () => {
    expect(groups("1-3, 7")).toEqual([[1, 2, 3], [7]]);
    expect(groups("7; 2")).toEqual([[7], [2]]);
  });
  it("accepts open ends, last, en dashes, spaces and descending ranges", () => {
    expect(groups("8-")).toEqual([[8, 9, 10]]);
    expect(groups("-2")).toEqual([[1, 2]]);
    expect(groups("last")).toEqual([[10]]);
    expect(groups("9 – last")).toEqual([[9, 10]]);
    expect(groups("3-1")).toEqual([[3, 2, 1]]);
  });
  it("explains bad input", () => {
    expect(groups("")).toMatch(/at least one/);
    expect(groups("a-b")).toMatch(/isn't a page/);
    expect(groups("1 2")).toMatch(/isn't a page/);
    expect(groups("1-2-3")).toMatch(/isn't a page/);
    expect(groups("-")).toMatch(/isn't a page/);
    expect(groups("0-3")).toMatch(/start at 1/);
    expect(groups("4-11")).toMatch(/Page 11 doesn't exist. This file has 10 pages/);
    expect(groups("99999999999999")).toMatch(/doesn't exist/);
  });
});

describe("grouping", () => {
  it("formats back to text", () => {
    expect(formatPages([1, 2, 3, 7, 9, 10])).toBe("1-3, 7, 9-10");
    expect(formatPages([3, 2, 1])).toBe("3, 2, 1");
    expect(formatGroups([[1, 2], [3]])).toBe("1-2, 3");
  });
  it("splits every N pages", () => {
    expect(groupsOf(5, 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(groupsOf(2, 0)).toEqual([[1], [2]]);
  });
  it("adds and removes cuts", () => {
    const cut = toggleCut([[1, 2, 3, 4, 5]], 3, 5);
    expect(cut).toEqual([[1, 2], [3, 4, 5]]);
    expect(toggleCut(cut, 3, 5)).toEqual([[1, 2, 3, 4, 5]]);
    expect(toggleCut([], 1, 3)).toEqual([[1, 2, 3]]);
    expect(toggleCut([[1, 2]], 5, 6)).toEqual([[1, 2], [3, 4], [5, 6]]);
  });
});

describe("lists", () => {
  it("moves items before a slot", () => {
    expect(moveBefore(["a", "b", "c"], 0, 3)).toEqual(["b", "c", "a"]);
    expect(moveBefore(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveBefore(["a", "b", "c"], 1, 1)).toEqual(["a", "b", "c"]);
    expect(moveGroupBefore([1, 2, 3, 4, 5], (n) => n === 1 || n === 4, 3)).toEqual([2, 3, 1, 4, 5]);
  });
  it("nudges a selection as a block", () => {
    const odd = (n: number) => n === 2 || n === 3;
    expect(nudgeGroup([1, 2, 3, 4], odd, -1)).toEqual([2, 3, 1, 4]);
    expect(nudgeGroup([1, 2, 3, 4], odd, 1)).toEqual([1, 4, 2, 3]);
    expect(nudgeGroup([2, 3, 1], odd, -1)).toEqual([2, 3, 1]);
  });
  it("extends a selection with shift", () => {
    const ids = ["a", "b", "c", "d"];
    const one = clickSelect(ids, new Set(), 1, null, false);
    expect([...clickSelect(ids, one, 3, 1, true)]).toEqual(["b", "c", "d"]);
    expect(clickSelect(ids, one, 1, 1, false).size).toBe(0);
  });
});

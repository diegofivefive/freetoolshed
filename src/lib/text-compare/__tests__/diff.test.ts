import { applyPatch } from "diff";
import { describe, expect, it } from "vitest";
import { compareTexts, diffLine, foldRows, makePatch, splitLines, type Row } from "../diff";

const exact = { ignoreCase: false, ignoreSpace: false };
const compare = (left: string, right: string, options = {}) => compareTexts({ left, right, ...exact, ...options });
const show = (rows: Row[]) =>
  rows.map((row) => {
    const text = (side?: Row["left"]) => side?.parts.map((p) => (p.changed ? `[${p.text}]` : p.text)).join("");
    return [row.kind, text(row.left), text(row.right)].filter((x) => x !== undefined).join("|");
  });

describe("compareTexts", () => {
  it("pairs edited lines and marks the words", () => {
    const result = compare("one\nthe quick fox\nthree\n", "one\nthe slow fox\nnew line here\nthree\n");
    expect(show(result.rows)).toEqual([
      "same|one|one",
      "changed|the [quick] fox|the [slow] fox",
      "added|[new line here]",
      "same|three|three",
    ]);
    expect(result).toMatchObject({ added: 1, removed: 0, changed: 1, same: 2, rough: false });
  });
  it("pairs by likeness, not position", () => {
    const result = compare("alpha beta gamma\nend", "something else entirely\nalpha beta delta\nend");
    expect(result.rows.map((row) => row.kind)).toEqual(["added", "changed", "same"]);
  });
  it("numbers the lines on both sides", () => {
    const { rows } = compare("a\nb\nc", "a\nc");
    expect(rows.map((row) => [row.left?.line, row.right?.line])).toEqual([[1, 1], [2, undefined], [3, 2]]);
  });
  it("can ignore case and spacing", () => {
    expect(compare("Hello  World ", "hello world", { ignoreCase: true, ignoreSpace: true }).same).toBe(1);
    expect(compare("Hello World", "hello World").changed).toBe(1);
    expect(compare("a b", "a  b").same).toBe(0);
  });
  it("keeps each side's own spelling", () => {
    expect(diffLine("The CAT sat", "the cat ran", { ...exact, ignoreCase: true })).toEqual({
      left: [{ text: "The CAT ", changed: false }, { text: "sat", changed: true }],
      right: [{ text: "the cat ", changed: false }, { text: "ran", changed: true }],
    });
  });
  it("handles empty sides and line endings", () => {
    expect(compare("", "")).toMatchObject({ rows: [] });
    expect(compare("", "a\nb")).toMatchObject({ added: 2 });
    expect(compare("a\r\nb\r\n", "a\nb")).toMatchObject({ same: 2, added: 0, removed: 0 });
    expect(splitLines("a\n\n")).toEqual(["a", ""]);
  });
  it("covers every line, whatever the input", () => {
    const pick = (n: number) => Array.from({ length: n }, () => "abcdef"[Math.floor(Math.random() * 6)].repeat(2));
    for (let round = 0; round < 200; round++) {
      const left = pick(round % 17);
      const right = pick((round * 7) % 13);
      const { rows } = compare(left.join("\n"), right.join("\n"));
      const side = (key: "left" | "right") =>
        rows.flatMap((row) => (row[key] ? [row[key].parts.map((p) => p.text).join("")] : []));
      expect(side("left")).toEqual(left);
      expect(side("right")).toEqual(right);
    }
  });
  it("falls back when time runs out", () => {
    const make = (seed: string) => Array.from({ length: 3000 }, (_, i) => `${seed}${(i * 7919) % 3001}`).join("\n");
    const result = compareTexts({ left: make("a"), right: make("b"), ...exact }, 0);
    expect(result.rough).toBe(true);
    expect(result.removed + result.changed).toBe(3000);
  });
});

describe("makePatch", () => {
  it("applies cleanly", () => {
    const left = "a\nb\nc\nd\n";
    const right = "a\nB\nc\nd\ne";
    const patch = makePatch(left, right, "old.txt", "new.txt");
    expect(patch).toMatch(/^--- old\.txt\n\+\+\+ new\.txt\n@@/);
    expect(applyPatch(left, patch ?? "")).toBe(right);
  });
});

describe("foldRows", () => {
  it("hides long unchanged stretches", () => {
    const lines = Array.from({ length: 30 }, (_, i) => `line ${i}`);
    const edited = lines.map((line, i) => (i === 15 ? "changed 15" : line));
    const sections = foldRows(compare(lines.join("\n"), edited.join("\n")).rows);
    expect(sections.map((s) => [s.hidden, s.rows.length])).toEqual([
      [true, 12], [false, 3], [false, 1], [false, 3], [true, 11],
    ]);
  });
});

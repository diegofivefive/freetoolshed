import { describe, expect, it } from "vitest";
import { explainRegex } from "../explain";
import { CHEAT_SHEET, EXAMPLES } from "../reference";
import { groupNames, MAX_MATCHES, parseLiteral, regexError, runRegex, toLiteral } from "../run";

const run = (pattern: string, flags: string, text: string, replacement: string | null = null) =>
  runRegex({ pattern, flags, text, replacement });

describe("runRegex", () => {
  it("lists matches with groups and positions", () => {
    const { matches } = run("(?<a>\\d)(x)?(\\w)", "g", "1xy 2z");
    expect(matches).toEqual([
      { start: 0, end: 3, value: "1xy", groups: [
        { name: "a", value: "1", start: 0 }, { name: "2", value: "x", start: 1 }, { name: "3", value: "y", start: 2 },
      ] },
      { start: 4, end: 6, value: "2z", groups: [
        { name: "a", value: "2", start: 4 }, { name: "2", value: null, start: -1 }, { name: "3", value: "z", start: 5 },
      ] },
    ]);
  });
  it("stops at one without g and survives empty matches", () => {
    expect(run("a", "", "aaa").matches).toHaveLength(1);
    expect(run("x*", "g", "ab").matches.map((m) => m.start)).toEqual([0, 1, 2]);
    expect(run("", "gu", "👋a").matches.map((m) => m.start)).toEqual([0, 2, 3]);
  });
  it("agrees with matchAll", () => {
    for (const { pattern, flags, text } of EXAMPLES) {
      expect(run(pattern, flags, text).matches.map((m) => [m.start, m.value])).toEqual(
        [...text.matchAll(new RegExp(pattern, flags))].map((m) => [m.index, m[0]]),
      );
    }
  });
  it("limits the list and replaces everything", () => {
    const text = "a".repeat(MAX_MATCHES + 5);
    const result = run("a", "g", text, "b");
    expect(result).toMatchObject({ more: true, replaced: text.replace(/a/g, "b") });
    expect(run("a", "y", "aab", "x").replaced).toBe("xab");
  });
});

describe("examples do what they say", () => {
  const values = (id: string) => {
    const example = EXAMPLES.find((e) => e.id === id);
    if (!example) throw new Error(id);
    const result = run(example.pattern, example.flags, example.text, example.replacement ?? null);
    return { values: result.matches.map((m) => m.value), replaced: result.replaced };
  };
  it("matches the right things", () => {
    expect(values("email").values).toEqual(["ana@example.com", "sales+uk@shop.example.co.uk"]);
    expect(values("url").values).toEqual(["https://example.com/docs?page=2", "http://example.org"]);
    expect(values("date").replaced).toBe("Start: 14/03/2025\nEnd: 01/12/2025\nInvalid: 2025-13-40");
    expect(values("ipv4").values).toEqual(["192.168.0.1", "8.8.8.8"]);
    expect(values("color").values).toEqual(["#1a2B3c", "#fff"]);
    expect(values("phone").replaced).toBe("555-010-1234\n555-010-9876\n555-010-4321");
    expect(values("repeat").replaced).toBe("It was the best of times.\nWe need to talk.");
    expect(values("trim").replaced).toBe("First line\nSecond line\nThird line");
    expect(values("thousands").replaced).toBe("Population: 8,336,817\nBudget: 1,250,000");
    expect(values("letters").values).toEqual(["Zoë's", "café", "Größe", "Привет", "東京", "and", "mother-in-law"]);
  });
});

describe("literals", () => {
  it("reads and writes them", () => {
    expect(parseLiteral("/a[/]b\\/c/gi")).toEqual({ pattern: "a[/]b\\/c", flags: "gi" });
    expect(parseLiteral("/usr/bin")).toBeNull();
    expect(parseLiteral("a/b/g")).toBeNull();
    expect(toLiteral("a/b", "g")).toBe("/a\\/b/g");
  });
  it("names groups and reports errors", () => {
    expect(groupNames("(a)(?:b)(?<x>c)[(](?<=d)\\((?<y>e)")).toEqual([[2, "x"], [3, "y"]]);
    expect(regexError("a", "g")).toBeNull();
    expect(regexError("(a", "g")).toBe("Unterminated group.");
  });
});

describe("explainRegex", () => {
  const explain = (pattern: string, flags = "") => explainRegex(pattern, flags).map((e) => `${e.token} => ${e.text}`);
  it("describes each piece", () => {
    expect(explain("^ab+c\\.$")).toEqual([
      "^ => The start of the text",
      'a => "a"',
      'b+ => "b", one or more times',
      'c\\. => The text "c."',
      "$ => The end of the text",
    ]);
    expect(explain("(?<y>\\d{4})|[^a-z_]*?")).toEqual([
      '(?<y> => Start of group 1, named "y"',
      "\\d{4} => A digit (0-9), exactly 4 times",
      ') => End of group "y"',
      "| => Or: match what is before this, or else what comes after",
      '[^a-z_]*? => Any one character except a lowercase letter a-z or "_", zero or more times, as few as possible',
    ]);
    expect(explain("(a)+\\1\\b", "")).toEqual([
      "( => Start of group 1, which is captured",
      'a => "a"',
      ")+ => End of group 1; the whole group matches one or more times",
      "\\1 => The same text that group 1 matched",
      "\\b => The edge of a word: a word character on one side only",
    ]);
  });
  it("follows the flags", () => {
    expect(explain("^.", "ms")).toEqual(["^ => The start of a line", ". => Any character, including line breaks"]);
    expect(explain("\\p{L}+", "u")).toEqual(["\\p{L}+ => A letter in any language, one or more times"]);
    expect(explain("[\\w--[aeiou]]", "v")).toHaveLength(1);
  });
  it("covers the whole pattern, always", () => {
    const patterns = [
      ...EXAMPLES.map((e) => [e.pattern, e.flags]),
      ...CHEAT_SHEET.flatMap((s) => s.items.map((i) => [i.token, "u"])),
      ["a{,3}b{x}", ""], ["[]a][^]", ""], ["\\u{1F600}\\x41\\cJ\\0", "u"], ["(?i:a)(?-i:b)", ""], ["]}", ""], ["👋+", "u"], ["a{2}{", ""],
    ];
    for (const [pattern, flags] of patterns) {
      expect(explainRegex(pattern, flags).map((e) => e.token).join("")).toBe(pattern);
    }
  });
});

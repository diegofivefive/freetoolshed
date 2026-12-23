import { describe, expect, it } from "vitest";
import { parse as parseYamlLibrary } from "yaml";
import { detectDelimiter, fromCsv, toCsv } from "../csv";
import { JsonError, parseJson, type JsonNode } from "../parse";
import { searchTree, visibleRows } from "../tree";
import { findUnsafeNumbers, sortKeys, writeJson, writeYaml } from "../write";
import { fromYaml } from "../yaml";

const node = (text: string) => parseJson(text).node;
const mini = (value: JsonNode) => writeJson(value, null);
function error(text: string): JsonError {
  try {
    parseJson(text);
  } catch (e) {
    if (e instanceof JsonError) return e;
  }
  throw new Error(`No error for ${text}`);
}

const SAMPLES = [
  "null", "-0", "1.50", "[]", "{}", '"\\u00e9\\ud83d\\ude00"', '[1,[2,{"a":[]}],"x\\ny"]',
  '{"id":12345678901234567890,"n":1e400,"t":"tab\\t","":{"a b":null}}', '{"__proto__":1,"constructor":2}',
];

describe("parseJson", () => {
  it("agrees with JSON.parse", () => {
    for (const sample of SAMPLES) expect(JSON.parse(mini(node(sample)))).toEqual(JSON.parse(sample));
  });
  it("rejects what JSON.parse rejects", () => {
    for (const bad of ["", "[1,]", "{,}", "01", "1.", ".5", "+1", "'a'", "{a:1}", '"\\x"', '"a\nb"', "[1 2]", "tru", "[", '{"a"}', "1 2", "\u00a01"]) {
      expect(() => JSON.parse(bad), bad).toThrow();
      expect(() => parseJson(bad), bad).toThrow(JsonError);
    }
  });
  it("points at the mistake", () => {
    expect(error('{\n  "a": 1,\n  "b": 2,\n}')).toMatchObject({ line: 3, column: 9 });
    expect(error('{\n  "a": 1\n  "b": 2\n}')).toMatchObject({ line: 3, column: 3, message: "A comma is missing before this." });
    expect(error("[NaN]").message).toContain("null");
    expect(error("{'a': 1}").message).toContain("double quotes");
    expect(error('{"a": 007}').message).toContain("Write 7");
    expect(error('["abc').column).toBe(2);
    expect(error("[1").message).toContain("never closed");
  });
  it("keeps big numbers and spots duplicates", () => {
    expect(mini(node("[12345678901234567890, 1.10, 1E5]"))).toBe("[12345678901234567890,1.10,1E5]");
    expect(parseJson('{"a":1,"a":2}').duplicates).toEqual(["a"]);
    expect(findUnsafeNumbers(node("[9007199254740993, 1.10, 0.1, 1e400, 123, 100000000000000000000]"))).toEqual(["9007199254740993", "1e400"]);
  });
  it("repairs near-JSON", () => {
    const messy = "// note\n{a: 'it\\'s \"ok\"', b: [1, 2,], /* x */ c: True, d: None,}";
    expect(JSON.parse(mini(parseJson(messy, { lenient: true }).node))).toEqual({ a: 'it\'s "ok"', b: [1, 2], c: true, d: null });
  });
  it("stops at extreme nesting", () => {
    expect(() => parseJson("[".repeat(5000))).toThrow(/nested/);
  });
});

describe("writeJson", () => {
  it("formats like JSON.stringify", () => {
    const text = '{"b":[1,{"c":[]}],"a":{}}';
    expect(writeJson(node(text), "2")).toBe(JSON.stringify(JSON.parse(text), null, 2));
    expect(writeJson(node(text), "tab")).toBe(JSON.stringify(JSON.parse(text), null, "\t"));
    expect(mini(sortKeys(node('{"b":1,"a":{"d":1,"c":2}}')))).toBe('{"a":{"c":2,"d":1},"b":1}');
  });
});

describe("YAML", () => {
  const cases = [
    ...SAMPLES.filter((s) => !s.includes("1e400")),
    '{"a":"yes","b":"12","c":"- x","d":"a: b","e":"#x","f":"line 1\\nline 2\\n","g":"two\\n\\n","h":"  lead\\nx","i":"1e3","j":"null","k":"a #b","l":"x\\u0085y"}',
    '[[1,2],[{"a":1,"b":[{"c":"x\\ny"}]}],[[]]]',
    '{"list":[{"name":"A","tags":["x","y"]},{"name":"B"}],"nested":{"deep":{"er":1}},"2024-01-01":"2024-01-01","-":"-"}',
    '"a\\nb"', '["multi\\nline\\n\\nend"]',
  ];
  it("reads back the same with a standard parser", () => {
    for (const text of cases) expect(parseYamlLibrary(writeYaml(node(text))), writeYaml(node(text))).toEqual(JSON.parse(text));
  });
  it("round-trips through our own reader without losing digits", () => {
    const text = '{"id":12345678901234567890,"price":1.10,"list":[1,"1",null,true]}';
    expect(mini(fromYaml(writeYaml(node(text))).node)).toBe(text);
  });
  it("handles anchors, merges, several documents and special values", () => {
    expect(mini(fromYaml("base: &b {x: 1, y: 2}\nuse:\n  <<: *b\n  y: 3").node)).toBe('{"base":{"x":1,"y":2},"use":{"x":1,"y":3}}');
    expect(fromYaml("a: 1\n---\nb: 2")).toMatchObject({ warnings: [expect.stringContaining("2 documents")] });
    expect(mini(fromYaml("a: .inf\nb: 0x10\n1: x").node)).toBe('{"a":null,"b":16,"1":"x"}');
    expect(mini(fromYaml("").node)).toBe("null");
  });
  it("names the line of an error", () => {
    expect(() => fromYaml("a: 1\nb: [1, 2")).toThrow(expect.objectContaining({ line: 2 }));
  });
  it("refuses an alias bomb", () => {
    const levels = Array.from({ length: 9 }, (_, i) => `l${i + 1}: &l${i + 1} [${Array(10).fill(`*l${i}`).join(",")}]`);
    expect(() => fromYaml(`l0: &l0 x\n${levels.join("\n")}`)).toThrow(/300,000/);
  });
});

describe("CSV", () => {
  it("writes objects with nested and missing fields", () => {
    expect(toCsv(node('[{"a":1,"b":{"c":"x,y"}},{"a":"say \\"hi\\"","d":[1,2]}]'))).toBe(
      'a,b.c,d\r\n1,"x,y",\r\n"say ""hi""",,"[1,2]"\r\n',
    );
    expect(toCsv(node("[[1,2],[3]]"))).toBe("1,2\r\n3\r\n");
    expect(toCsv(node("[1,2]"))).toBe("value\r\n1\r\n2\r\n");
  });
  it("reads quotes, line breaks and types", () => {
    const options = { delimiter: "," as const, header: true, typed: true };
    expect(mini(fromCsv('id,name,ok\r\n007,"A ""B""\nC",TRUE\r\n12345678901234567890,,x\r\n', options).node)).toBe(
      '[{"id":"007","name":"A \\"B\\"\\nC","ok":true},{"id":12345678901234567890,"name":null,"ok":"x"}]',
    );
    expect(mini(fromCsv("a,a\n1,2,3", { ...options, typed: false }).node)).toBe('[{"a":"1","a_2":"2","column3":"3"}]');
    expect(fromCsv("a,b\n1", options).warnings).toHaveLength(1);
    expect(mini(fromCsv("a,b\n1,", { ...options, header: false }).node)).toBe('[["a","b"],[1,null]]');
    expect(() => fromCsv('a\n"b', options)).toThrow("line 2");
  });
  it("finds the separator", () => {
    expect(detectDelimiter('"a,b";c;d')).toBe(";");
    expect(detectDelimiter("a\tb")).toBe("\t");
    expect(detectDelimiter("one")).toBe(",");
  });
});

describe("tree", () => {
  const root = node('{"users":[{"first name":"Ada"},{"x":"nada"}],"n":1}');
  it("lists open rows with paths", () => {
    const { rows, more } = visibleRows(root, () => true, 100);
    expect(more).toBe(false);
    expect(rows.map((row) => row.path)).toEqual([
      "$", "$.users", "$.users[0]", '$.users[0]["first name"]', "$.users[1]", "$.users[1].x", "$.n",
    ]);
    expect(visibleRows(root, () => true, 3)).toMatchObject({ more: true, rows: { length: 3 } });
  });
  it("searches names and values", () => {
    const found = searchTree(root, "ADA");
    expect(found.matches).toEqual(['$.users[0]["first name"]', "$.users[1].x"]);
    expect(found.parents.has("$.users[1]")).toBe(true);
  });
});

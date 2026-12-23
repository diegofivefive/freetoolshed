/**
 * A JSON parser that keeps numbers and strings exactly as they were written and
 * reports where a mistake is. `lenient` also accepts the usual near-JSON:
 * comments, trailing commas, single quotes, unquoted names, Python's True/None.
 */
export type JsonNode =
  | { type: "object"; entries: { key: string; value: JsonNode }[] }
  | { type: "array"; items: JsonNode[] }
  | { type: "string"; value: string }
  /** `raw` is the number as written, so long ids keep every digit. */
  | { type: "number"; raw: string }
  | { type: "boolean"; value: boolean }
  | { type: "null" };

export class JsonError extends Error {
  line: number;
  column: number;
  offset: number;
  constructor(message: string, text: string, offset: number) {
    super(message);
    this.offset = offset;
    const before = text.slice(0, offset);
    this.line = before.split("\n").length;
    this.column = offset - before.lastIndexOf("\n");
  }
}

export interface ParseResult {
  node: JsonNode;
  /** Names used twice in the same object. */
  duplicates: string[];
}

const MAX_DEPTH = 1000;
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const NAME = /[\p{L}_$][\p{L}\p{N}_$]*/uy;
const ESCAPES: Record<string, string> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
};

export function parseJson(text: string, { lenient = false } = {}): ParseResult {
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const duplicates = new Set<string>();

  const fail = (message: string, offset = at): never => {
    throw new JsonError(message, text, Math.min(offset, text.length));
  };
  const describe = () => (at >= text.length ? "the end of the text" : `"${String.fromCodePoint(text.codePointAt(at) ?? 0)}"`);

  const skip = () => {
    for (;;) {
      const code = text.charCodeAt(at);
      if (code === 32 || code === 10 || code === 13 || code === 9 || (lenient && /\s/.test(text[at] ?? ""))) {
        at++;
      } else if (text[at] === "/" && (text[at + 1] === "/" || text[at + 1] === "*")) {
        if (!lenient) fail("JSON doesn't allow comments. Remove this one.");
        const line = text[at + 1] === "/";
        const end = text.indexOf(line ? "\n" : "*/", at + 2);
        at = end === -1 ? text.length : end + (line ? 1 : 2);
      } else if (lenient && text[at] === "#") {
        const end = text.indexOf("\n", at);
        at = end === -1 ? text.length : end + 1;
      } else {
        return;
      }
    }
  };

  const readString = (): string => {
    const quote = text[at];
    const start = at++;
    let value = "";
    let from = at;
    for (;;) {
      const char = text[at];
      if (char === undefined) return fail(`This text is never closed. Add a ${quote} at its end.`, start);
      if (char === quote) {
        value += text.slice(from, at++);
        return value;
      }
      if (char === "\\") {
        value += text.slice(from, at);
        const next = text[at + 1];
        if (next === "u") {
          const hex = text.slice(at + 2, at + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("\\u must be followed by four hexadecimal digits.");
          value += String.fromCharCode(parseInt(hex, 16));
          at += 6;
        } else if (next in ESCAPES) {
          value += ESCAPES[next];
          at += 2;
        } else if (lenient && next !== undefined) {
          if (next !== "\n") value += next;
          at += 2;
        } else {
          fail(`"\\${next ?? ""}" isn't a valid escape. Write a backslash as "\\\\".`);
        }
        from = at;
        continue;
      }
      if (char < " " && !lenient) {
        fail(
          char === "\n" || char === "\r"
            ? `This text runs past the end of the line. Close it with ${quote}, or write a line break as \\n.`
            : char === "\t"
              ? "Text can't contain a tab. Write it as \\t."
              : "Text can't contain a control character. Write it as \\u and four digits.",
        );
      }
      at++;
    }
  };

  const readName = (): string => {
    if (text[at] === '"') return readString();
    if (text[at] === "'") {
      if (!lenient) fail("Names need double quotes, not single quotes.");
      return readString();
    }
    NAME.lastIndex = at;
    const name = NAME.exec(text);
    if (name) {
      if (!lenient) fail(`Put the name ${name[0]} in double quotes.`);
      at = NAME.lastIndex;
      return name[0];
    }
    return fail(`Expected a name in double quotes, but found ${describe()}.`);
  };

  /** After a value inside [] or {}: true when another one follows. */
  const readComma = (close: string, kind: string): boolean => {
    skip();
    if (text[at] === close) {
      at++;
      return false;
    }
    if (text[at] === ",") {
      const comma = at++;
      skip();
      if (text[at] === close) {
        if (!lenient) fail(`Remove this comma: nothing follows it before the ${close}.`, comma);
        at++;
        return false;
      }
      return true;
    }
    if (at >= text.length) return fail(`The ${kind} is never closed. Add a ${close}.`);
    if (/["'\w[{-]/.test(text[at])) return fail("A comma is missing before this.");
    return fail(`Expected a comma or ${close}, but found ${describe()}.`);
  };

  const readValue = (depth: number): JsonNode => {
    if (depth > MAX_DEPTH) fail(`This is nested more than ${MAX_DEPTH.toLocaleString("en-US")} levels deep, which is more than this tool can show.`);
    skip();
    const char = text[at];
    if (char === "{") {
      at++;
      const entries: { key: string; value: JsonNode }[] = [];
      const seen = new Set<string>();
      skip();
      if (text[at] === "}") {
        at++;
        return { type: "object", entries };
      }
      do {
        skip();
        const key = readName();
        if (seen.has(key)) duplicates.add(key);
        seen.add(key);
        skip();
        if (text[at] !== ":") fail(`Expected a colon after the name, but found ${describe()}.`);
        at++;
        entries.push({ key, value: readValue(depth + 1) });
      } while (readComma("}", "object"));
      return { type: "object", entries };
    }
    if (char === "[") {
      at++;
      const items: JsonNode[] = [];
      skip();
      if (text[at] === "]") {
        at++;
        return { type: "array", items };
      }
      do items.push(readValue(depth + 1));
      while (readComma("]", "list"));
      return { type: "array", items };
    }
    if (char === '"') return { type: "string", value: readString() };
    if (char === "'") {
      if (!lenient) fail("Text needs double quotes, not single quotes.");
      return { type: "string", value: readString() };
    }
    if (char === undefined) return fail("A value is missing at the end of the text.");
    if (char === "-" || (char >= "0" && char <= "9")) {
      NUMBER.lastIndex = at;
      const match = NUMBER.exec(text);
      const end = match ? NUMBER.lastIndex : at;
      if (match && !/[\w.]/.test(text[end] ?? "")) {
        at = end;
        return { type: "number", raw: match[0] };
      }
      const word = /^[^\s,\]}:]+/.exec(text.slice(at, at + 60))?.[0] ?? char;
      if (/^-?0\d/.test(word)) fail(`Numbers can't start with extra zeros. Write ${word.replace(/^(-?)0+(?=\d)/, "$1")}, or put ${word} in quotes.`);
      fail(`${word} isn't a valid number. If it's text, put it in double quotes.`);
    }
    NAME.lastIndex = at;
    const word = NAME.exec(text)?.[0];
    if (word) {
      if (word === "true" || word === "false") {
        at += word.length;
        return { type: "boolean", value: word === "true" };
      }
      if (word === "null") {
        at += word.length;
        return { type: "null" };
      }
      if (lenient && (word === "True" || word === "False")) {
        at += word.length;
        return { type: "boolean", value: word === "True" };
      }
      if (lenient && ["None", "undefined", "NaN", "Infinity"].includes(word)) {
        at += word.length;
        return { type: "null" };
      }
      if (word === "NaN" || word === "Infinity" || word === "undefined" || word === "None") {
        fail(`JSON has no ${word}. Use null instead.`);
      }
      if (/^(true|false|null)$/i.test(word)) fail(`Write ${word.toLowerCase()} in lowercase.`);
      fail(`Put ${word} in double quotes.`);
    }
    if (char === "," || char === "]" || char === "}") fail(`A value is missing before this ${char}`);
    return fail(`Expected a value, but found ${describe()}.`);
  };

  const node = readValue(0);
  skip();
  if (at < text.length) {
    fail(
      /[{["\d]/.test(text[at])
        ? "There is a second value here. A JSON text holds one value, so put several in a list with [ ]."
        : `Expected the end of the text, but found ${describe()}.`,
    );
  }
  return { node, duplicates: [...duplicates] };
}

import type { JsonNode } from "./parse";
import { writeJson } from "./write";

export type Delimiter = "," | ";" | "\t" | "|";

/** Text of one cell. Lists inside a cell are written as JSON. */
function cellText(node: JsonNode): string {
  if (node.type === "string") return node.value;
  if (node.type === "null") return "";
  return writeJson(node, null);
}

function flatten(node: JsonNode, prefix: string, into: Map<string, string>): void {
  if (node.type === "object" && node.entries.length > 0) {
    for (const { key, value } of node.entries) flatten(value, prefix ? `${prefix}.${key}` : key, into);
  } else {
    into.set(prefix || "value", cellText(node));
  }
}

/** Lists of objects become a table with a header row. Nested names are joined with dots. */
export function toCsv(node: JsonNode, delimiter: Delimiter = ","): string {
  const quote = (text: string) =>
    text.includes(delimiter) || /["\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  const lines: string[] = [];
  const items = node.type === "array" ? node.items : [node];
  if (items.length > 0 && items.every((item) => item.type === "array")) {
    for (const item of items) {
      if (item.type === "array") lines.push(item.items.map((cell) => quote(cellText(cell))).join(delimiter));
    }
  } else {
    const rows = items.map((item) => {
      const cells = new Map<string, string>();
      flatten(item, "", cells);
      // An empty object is an empty row, not a "value" column holding {}.
      return item.type === "object" && item.entries.length === 0 ? new Map<string, string>() : cells;
    });
    const columns = [...new Set(rows.flatMap((row) => [...row.keys()]))];
    if (columns.length === 0) return "";
    lines.push(columns.map(quote).join(delimiter));
    for (const row of rows) lines.push(columns.map((column) => quote(row.get(column) ?? "")).join(delimiter));
  }
  return `${lines.join("\r\n")}\r\n`;
}

/** The separator that splits the first line into the most cells. */
export function detectDelimiter(text: string): Delimiter {
  const line = (/^(?:"(?:[^"]|"")*"|[^"\r\n])*/.exec(text)?.[0] ?? "").replace(/"(?:[^"]|"")*"/g, "");
  const options: Delimiter[] = [",", ";", "\t", "|"];
  const counts = options.map((option) => line.split(option).length);
  return options[counts.indexOf(Math.max(...counts))];
}

export function parseCsvRows(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let cell = "";
  const endRow = () => {
    row.push(cell);
    // Skip empty lines.
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
    cell = "";
  };
  while (at < text.length) {
    const char = text[at];
    if (char === '"' && cell === "") {
      const start = at++;
      for (;;) {
        const end = text.indexOf('"', at);
        if (end === -1) {
          const line = text.slice(0, start).split("\n").length;
          throw new Error(`The quote opened on line ${line} is never closed.`);
        }
        cell += text.slice(at, end);
        at = end + 1;
        if (text[at] !== '"') break;
        cell += '"';
        at++;
      }
      // Anything between the closing quote and the separator is kept as it is.
      while (at < text.length && text[at] !== delimiter && text[at] !== "\n" && text[at] !== "\r") cell += text[at++];
      if (at >= text.length) break;
      continue;
    }
    if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[at + 1] === "\n") at++;
      endRow();
    } else {
      cell += char;
    }
    at++;
  }
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}

export interface CsvOptions {
  delimiter: Delimiter;
  header: boolean;
  /** Turn numbers, true and false into JSON values instead of text. */
  typed: boolean;
}

export function fromCsv(text: string, { delimiter, header, typed }: CsvOptions): { node: JsonNode; warnings: string[] } {
  const rows = parseCsvRows(text, delimiter);
  const warnings: string[] = [];
  const value = (cell: string): JsonNode => {
    if (typed) {
      // Codes such as 007 aren't JSON numbers, so they stay text.
      if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(cell)) return { type: "number", raw: cell };
      if (/^(?:true|false)$/i.test(cell)) return { type: "boolean", value: cell.toLowerCase() === "true" };
      if (cell === "") return { type: "null" };
    }
    return { type: "string", value: cell };
  };
  if (!header) {
    return { node: { type: "array", items: rows.map((row) => ({ type: "array", items: row.map(value) })) }, warnings };
  }
  const [head = [], ...body] = rows;
  const width = Math.max(head.length, ...body.map((row) => row.length));
  const used = new Set<string>();
  const names = Array.from({ length: width }, (_, i) => {
    const base = head[i]?.trim() || `column${i + 1}`;
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base}_${n}`;
    used.add(name);
    return name;
  });
  const uneven = body.filter((row) => row.length !== head.length).length;
  if (uneven > 0) {
    warnings.push(
      `${uneven} ${uneven === 1 ? "row has" : "rows have"} a different number of cells than the header. Check the separator.`,
    );
  }
  return {
    node: {
      type: "array",
      items: body.map((row) => ({
        type: "object",
        entries: names.slice(0, Math.max(row.length, head.length)).map((key, i) => ({ key, value: value(row[i] ?? "") })),
      })),
    },
    warnings,
  };
}

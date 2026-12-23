import { isAlias, isMap, isScalar, isSeq, LineCounter, parseAllDocuments, type Document, type Node } from "yaml";
import type { JsonNode } from "./parse";

const MAX_NODES = 300_000;

/** Read YAML into the same tree as JSON. Throws an Error that names the line. */
export function fromYaml(text: string): { node: JsonNode; warnings: string[] } {
  const lineCounter = new LineCounter();
  const parsed = parseAllDocuments(text, { lineCounter, prettyErrors: false, merge: true, intAsBigInt: true });
  const documents: Document[] = "empty" in parsed ? [] : [...parsed];
  const warnings = new Set<string>();
  let nodes = 0;

  const convert = (document: Document, node: Node | null | unknown): JsonNode => {
    if (++nodes > MAX_NODES) throw new Error("This YAML expands to more than 300,000 values, which is too many to show.");
    if (isAlias(node)) return convert(document, node.resolve(document));
    if (isSeq(node)) return { type: "array", items: node.items.map((item) => convert(document, item)) };
    if (isMap(node)) {
      const entries = new Map<string, JsonNode>();
      for (const { key, value } of node.items) {
        const name = isAlias(key) ? key.resolve(document) : key;
        const isMerge = isScalar(name) && (name.value === "<<" || typeof name.value === "symbol") && name.type !== "QUOTE_DOUBLE" && name.type !== "QUOTE_SINGLE";
        if (isMerge) {
          // Values written directly win over merged ones.
          const sources = convert(document, value);
          for (const source of sources.type === "array" ? sources.items : [sources]) {
            if (source.type !== "object") continue;
            for (const entry of source.entries) if (!entries.has(entry.key)) entries.set(entry.key, entry.value);
          }
          continue;
        }
        const label = isScalar(name) ? (name.source ?? String(name.value)) : String(name);
        if (!isScalar(name)) warnings.add("JSON names must be text, so lists or objects used as names were written as text.");
        entries.set(label, convert(document, value));
      }
      return { type: "object", entries: [...entries].map(([key, value]) => ({ key, value })) };
    }
    const value = isScalar(node) ? node.value : node;
    const source = isScalar(node) ? node.source : undefined;
    if (value === null || value === undefined) return { type: "null" };
    if (typeof value === "boolean") return { type: "boolean", value };
    if (typeof value === "bigint") return { type: "number", raw: value.toString() };
    if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        warnings.add("JSON has no infinity or NaN, so those values became null.");
        return { type: "null" };
      }
      // Keep the digits as written when JSON allows them.
      const raw = source && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(source) ? source : JSON.stringify(value);
      return { type: "number", raw };
    }
    return { type: "string", value: String(value) };
  };

  for (const document of documents) {
    const error = document.errors[0];
    if (error) {
      const { line, col } = lineCounter.linePos(error.pos[0]);
      const message = error.message.replace(/\s+/g, " ").replace(/\.?$/, ".");
      throw new YamlError(message, line, col, error.pos[0]);
    }
  }
  if (documents.length > 1) {
    warnings.add(`This file holds ${documents.length} documents. They became one list.`);
    return {
      node: { type: "array", items: documents.map((document) => convert(document, document.contents)) },
      warnings: [...warnings],
    };
  }
  const node: JsonNode = documents[0] ? convert(documents[0], documents[0].contents) : { type: "null" };
  return { node, warnings: [...warnings] };
}

export class YamlError extends Error {
  constructor(
    message: string,
    public line: number,
    public column: number,
    public offset: number,
  ) {
    super(message);
  }
}

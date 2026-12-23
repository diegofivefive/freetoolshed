import type { JsonNode } from "./parse";

export type Indent = "2" | "4" | "tab";

const byKey = (a: { key: string }, b: { key: string }) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

export function sortKeys(node: JsonNode): JsonNode {
  if (node.type === "array") return { type: "array", items: node.items.map(sortKeys) };
  if (node.type !== "object") return node;
  return {
    type: "object",
    entries: [...node.entries].sort(byKey).map(({ key, value }) => ({ key, value: sortKeys(value) })),
  };
}

/** Pass null for `indent` to write everything on one line. */
export function writeJson(node: JsonNode, indent: Indent | null): string {
  const unit = indent === null ? "" : indent === "tab" ? "\t" : " ".repeat(Number(indent));
  const parts: string[] = [];
  const write = (value: JsonNode, pad: string) => {
    switch (value.type) {
      case "string":
        parts.push(JSON.stringify(value.value));
        return;
      case "number":
        parts.push(value.raw);
        return;
      case "boolean":
        parts.push(String(value.value));
        return;
      case "null":
        parts.push("null");
        return;
    }
    const object = value.type === "object";
    const size = object ? value.entries.length : value.items.length;
    if (size === 0) {
      parts.push(object ? "{}" : "[]");
      return;
    }
    const inner = pad + unit;
    const start = indent === null ? "" : `\n${inner}`;
    parts.push(object ? "{" : "[");
    for (let i = 0; i < size; i++) {
      parts.push(i ? `,${start}` : start);
      if (object) {
        const { key, value: child } = value.entries[i];
        parts.push(JSON.stringify(key), indent === null ? ":" : ": ");
        write(child, inner);
      } else {
        write(value.items[i], inner);
      }
    }
    if (indent !== null) parts.push(`\n${pad}`);
    parts.push(object ? "}" : "]");
  };
  write(node, "");
  return parts.join("");
}

/** Plain words YAML would read as something other than text. */
const YAML_WORDS = /^(?:true|false|null|yes|no|on|off|y|n|~)$/i;

function yamlText(text: string, pad: string, isKey: boolean): string {
  if (/^[\p{L}_][\p{L}\p{N}_ ./()+-]*$/u.test(text) && !text.endsWith(" ") && !YAML_WORDS.test(text)) return text;
  const block =
    !isKey &&
    /\n/.test(text.trimEnd()) &&
    !/^\s/.test(text) &&
    !/[^\S\n]\n|[^\S\n]$|[\x00-\x08\x0b-\x1f\x7f-\x9f\u2028\u2029\ufeff]/.test(text);
  if (block) {
    const trailing = /\n*$/.exec(text)?.[0].length ?? 0;
    const chomp = trailing === 0 ? "-" : trailing === 1 ? "" : "+";
    const body = trailing > 0 ? text.slice(0, -1) : text;
    return `|${chomp}\n${body.replace(/^(?=.)/gm, pad)}`;
  }
  // Double-quoted YAML text uses the same escapes as JSON.
  return JSON.stringify(text).replace(/[\x7f-\x9f\u2028\u2029\ufeff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

export function writeYaml(node: JsonNode): string {
  const lines: string[] = [];
  /** Write `value` after `lead` ("name:" or "-"), with children at `pad`. */
  const write = (value: JsonNode, lead: string, pad: string) => {
    const gap = lead ? " " : "";
    if (value.type === "object" && value.entries.length > 0) {
      // The first name can share the line of a list dash.
      let first = lead.trimStart() === "-" || lead === "" ? lead + gap : (lines.push(lead), pad);
      if (lead === "") first = pad;
      for (const { key, value: child } of value.entries) {
        write(child, `${first}${yamlText(key, "", true)}:`, `${pad}  `);
        first = pad;
      }
    } else if (value.type === "array" && value.items.length > 0) {
      if (lead) lines.push(lead);
      for (const item of value.items) write(item, `${pad}-`, `${pad}  `);
    } else if (value.type === "string") {
      lines.push(lead + gap + yamlText(value.value, pad || "  ", false));
    } else {
      lines.push(lead + gap + writeJson(value, null));
    }
  };
  write(node, "", "");
  return `${lines.join("\n")}\n`;
}

/** Numbers that programs using ordinary 64-bit floats would round. */
export function findUnsafeNumbers(node: JsonNode, limit = 3): string[] {
  const found: string[] = [];
  const visit = (value: JsonNode) => {
    if (found.length >= limit) return;
    if (value.type === "object") for (const entry of value.entries) visit(entry.value);
    else if (value.type === "array") value.items.forEach(visit);
    else if (value.type === "number" && !isExact(value.raw)) found.push(value.raw);
  };
  visit(node);
  return found;
}

/** Digits and exponent without padding: "1.50e2" and "150" give the same answer. */
function canonical(raw: string): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw);
  if (!match) return raw;
  const [, sign, whole, fraction = "", exponent = "0"] = match;
  const digits = (whole + fraction).replace(/^0+/, "");
  const trimmed = digits.replace(/0+$/, "");
  if (!trimmed) return "0";
  return `${sign}${trimmed}e${Number(exponent) - fraction.length + digits.length - trimmed.length}`;
}

function isExact(raw: string): boolean {
  if (raw.length < 16 && !/e/i.test(raw)) return true;
  const value = Number(raw);
  return Number.isFinite(value) && canonical(String(value)) === canonical(raw);
}

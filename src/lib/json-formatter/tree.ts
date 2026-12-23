import type { JsonNode } from "./parse";

export interface TreeRow {
  /** JSONPath such as $.users[0].name */
  path: string;
  depth: number;
  /** Name in its object, or position in its list. null for the root. */
  label: string | number | null;
  node: JsonNode;
  children: number;
  open: boolean;
}

export function childPath(parent: string, key: string | number): string {
  if (typeof key === "number") return `${parent}[${key}]`;
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
}

export function childrenOf(node: JsonNode): { label: string | number; node: JsonNode }[] {
  if (node.type === "object") return node.entries.map(({ key, value }) => ({ label: key, node: value }));
  if (node.type === "array") return node.items.map((item, i) => ({ label: i, node: item }));
  return [];
}

const sizeOf = (node: JsonNode) =>
  node.type === "object" ? node.entries.length : node.type === "array" ? node.items.length : 0;

/** The rows a tree shows, up to `limit`. `isOpen` decides which branches are unfolded. */
export function visibleRows(
  root: JsonNode,
  isOpen: (path: string, depth: number) => boolean,
  limit: number,
): { rows: TreeRow[]; more: boolean } {
  const rows: TreeRow[] = [];
  let more = false;
  const visit = (node: JsonNode, label: string | number | null, path: string, depth: number) => {
    if (rows.length >= limit) {
      more = true;
      return;
    }
    const children = sizeOf(node);
    const open = children > 0 && isOpen(path, depth);
    rows.push({ path, depth, label, node, children, open });
    if (!open) return;
    for (const child of childrenOf(node)) {
      if (more) return;
      visit(child.node, child.label, childPath(path, child.label), depth + 1);
    }
  };
  visit(root, null, "$", 0);
  return { rows, more };
}

export function valueText(node: JsonNode): string {
  switch (node.type) {
    case "string":
      return node.value;
    case "number":
      return node.raw;
    case "boolean":
      return String(node.value);
    case "null":
      return "null";
    default:
      return "";
  }
}

/** Paths whose name or value contains the text, with the branches that lead to them. */
export function searchTree(
  root: JsonNode,
  query: string,
  limit = 1000,
): { matches: string[]; parents: Set<string>; more: boolean } {
  const needle = query.toLowerCase();
  const matches: string[] = [];
  const parents = new Set<string>();
  let more = false;
  const trail: string[] = [];
  const visit = (node: JsonNode, label: string | number | null, path: string) => {
    if (more) return;
    const inName = typeof label === "string" && label.toLowerCase().includes(needle);
    if (inName || valueText(node).toLowerCase().includes(needle)) {
      if (matches.length >= limit) {
        more = true;
        return;
      }
      matches.push(path);
      for (const parent of trail) parents.add(parent);
    }
    trail.push(path);
    for (const child of childrenOf(node)) visit(child.node, child.label, childPath(path, child.label));
    trail.pop();
  };
  if (needle) visit(root, null, "$");
  return { matches, parents, more };
}

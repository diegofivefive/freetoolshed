import { newId } from "./constants";
import { readDiagram } from "./schema";
import type { ExportEnvelope, FlowchartDiagram, SavedDiagram } from "./types";

/** The diagram being edited, saved as you go. */
const DRAFT_KEY = "freetoolshed-flowchart-draft";
/** "My flowcharts", newest first. */
const LIST_KEY = "freetoolshed-flowchart-history";

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** False when the browser's storage is full or blocked. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadDraft = (): FlowchartDiagram | null => readDiagram(read(DRAFT_KEY));
export const saveDraft = (diagram: FlowchartDiagram): boolean => write(DRAFT_KEY, diagram);

export function readList(raw: unknown): SavedDiagram[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((entry: Partial<SavedDiagram> | null) => {
    const diagram = readDiagram(entry?.diagram);
    if (!diagram) return [];
    const id = typeof entry?.id === "string" ? entry.id : newId();
    // Earlier versions saved several copies under one diagram id. Each becomes its own.
    if (seen.has(diagram.id)) diagram.id = seen.has(id) ? newId() : id;
    seen.add(diagram.id);
    const now = new Date().toISOString();
    const createdAt = typeof entry?.createdAt === "string" ? entry.createdAt : now;
    return [{ id, diagram, createdAt, updatedAt: typeof entry?.updatedAt === "string" ? entry.updatedAt : createdAt }];
  });
}

export const loadList = (): SavedDiagram[] => readList(read(LIST_KEY));
export const saveList = (list: SavedDiagram[]): boolean => write(LIST_KEY, list);

/** Add the diagram, or replace the earlier version of it. */
export function putInList(list: SavedDiagram[], diagram: FlowchartDiagram): SavedDiagram[] {
  const now = new Date().toISOString();
  const earlier = list.find((entry) => entry.diagram.id === diagram.id);
  if (earlier && JSON.stringify(earlier.diagram) === JSON.stringify(diagram)) return list;
  return [
    { id: earlier?.id ?? newId(), diagram, createdAt: earlier?.createdAt ?? now, updatedAt: now },
    ...list.filter((entry) => entry !== earlier),
  ];
}

export function toJson(diagrams: FlowchartDiagram[]): string {
  const now = new Date().toISOString();
  const envelope: ExportEnvelope = {
    tool: "freetoolshed-flowchart-maker",
    version: 1,
    exportedAt: now,
    diagrams: diagrams.map((diagram) => ({ id: newId(), diagram, createdAt: now, updatedAt: now })),
  };
  return JSON.stringify(envelope, null, 2);
}

/** Diagrams from an exported file, with new ids so they never replace existing ones. */
export function fromJson(text: string): FlowchartDiagram[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  const entries = (parsed as { diagrams?: unknown } | null)?.diagrams;
  const found = Array.isArray(entries)
    ? entries.map((entry: { diagram?: unknown } | null) => readDiagram(entry?.diagram))
    : [readDiagram(parsed)];
  return found.flatMap((diagram) => (diagram ? [{ ...diagram, id: newId() }] : []));
}

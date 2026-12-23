import { z } from "zod";
import { DEFAULT_EDGE_STYLE, DEFAULT_NODE_STYLE, emptyDiagram, MIN_NODE_SIZE, newId } from "./constants";
import type { FlowchartDiagram, FlowchartEdge, FlowchartNode } from "./types";

/**
 * Reading saved diagrams and imported files. Anything odd falls back to a
 * default, and shapes or lines that can't be used are left out, so one bad
 * value never costs someone their whole diagram.
 */

const number = (fallback: number) => z.number().finite().catch(fallback);
/** Colors end up in SVG attributes, so only plain color syntax is let through. */
const color = (fallback: string) =>
  z.string().regex(/^(#[0-9a-f]{3,8}|[a-z]+)$/i).catch(fallback);
const opacity = z.number().min(0).max(1).catch(1);
const anchor = z.enum(["top", "right", "bottom", "left"]);
const arrow = z.enum(["none", "arrow", "filled-arrow", "diamond", "circle"]);

const nodeStyle = z.object({
  fill: color(DEFAULT_NODE_STYLE.fill),
  stroke: color(DEFAULT_NODE_STYLE.stroke),
  strokeWidth: z.number().min(0).max(40).catch(DEFAULT_NODE_STYLE.strokeWidth),
  fontSize: z.number().min(4).max(200).catch(DEFAULT_NODE_STYLE.fontSize),
  fontWeight: z.enum(["normal", "bold"]).catch("normal"),
  textAlign: z.enum(["left", "center", "right"]).catch("center"),
  textColor: color(DEFAULT_NODE_STYLE.textColor),
  opacity,
});

const nodeSchema = z.object({
  id: z.string().min(1),
  shape: z
    .enum([
      "process",
      "decision",
      "terminal",
      "io",
      "document",
      "predefined-process",
      "manual-input",
      "preparation",
      "database",
      "connector",
      "comment",
    ])
    .catch("process"),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().min(MIN_NODE_SIZE).max(20000).catch(160),
  height: z.number().min(MIN_NODE_SIZE).max(20000).catch(80),
  text: z.string().catch(""),
  style: nodeStyle.catch(DEFAULT_NODE_STYLE),
  rotation: number(0),
  locked: z.boolean().catch(false),
  zIndex: number(0),
});

const edgeSchema = z.object({
  id: z.string().min(1),
  sourceNodeId: z.string(),
  sourceAnchor: anchor.catch("bottom"),
  targetNodeId: z.string(),
  targetAnchor: anchor.catch("top"),
  routeType: z.enum(["straight", "bezier", "orthogonal"]).catch("orthogonal"),
  controlPoints: z.array(z.object({ x: z.number().finite(), y: z.number().finite() })).catch([]),
  label: z.string().catch(""),
  style: z
    .object({
      stroke: color(DEFAULT_EDGE_STYLE.stroke),
      strokeWidth: z.number().min(0.25).max(40).catch(DEFAULT_EDGE_STYLE.strokeWidth),
      dashArray: z.string().regex(/^[\d. ]*$/).catch(""),
      arrowHead: arrow.catch("filled-arrow"),
      arrowTail: arrow.catch("none"),
      opacity,
    })
    .catch(DEFAULT_EDGE_STYLE),
  zIndex: number(0),
});

function valid<T>(items: unknown, schema: z.ZodType<T>): T[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const result = schema.safeParse(item);
    return result.success ? [result.data] : [];
  });
}

/** Null when this isn't a diagram at all. */
export function readDiagram(raw: unknown): FlowchartDiagram | null {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as { nodes?: unknown }).nodes)) return null;
  const data = raw as Record<string, unknown>;
  const defaults = emptyDiagram();
  const seen = new Set<string>();
  const unique = (item: { id: string }) => !seen.has(item.id) && Boolean(seen.add(item.id));
  const nodes: FlowchartNode[] = valid(data.nodes, nodeSchema).filter(unique);
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges: FlowchartEdge[] = valid(data.edges, edgeSchema)
    .filter(unique)
    .filter((edge) => nodeIds.has(edge.sourceNodeId) && nodeIds.has(edge.targetNodeId));
  return {
    id: typeof data.id === "string" && data.id ? data.id : newId(),
    name: typeof data.name === "string" ? data.name.slice(0, 200) : defaults.name,
    nodes,
    edges,
    gridSize: z.number().min(5).max(200).catch(defaults.gridSize).parse(data.gridSize),
    gridSnap: data.gridSnap !== false,
    gridVisible: data.gridVisible !== false,
    backgroundColor: color(defaults.backgroundColor).parse(data.backgroundColor),
  };
}

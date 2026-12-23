import { DEFAULT_EDGE_STYLE, DEFAULT_NODE_STYLE, MAX_UNDO, newId, shapePreset } from "./constants";
import { centerOf, nodeBounds, overlaps, unionBox } from "./geometry";
import { textArea, textWidth, wrapText } from "./text-layout";
import type {
  AnchorPosition,
  EdgeStyle,
  FlowchartDiagram,
  FlowchartEdge,
  FlowchartNode,
  NodeShapeType,
  NodeStyle,
  Point,
  RouteType,
} from "./types";

/* State with undo */

export interface EditorState {
  diagram: FlowchartDiagram;
  /** Ids of nodes and edges. */
  selection: string[];
  undo: FlowchartDiagram[];
  redo: FlowchartDiagram[];
  /** Edits with the same key right after each other, such as nudges, undo together. */
  last: { key: string; at: number } | null;
}

export type EditorAction =
  | { type: "open"; diagram: FlowchartDiagram }
  /** One undoable step. `from` is the diagram before a drag that was shown with "preview". */
  | { type: "change"; diagram: FlowchartDiagram; select?: string[]; from?: FlowchartDiagram; key?: string; at?: number }
  /** Shown while dragging; not undoable. */
  | { type: "preview"; diagram: FlowchartDiagram }
  | { type: "select"; ids: string[] }
  | { type: "undo" }
  | { type: "redo" };

const MERGE_WITHIN = 1000;

export function openEditor(diagram: FlowchartDiagram): EditorState {
  return { diagram, selection: [], undo: [], redo: [], last: null };
}

function existing(diagram: FlowchartDiagram, ids: string[]): string[] {
  const all = new Set([...diagram.nodes, ...diagram.edges].map((item) => item.id));
  return ids.filter((id) => all.has(id));
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "open":
      return openEditor(action.diagram);
    case "preview":
      return { ...state, diagram: action.diagram };
    case "select":
      return { ...state, selection: action.ids, last: null };
    case "change": {
      const { diagram, key, at = 0 } = action;
      const from = action.from ?? state.diagram;
      const selection = existing(diagram, action.select ?? state.selection);
      if (diagram === from) return { ...state, diagram, selection };
      const merge = key !== undefined && state.last?.key === key && at - state.last.at < MERGE_WITHIN && state.undo.length > 0;
      return {
        diagram,
        selection,
        undo: merge ? state.undo : [...state.undo, from].slice(-MAX_UNDO),
        redo: [],
        last: key === undefined ? null : { key, at },
      };
    }
    case "undo":
    case "redo": {
      const [from, to] = action.type === "undo" ? [state.undo, state.redo] : [state.redo, state.undo];
      const diagram = from.at(-1);
      if (!diagram) return state;
      const rest = from.slice(0, -1);
      const other = [...to, state.diagram];
      return {
        diagram,
        selection: existing(diagram, state.selection),
        undo: action.type === "undo" ? rest : other,
        redo: action.type === "undo" ? other : rest,
        last: null,
      };
    }
  }
}

/* Changes to a diagram. Each returns a new diagram, or the same one when nothing changes. */

const topDepth = (diagram: FlowchartDiagram) => Math.max(0, ...diagram.nodes.map((node) => node.zIndex)) + 1;

export function makeNode(diagram: FlowchartDiagram, shape: NodeShapeType, center: Point): FlowchartNode {
  const { width, height, fill } = shapePreset(shape);
  const place = (value: number, size: number) => {
    const start = value - size / 2;
    return diagram.gridSnap ? Math.round(start / diagram.gridSize) * diagram.gridSize : Math.round(start);
  };
  return {
    id: newId(),
    shape,
    x: place(center.x, width),
    y: place(center.y, height),
    width,
    height,
    text: "",
    style: { ...DEFAULT_NODE_STYLE, fill, textAlign: shape === "comment" ? "left" : "center" },
    rotation: 0,
    locked: false,
    zIndex: topDepth(diagram),
  };
}

export const addNode = (diagram: FlowchartDiagram, node: FlowchartNode): FlowchartDiagram => ({
  ...diagram,
  nodes: [...diagram.nodes, node],
});

/** Move a new node down until it doesn't cover another. */
export function findSpace(diagram: FlowchartDiagram, node: FlowchartNode): FlowchartNode {
  let placed = node;
  for (let i = 0; i < 200 && diagram.nodes.some((other) => overlaps(nodeBounds(other), nodeBounds(placed))); i++) {
    placed = { ...placed, y: placed.y + diagram.gridSize };
  }
  return placed;
}

export interface EdgeEnd {
  nodeId: string;
  side: AnchorPosition;
}

export function addEdge(
  diagram: FlowchartDiagram,
  source: EdgeEnd,
  target: EdgeEnd,
  routeType: RouteType,
): { diagram: FlowchartDiagram; id: string } {
  const same = diagram.edges.find(
    (edge) =>
      edge.sourceNodeId === source.nodeId &&
      edge.targetNodeId === target.nodeId &&
      edge.sourceAnchor === source.side &&
      edge.targetAnchor === target.side,
  );
  if (same) return { diagram, id: same.id };
  const edge: FlowchartEdge = {
    id: newId(),
    sourceNodeId: source.nodeId,
    sourceAnchor: source.side,
    targetNodeId: target.nodeId,
    targetAnchor: target.side,
    routeType,
    controlPoints: [],
    label: "",
    style: DEFAULT_EDGE_STYLE,
    zIndex: diagram.edges.length,
  };
  return { diagram: { ...diagram, edges: [...diagram.edges, edge] }, id: edge.id };
}

export function updateNodes(
  diagram: FlowchartDiagram,
  ids: string[],
  patch: Partial<Omit<FlowchartNode, "id" | "style">> & { style?: Partial<NodeStyle> },
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) =>
      ids.includes(node.id) ? { ...node, ...patch, style: { ...node.style, ...patch.style } } : node,
    ),
  };
}

export function updateEdges(
  diagram: FlowchartDiagram,
  ids: string[],
  patch: Partial<Omit<FlowchartEdge, "id" | "style">> & { style?: Partial<EdgeStyle> },
): FlowchartDiagram {
  return {
    ...diagram,
    edges: diagram.edges.map((edge) =>
      ids.includes(edge.id) ? { ...edge, ...patch, style: { ...edge.style, ...patch.style } } : edge,
    ),
  };
}

export function moveNodes(diagram: FlowchartDiagram, ids: string[], delta: Point): FlowchartDiagram {
  if (delta.x === 0 && delta.y === 0) return diagram;
  const moving = new Set(diagram.nodes.filter((node) => ids.includes(node.id) && !node.locked).map((node) => node.id));
  if (moving.size === 0) return diagram;
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) =>
      moving.has(node.id) ? { ...node, x: node.x + delta.x, y: node.y + delta.y } : node,
    ),
    // Bends move along when both ends do.
    edges: diagram.edges.map((edge) =>
      edge.controlPoints.length > 0 && moving.has(edge.sourceNodeId) && moving.has(edge.targetNodeId)
        ? { ...edge, controlPoints: edge.controlPoints.map(({ x, y }) => ({ x: x + delta.x, y: y + delta.y })) }
        : edge,
    ),
  };
}

/** Locked shapes stay. Lines go with their shapes. */
export function removeItems(diagram: FlowchartDiagram, ids: string[]): FlowchartDiagram {
  const gone = new Set(diagram.nodes.filter((node) => ids.includes(node.id) && !node.locked).map((node) => node.id));
  const edges = diagram.edges.filter(
    (edge) => !ids.includes(edge.id) && !gone.has(edge.sourceNodeId) && !gone.has(edge.targetNodeId),
  );
  if (gone.size === 0 && edges.length === diagram.edges.length) return diagram;
  return { ...diagram, nodes: diagram.nodes.filter((node) => !gone.has(node.id)), edges };
}

export interface Clipping {
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
}

/** The selected shapes with the lines between them. */
export function copyItems(diagram: FlowchartDiagram, ids: string[]): Clipping | null {
  const nodes = diagram.nodes.filter((node) => ids.includes(node.id));
  if (nodes.length === 0) return null;
  const inside = new Set(nodes.map((node) => node.id));
  return { nodes, edges: diagram.edges.filter((edge) => inside.has(edge.sourceNodeId) && inside.has(edge.targetNodeId)) };
}

export function pasteItems(
  diagram: FlowchartDiagram,
  clipping: Clipping,
  offset: Point,
): { diagram: FlowchartDiagram; ids: string[] } {
  const newIds = new Map(clipping.nodes.map((node) => [node.id, newId()]));
  const depth = topDepth(diagram);
  const nodes = clipping.nodes.map((node, i) => ({
    ...node,
    id: newIds.get(node.id) ?? newId(),
    x: node.x + offset.x,
    y: node.y + offset.y,
    zIndex: depth + i,
    locked: false,
  }));
  const edges = clipping.edges.map((edge) => ({
    ...edge,
    id: newId(),
    sourceNodeId: newIds.get(edge.sourceNodeId) ?? "",
    targetNodeId: newIds.get(edge.targetNodeId) ?? "",
    controlPoints: edge.controlPoints.map(({ x, y }) => ({ x: x + offset.x, y: y + offset.y })),
  }));
  return {
    diagram: { ...diagram, nodes: [...diagram.nodes, ...nodes], edges: [...diagram.edges, ...edges] },
    ids: [...nodes, ...edges].map((item) => item.id),
  };
}

export function reorder(diagram: FlowchartDiagram, ids: string[], to: "front" | "back"): FlowchartDiagram {
  const sorted = [...diagram.nodes].sort((a, b) => a.zIndex - b.zIndex);
  const chosen = sorted.filter((node) => ids.includes(node.id));
  const rest = sorted.filter((node) => !ids.includes(node.id));
  const depth = new Map((to === "front" ? [...rest, ...chosen] : [...chosen, ...rest]).map((node, i) => [node.id, i]));
  return { ...diagram, nodes: diagram.nodes.map((node) => ({ ...node, zIndex: depth.get(node.id) ?? node.zIndex })) };
}

export type Alignment = "left" | "center" | "right" | "top" | "middle" | "bottom" | "spreadX" | "spreadY";

export function alignNodes(diagram: FlowchartDiagram, ids: string[], how: Alignment): FlowchartDiagram {
  const nodes = diagram.nodes.filter((node) => ids.includes(node.id) && !node.locked);
  const all = unionBox(nodes.map(nodeBounds));
  if (!all || nodes.length < 2) return diagram;
  const middle = centerOf(all);
  const shifts = new Map<string, Point>();

  if (how === "spreadX" || how === "spreadY") {
    // Equal gaps, with the outer two staying where they are.
    const axis = how === "spreadX" ? "x" : "y";
    const size = how === "spreadX" ? "width" : "height";
    const boxes = nodes.map((node) => ({ id: node.id, box: nodeBounds(node) })).sort((a, b) => a.box[axis] - b.box[axis]);
    const gap = (all[size] - boxes.reduce((sum, { box }) => sum + box[size], 0)) / (boxes.length - 1);
    let next = all[axis];
    for (const { id, box } of boxes) {
      shifts.set(id, { x: 0, y: 0, [axis]: next - box[axis] });
      next += box[size] + gap;
    }
  } else {
    for (const node of nodes) {
      const box = nodeBounds(node);
      const x =
        how === "left" ? all.x - box.x
        : how === "right" ? all.x + all.width - box.x - box.width
        : how === "center" ? middle.x - box.x - box.width / 2
        : 0;
      const y =
        how === "top" ? all.y - box.y
        : how === "bottom" ? all.y + all.height - box.y - box.height
        : how === "middle" ? middle.y - box.y - box.height / 2
        : 0;
      shifts.set(node.id, { x, y });
    }
  }
  return [...shifts].reduce((now, [id, shift]) => moveNodes(now, [id], shift), diagram);
}

/** Make shapes taller when their text no longer fits. Never smaller. */
export function growToFit(diagram: FlowchartDiagram, id: string): FlowchartDiagram {
  const node = diagram.nodes.find((item) => item.id === id);
  if (!node || node.shape === "connector") return diagram;
  const area = textArea(node);
  const { fontSize, fontWeight } = node.style;
  const lines = wrapText(node.text, area.width, (text) => textWidth(text, fontSize, fontWeight === "bold"));
  // Slanted shapes have less room near the top and bottom.
  const share = node.shape === "decision" ? 0.6 : area.height / node.height;
  const needed = (lines.length * fontSize * 1.3 + 12) / share;
  if (needed <= node.height) return diagram;
  const step = diagram.gridSnap ? diagram.gridSize : 1;
  return updateNodes(diagram, [id], { height: Math.ceil(needed / step) * step });
}

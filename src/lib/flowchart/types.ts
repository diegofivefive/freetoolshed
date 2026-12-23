// Node shape types

export type NodeShapeType =
  | "process"
  | "decision"
  | "terminal"
  | "io"
  | "document"
  | "predefined-process"
  | "manual-input"
  | "preparation"
  | "database"
  | "connector"
  | "comment";

// Anchors

export type AnchorPosition = "top" | "right" | "bottom" | "left";

// Node

export interface NodeStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  fontSize: number;
  fontWeight: "normal" | "bold";
  textAlign: "left" | "center" | "right";
  textColor: string;
  opacity: number;
}

export interface FlowchartNode {
  id: string;
  shape: NodeShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  style: NodeStyle;
  /** Clockwise degrees around the center. */
  rotation: number;
  locked: boolean;
  zIndex: number;
}

// Edge

export type RouteType = "straight" | "bezier" | "orthogonal";
export type ArrowHead = "none" | "arrow" | "filled-arrow" | "diamond" | "circle";

export interface EdgeStyle {
  stroke: string;
  strokeWidth: number;
  dashArray: string;
  arrowHead: ArrowHead;
  arrowTail: ArrowHead;
  opacity: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface FlowchartEdge {
  id: string;
  sourceNodeId: string;
  sourceAnchor: AnchorPosition;
  targetNodeId: string;
  targetAnchor: AnchorPosition;
  routeType: RouteType;
  /** Set when the visitor has bent the line. One point: see routing.ts. */
  controlPoints: Point[];
  label: string;
  style: EdgeStyle;
  zIndex: number;
}

// Diagram document

export interface FlowchartDiagram {
  id: string;
  name: string;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  gridSize: number;
  gridSnap: boolean;
  gridVisible: boolean;
  /** Paper color. White also means "follow the theme" while editing. */
  backgroundColor: string;
}

// Viewport

export interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

// Persistence

export interface SavedDiagram {
  id: string;
  diagram: FlowchartDiagram;
  createdAt: string;
  updatedAt: string;
}

export interface ExportEnvelope {
  tool: "freetoolshed-flowchart-maker";
  version: 1;
  exportedAt: string;
  diagrams: SavedDiagram[];
}

import { DEFAULT_EDGE_STYLE, DEFAULT_NODE_STYLE as nodeStyle, emptyDiagram, newId, shapePreset } from "./constants";
import type { AnchorPosition, FlowchartDiagram, NodeShapeType } from "./types";

/** Shape, column and row of its center in steps of 220 by 140, and text. */
type NodeSpec = [shape: NodeShapeType, column: number, row: number, text: string];
/** From and to by position in the list, with sides as t, r, b, l. */
type EdgeSpec = [from: number, sides: string, to: number, label?: string];

interface TemplateSpec {
  name: string;
  about: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
}

const COLUMN = 220;
const ROW = 140;
const SIDES: Record<string, AnchorPosition> = { t: "top", r: "right", b: "bottom", l: "left" };

const SPECS: TemplateSpec[] = [
  {
    name: "Simple process",
    about: "Steps with one decision",
    nodes: [
      ["terminal", 0, 0, "Start"],
      ["process", 0, 1, "Do the first step"],
      ["decision", 0, 2, "Did it work?"],
      ["process", 1, 2, "Fix the problem"],
      ["process", 0, 3, "Do the next step"],
      ["terminal", 0, 4, "End"],
    ],
    edges: [
      [0, "bt", 1],
      [1, "bt", 2],
      [2, "bt", 4, "Yes"],
      [2, "rl", 3, "No"],
      [3, "tr", 1],
      [4, "bt", 5],
    ],
  },
  {
    name: "Decision tree",
    about: "Questions that lead to outcomes",
    nodes: [
      ["decision", 1.5, 0, "Is it urgent?"],
      ["decision", 0.5, 1, "Can you fix it now?"],
      ["decision", 2.5, 1, "Is it important?"],
      ["process", 0, 2, "Do it now"],
      ["process", 1, 2, "Ask for help"],
      ["process", 2, 2, "Plan it this week"],
      ["process", 3, 2, "Leave it"],
    ],
    edges: [
      [0, "lt", 1, "Yes"],
      [0, "rt", 2, "No"],
      [1, "lt", 3, "Yes"],
      [1, "rt", 4, "No"],
      [2, "lt", 5, "Yes"],
      [2, "rt", 6, "No"],
    ],
  },
  {
    name: "Approval",
    about: "A request that is checked and approved",
    nodes: [
      ["terminal", 0, 0, "Request received"],
      ["document", 0, 1, "Fill in the form"],
      ["decision", 0, 2, "Is it complete?"],
      ["process", 1, 1, "Ask for the missing details"],
      ["decision", 0, 3, "Does the manager approve?"],
      ["document", 1, 3, "Send the reasons"],
      ["process", 0, 4, "Carry out the request"],
      ["terminal", 0, 5, "Done"],
      ["terminal", 1, 5, "Closed"],
    ],
    edges: [
      [0, "bt", 1],
      [1, "bt", 2],
      [2, "rb", 3, "No"],
      [3, "lr", 1],
      [2, "bt", 4, "Yes"],
      [4, "rl", 5, "No"],
      [4, "bt", 6, "Yes"],
      [6, "bt", 7],
      [5, "bt", 8],
    ],
  },
  {
    name: "Customer support",
    about: "From first message to solved",
    nodes: [
      ["terminal", 0, 0, "Customer writes"],
      ["io", 1, 0, "Log the request"],
      ["decision", 2, 0, "Known problem?"],
      ["document", 3, 0, "Send the help article"],
      ["process", 2, 1, "Investigate"],
      ["database", 1, 1, "Help articles"],
      ["process", 3, 1, "Reply with a solution"],
      ["decision", 3, 2, "Solved?"],
      ["terminal", 2, 2, "Close"],
    ],
    edges: [
      [0, "rl", 1],
      [1, "rl", 2],
      [2, "rl", 3, "Yes"],
      [2, "bt", 4, "No"],
      [4, "rl", 6],
      [4, "lr", 5, "Add"],
      [3, "bt", 6],
      [6, "bt", 7],
      [7, "lr", 8, "Yes"],
      [7, "rr", 6, "No"],
    ],
  },
  {
    name: "Software release",
    about: "Plan, build, test and release",
    nodes: [
      ["preparation", 0, 0, "Plan"],
      ["document", 0, 1, "Write the requirements"],
      ["process", 0, 2, "Build"],
      ["decision", 0, 3, "Do the tests pass?"],
      ["process", 1, 2.5, "Fix the bugs"],
      ["predefined-process", 0, 4, "Release"],
      ["database", 1, 4, "Live system"],
      ["decision", 0, 5, "More to add?"],
      ["terminal", 0, 6, "Done"],
    ],
    edges: [
      [0, "bt", 1],
      [1, "bt", 2],
      [2, "bt", 3],
      [3, "rb", 4, "No"],
      [4, "tr", 2],
      [3, "bt", 5, "Yes"],
      [5, "rl", 6],
      [5, "bt", 7],
      [7, "ll", 0, "Yes"],
      [7, "bt", 8, "No"],
    ],
  },
];

export interface FlowchartTemplate {
  name: string;
  about: string;
  /** A fresh copy each time, so ids are never shared. */
  create: () => FlowchartDiagram;
}

function build({ name, nodes: nodeSpecs, edges: edgeSpecs }: TemplateSpec): FlowchartDiagram {
  const diagram = emptyDiagram();
  const nodes = nodeSpecs.map(([shape, column, row, text], i) => {
    const { width, height, fill } = shapePreset(shape);
    return {
      id: newId(),
      shape,
      x: 100 + column * COLUMN - width / 2,
      y: 80 + row * ROW - height / 2,
      width,
      height,
      text,
      style: { ...nodeStyle, fill },
      rotation: 0,
      locked: false,
      zIndex: i,
    };
  });
  return {
    ...diagram,
    name,
    nodes,
    edges: edgeSpecs.map(([from, [out, into], to, label = ""], i) => ({
      id: newId(),
      sourceNodeId: nodes[from].id,
      sourceAnchor: SIDES[out],
      targetNodeId: nodes[to].id,
      targetAnchor: SIDES[into],
      routeType: "orthogonal",
      controlPoints: [],
      label,
      style: DEFAULT_EDGE_STYLE,
      zIndex: i,
    })),
  };
}

export const TEMPLATES: FlowchartTemplate[] = SPECS.map((spec) => ({
  name: spec.name,
  about: spec.about,
  create: () => build(spec),
}));

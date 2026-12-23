import { memo } from "react";
import { FONT_FAMILY, WHITE } from "@/lib/flowchart/constants";
import { ANCHOR_FOR, parseColor } from "@/lib/flowchart/export";
import { diagramBounds, drawDiagram, drawEdge, drawNode, type Drawing } from "@/lib/flowchart/scene";
import type { Route } from "@/lib/flowchart/routing";
import type { FlowchartDiagram, FlowchartEdge, FlowchartNode } from "@/lib/flowchart/types";

function isDark(color: string): boolean {
  if (!color.startsWith("#")) return color === "black";
  const [r, g, b] = parseColor(color).map((value) => (value / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.1;
}

/** Near-black lines and text would vanish on the dark canvas, so they are shown light there. */
const lineOnDark = (color: string) => (isDark(color) ? "var(--color-muted-foreground)" : color);
const textOnDark = (color: string) => (isDark(color) ? "var(--color-foreground)" : color);

function nodeOnDark(node: FlowchartNode): FlowchartNode {
  const { fill, stroke, textColor } = node.style;
  const open = node.shape === "comment" || fill === "transparent" || fill === "none";
  // Colored shapes keep their own colors and stay readable.
  if (!open && fill !== WHITE && !isDark(fill)) return node;
  return {
    ...node,
    style: {
      ...node.style,
      fill: fill === WHITE ? "var(--color-secondary)" : fill,
      stroke: lineOnDark(stroke),
      textColor: textOnDark(textColor),
    },
  };
}

export function DrawingView({ drawing, hideText = false }: { drawing: Drawing; hideText?: boolean }) {
  const { rotation, center, parts } = drawing;
  return (
    <g transform={rotation ? `rotate(${rotation} ${center.x} ${center.y})` : undefined}>
      {parts.map((part, i) =>
        part.kind === "path" ? (
          <path
            key={i}
            d={part.d}
            transform={part.x || part.y ? `translate(${part.x} ${part.y})` : undefined}
            fill={part.fill ?? "none"}
            stroke={part.stroke ?? "none"}
            strokeWidth={part.width}
            strokeLinejoin="round"
            strokeDasharray={part.dash.length > 0 ? part.dash.join(" ") : undefined}
            opacity={part.opacity}
          />
        ) : hideText ? null : (
          <text
            key={i}
            fontFamily={FONT_FAMILY}
            fontSize={part.size}
            fontWeight={part.bold ? "bold" : undefined}
            fill={part.color}
            textAnchor={ANCHOR_FOR[part.align]}
            opacity={part.opacity}
          >
            {part.lines.map((line, n) => (
              <tspan key={n} x={part.x} y={part.y + n * part.lineHeight}>
                {line}
              </tspan>
            ))}
          </text>
        ),
      )}
    </g>
  );
}

export const NodeView = memo(function NodeView({ node, dark, hideText }: { node: FlowchartNode; dark: boolean; hideText: boolean }) {
  return <DrawingView drawing={drawNode(dark ? nodeOnDark(node) : node)} hideText={hideText} />;
});

export function EdgeView({ edge, route, paper, dark, hideText }: { edge: FlowchartEdge; route: Route; paper: string; dark: boolean; hideText: boolean }) {
  const shown = dark ? { ...edge, style: { ...edge.style, stroke: lineOnDark(edge.style.stroke) } } : edge;
  const drawing = drawEdge(shown, route, paper);
  const parts = dark
    ? drawing.parts.map((part) => (part.kind === "text" ? { ...part, color: textOnDark(part.color) } : part))
    : drawing.parts;
  return <DrawingView drawing={{ ...drawing, parts }} hideText={hideText} />;
}

/** Small picture of a whole diagram, on its own paper color. */
export function DiagramThumbnail({ diagram, className }: { diagram: FlowchartDiagram; className?: string }) {
  const box = diagramBounds(diagram) ?? { x: 0, y: 0, width: 200, height: 120 };
  const pad = 12;
  return (
    <svg
      viewBox={`${box.x - pad} ${box.y - pad} ${box.width + pad * 2} ${box.height + pad * 2}`}
      className={className}
      style={{ background: diagram.backgroundColor }}
      aria-hidden="true"
    >
      {drawDiagram(diagram, diagram.backgroundColor).map((drawing, i) => (
        <DrawingView key={i} drawing={drawing} />
      ))}
    </svg>
  );
}

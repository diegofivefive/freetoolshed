import { getShapeOverlays, getShapePath } from "@/lib/flowchart/shapes";
import type { NodeShapeType } from "@/lib/flowchart/types";
import { shapePreset } from "@/lib/flowchart/constants";

/** The outline of a shape, drawn small. */
export function ShapeIcon({ shape, className }: { shape: NodeShapeType; className?: string }) {
  const preset = shapePreset(shape);
  const scale = 26 / Math.max(preset.width, preset.height * 1.4);
  const width = preset.width * scale;
  const height = preset.height * scale;
  return (
    <svg viewBox={`${width / 2 - 15} ${height / 2 - 11} 30 22`} className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" aria-hidden="true">
      <path d={getShapePath(shape, width, height)} />
      {getShapeOverlays(shape, width, height).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

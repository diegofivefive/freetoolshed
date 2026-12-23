"use client";

import { useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ArrowLeftRight,
  Bold,
  BringToFront,
  Copy,
  SendToBack,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/shared/workspace";
import { ARROW_HEADS, DASHES, FILL_COLORS, GRID_SIZES, LINE_COLORS, ROUTES, SHAPES } from "@/lib/flowchart/constants";
import { alignNodes, reorder, updateEdges, updateNodes, type Alignment } from "@/lib/flowchart/editor";
import { parseColor } from "@/lib/flowchart/export";
import type { EdgeStyle, FlowchartDiagram, FlowchartEdge, FlowchartNode, NodeStyle, RouteType } from "@/lib/flowchart/types";
import { cn } from "@/lib/utils";

type Change = (diagram: FlowchartDiagram, key?: string) => void;

interface PropertiesPanelProps {
  diagram: FlowchartDiagram;
  selection: string[];
  routeType: RouteType;
  onRouteType: (type: RouteType) => void;
  onChange: Change;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function PropertiesPanel(props: PropertiesPanelProps) {
  const { diagram, selection } = props;
  const nodes = diagram.nodes.filter((node) => selection.includes(node.id));
  const edges = diagram.edges.filter((edge) => selection.includes(edge.id));
  const title =
    nodes.length > 0
      ? nodes.length === 1
        ? "Shape"
        : `${nodes.length} shapes`
      : edges.length > 0
        ? edges.length === 1
          ? "Line"
          : `${edges.length} lines`
        : "Canvas";

  return (
    <section aria-label="Properties" className="space-y-5 p-4">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2 className="font-sans text-sm font-semibold">{title}</h2>
        {selection.length > 0 && (
          <span className="flex gap-1">
            {nodes.length > 0 && (
              <Button variant="ghost" size="icon-sm" aria-label="Duplicate" title="Duplicate" onClick={props.onDuplicate}>
                <Copy />
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="Delete" title="Delete" onClick={props.onDelete}>
              <Trash2 />
            </Button>
          </span>
        )}
      </div>
      {nodes.length > 0 ? (
        <NodeProperties nodes={nodes} diagram={diagram} onChange={props.onChange} />
      ) : edges.length > 0 ? (
        <EdgeProperties edges={edges} diagram={diagram} onChange={props.onChange} />
      ) : (
        <CanvasProperties {...props} />
      )}
    </section>
  );
}

function NodeProperties({ nodes, diagram, onChange }: { nodes: FlowchartNode[]; diagram: FlowchartDiagram; onChange: Change }) {
  const ids = nodes.map((node) => node.id);
  const [first] = nodes;
  const style = (patch: Partial<NodeStyle>) => onChange(updateNodes(diagram, ids, { style: patch }), `style ${Object.keys(patch)[0]}`);
  const place = (patch: Partial<FlowchartNode>) => onChange(updateNodes(diagram, ids, patch));
  const align = (how: Alignment) => onChange(alignNodes(diagram, ids, how));

  return (
    <>
      {nodes.length > 1 && (
        <Field label="Line up">
          <div className="flex flex-wrap gap-1">
            <Tool label="Align left" icon={<AlignStartVertical />} onClick={() => align("left")} />
            <Tool label="Align centers" icon={<AlignCenterVertical />} onClick={() => align("center")} />
            <Tool label="Align right" icon={<AlignEndVertical />} onClick={() => align("right")} />
            <Tool label="Align top" icon={<AlignStartHorizontal />} onClick={() => align("top")} />
            <Tool label="Align middles" icon={<AlignCenterHorizontal />} onClick={() => align("middle")} />
            <Tool label="Align bottom" icon={<AlignEndHorizontal />} onClick={() => align("bottom")} />
            {nodes.length > 2 && (
              <>
                <Tool label="Equal space across" icon={<AlignHorizontalDistributeCenter />} onClick={() => align("spreadX")} />
                <Tool label="Equal space down" icon={<AlignVerticalDistributeCenter />} onClick={() => align("spreadY")} />
              </>
            )}
          </div>
        </Field>
      )}
      <Choice
        label="Kind"
        value={nodes.every((node) => node.shape === first.shape) ? first.shape : null}
        items={SHAPES.map(({ type, label }) => ({ value: type, label }))}
        onChange={(shape) => place({ shape })}
      />
      <Colors label="Fill" value={first.style.fill} colors={FILL_COLORS} clear onChange={(fill) => style({ fill })} />
      <Colors label="Outline" value={first.style.stroke} colors={LINE_COLORS} onChange={(stroke) => style({ stroke })} />
      <Field label="Outline width" value={first.style.strokeWidth}>
        <Slider aria-label="Outline width" min={0} max={8} step={0.5} value={first.style.strokeWidth} onValueChange={(strokeWidth) => style({ strokeWidth })} />
      </Field>
      <Field label="Text">
        <div className="flex flex-wrap items-center gap-1">
          <NumberInput label="Text size" value={first.style.fontSize} min={6} max={96} onChange={(fontSize) => style({ fontSize })} className="w-16" />
          <Tool
            label="Bold"
            icon={<Bold />}
            pressed={first.style.fontWeight === "bold"}
            onClick={() => style({ fontWeight: first.style.fontWeight === "bold" ? "normal" : "bold" })}
          />
          {(["left", "center", "right"] as const).map((textAlign) => (
            <Tool
              key={textAlign}
              label={`Text ${textAlign}`}
              icon={textAlign === "left" ? <AlignLeft /> : textAlign === "center" ? <AlignCenter /> : <AlignRight />}
              pressed={first.style.textAlign === textAlign}
              onClick={() => style({ textAlign })}
            />
          ))}
        </div>
      </Field>
      <Colors label="Text color" value={first.style.textColor} colors={LINE_COLORS} onChange={(textColor) => style({ textColor })} />
      <Field label="Opacity" value={`${Math.round(first.style.opacity * 100)}%`}>
        <Slider aria-label="Opacity" min={10} max={100} step={5} value={Math.round(first.style.opacity * 100)} onValueChange={(value) => style({ opacity: value / 100 })} />
      </Field>
      {nodes.length === 1 && (
        <Field label="Position and size">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["X", "x"],
                ["Y", "y"],
                ["Width", "width"],
                ["Height", "height"],
                ["Rotation", "rotation"],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                {label}
                <NumberInput
                  label={label}
                  value={Math.round(first[key])}
                  min={key === "width" || key === "height" ? 20 : -100000}
                  max={100000}
                  onChange={(value) => place({ [key]: key === "rotation" ? ((value % 360) + 360) % 360 : value })}
                  className="w-18"
                />
              </label>
            ))}
          </div>
        </Field>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange(reorder(diagram, ids, "front"))}>
          <BringToFront /> To front
        </Button>
        <Button variant="outline" size="sm" onClick={() => onChange(reorder(diagram, ids, "back"))}>
          <SendToBack /> To back
        </Button>
      </div>
      <label className="flex items-center justify-between gap-3 text-sm font-medium">
        <span>
          Lock
          <span className="block text-xs font-normal text-muted-foreground">Can&apos;t be moved or deleted</span>
        </span>
        <Switch checked={nodes.every((node) => node.locked)} onCheckedChange={(locked) => place({ locked })} />
      </label>
    </>
  );
}

function EdgeProperties({ edges, diagram, onChange }: { edges: FlowchartEdge[]; diagram: FlowchartDiagram; onChange: Change }) {
  const ids = edges.map((edge) => edge.id);
  const [first] = edges;
  const style = (patch: Partial<EdgeStyle>) => onChange(updateEdges(diagram, ids, { style: patch }), `line ${Object.keys(patch)[0]}`);

  const reverse = () =>
    onChange({
      ...diagram,
      edges: diagram.edges.map((edge) =>
        ids.includes(edge.id)
          ? {
              ...edge,
              sourceNodeId: edge.targetNodeId,
              sourceAnchor: edge.targetAnchor,
              targetNodeId: edge.sourceNodeId,
              targetAnchor: edge.sourceAnchor,
              controlPoints: [...edge.controlPoints].reverse(),
            }
          : edge,
      ),
    });

  return (
    <>
      {edges.length === 1 && (
        <Field label="Label" htmlFor="flowchart-label">
          <Input
            id="flowchart-label"
            value={first.label}
            placeholder="Yes, No, …"
            onChange={(event) => onChange(updateEdges(diagram, ids, { label: event.target.value }), "label")}
          />
        </Field>
      )}
      <Field label="Path">
        <Segmented
          label="Path"
          value={first.routeType}
          onValueChange={(routeType) => onChange(updateEdges(diagram, ids, { routeType, controlPoints: [] }))}
          options={ROUTES}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={reverse}>
          <ArrowLeftRight /> Reverse
        </Button>
        {edges.some((edge) => edge.controlPoints.length > 0) && (
          <Button variant="outline" size="sm" onClick={() => onChange(updateEdges(diagram, ids, { controlPoints: [] }))}>
            Undo bend
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Choice label="Start" value={first.style.arrowTail} items={ARROW_HEADS} onChange={(arrowTail) => style({ arrowTail })} />
        <Choice label="End" value={first.style.arrowHead} items={ARROW_HEADS} onChange={(arrowHead) => style({ arrowHead })} />
      </div>
      <Choice
        label="Style"
        value={first.style.dashArray || "none"}
        items={DASHES}
        onChange={(value) => style({ dashArray: value === "none" ? "" : value })}
      />
      <Colors label="Color" value={first.style.stroke} colors={LINE_COLORS} onChange={(stroke) => style({ stroke })} />
      <Field label="Width" value={first.style.strokeWidth}>
        <Slider aria-label="Line width" min={0.5} max={8} step={0.5} value={first.style.strokeWidth} onValueChange={(strokeWidth) => style({ strokeWidth })} />
      </Field>
    </>
  );
}

function CanvasProperties({ diagram, routeType, onRouteType, onChange }: PropertiesPanelProps) {
  const set = (patch: Partial<FlowchartDiagram>) => onChange({ ...diagram, ...patch }, "canvas");
  return (
    <>
      <p className="text-sm text-muted-foreground">Select a shape or line to change it.</p>
      <Field label="New lines">
        <Segmented label="Path of new lines" value={routeType} onValueChange={onRouteType} options={ROUTES} />
      </Field>
      <label className="flex items-center justify-between gap-3 text-sm font-medium">
        Snap to grid
        <Switch checked={diagram.gridSnap} onCheckedChange={(gridSnap) => set({ gridSnap })} />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm font-medium">
        Show grid
        <Switch checked={diagram.gridVisible} onCheckedChange={(gridVisible) => set({ gridVisible })} />
      </label>
      <Choice
        label="Grid size"
        value={String(diagram.gridSize)}
        items={[...new Set([...GRID_SIZES, diagram.gridSize])].map((size) => ({ value: String(size), label: `${size} pixels` }))}
        onChange={(value) => set({ gridSize: Number(value) })}
      />
      <Colors
        label="Background"
        value={diagram.backgroundColor}
        colors={FILL_COLORS}
        onChange={(backgroundColor) => set({ backgroundColor })}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        With a white background the canvas follows light or dark mode while you edit. Exports are white.
      </p>
    </>
  );
}

function Tool({ label, icon, pressed, onClick }: { label: string; icon: ReactNode; pressed?: boolean; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(pressed && "bg-brand/12 text-brand")}
    >
      {icon}
    </Button>
  );
}

function Choice<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  /** Null when the selected items differ. */
  value: T | null;
  items: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={(next) => next && onChange(next)} items={items}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue placeholder="Mixed" />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function Colors({
  label,
  value,
  colors,
  clear = false,
  onChange,
}: {
  label: string;
  value: string;
  colors: [string, string][];
  /** Offer "no color". */
  clear?: boolean;
  onChange: (color: string) => void;
}) {
  const hex = `#${parseColor(value).map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  const swatch = "size-6 rounded-full border border-foreground/25 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  const chosen = "ring-2 ring-brand ring-offset-2 ring-offset-card";
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
        {clear && (
          <button
            type="button"
            aria-label={`${label}: none`}
            title="None"
            aria-pressed={value === "transparent"}
            onClick={() => onChange("transparent")}
            className={cn(swatch, "bg-[linear-gradient(135deg,transparent_46%,var(--color-pink-500)_46%_54%,transparent_54%)]", value === "transparent" && chosen)}
          />
        )}
        {colors.map(([color, name]) => (
          <button
            key={color}
            type="button"
            aria-label={`${label}: ${name}`}
            title={name}
            aria-pressed={value === color}
            onClick={() => onChange(color)}
            className={cn(swatch, value === color && chosen)}
            style={{ background: color }}
          />
        ))}
        <input
          type="color"
          aria-label={`${label}: other color`}
          title="Other color"
          value={hex}
          onChange={(event) => onChange(event.target.value)}
          className="h-6 w-9 cursor-pointer rounded border border-input bg-transparent p-0.5"
        />
      </div>
    </Field>
  );
}

function NumberInput({
  label,
  value,
  min,
  max,
  onChange,
  className,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const number = draft === null || draft.trim() === "" ? NaN : Number(draft);
    if (Number.isFinite(number) && number !== value) onChange(Math.min(max, Math.max(min, number)));
    setDraft(null);
  };
  return (
    <Input
      type="number"
      aria-label={label}
      value={draft ?? value}
      min={min}
      max={max}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        if (event.key === "Escape") setDraft(null);
      }}
      className={cn("h-7 px-2 tabular-nums text-foreground", className)}
    />
  );
}

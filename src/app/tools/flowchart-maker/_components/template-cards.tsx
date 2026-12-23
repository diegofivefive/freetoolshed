"use client";

import { useState } from "react";
import { TEMPLATES } from "@/lib/flowchart/templates";
import type { FlowchartDiagram } from "@/lib/flowchart/types";
import { cn } from "@/lib/utils";
import { DiagramThumbnail } from "./drawing-view";

export function TemplateCards({ onPick, className }: { onPick: (diagram: FlowchartDiagram) => void; className?: string }) {
  const [previews] = useState(() => TEMPLATES.map((template) => template.create()));
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", className)}>
      {TEMPLATES.map((template, i) => (
        <button
          key={template.name}
          type="button"
          onClick={() => onPick(template.create())}
          className="overflow-hidden rounded-lg border border-border bg-card text-left outline-none hover:border-brand focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <DiagramThumbnail diagram={previews[i]} className="h-28 w-full" />
          <span className="block border-t border-border px-3 py-2">
            <span className="block text-sm font-medium">{template.name}</span>
            <span className="block text-xs text-muted-foreground">{template.about}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

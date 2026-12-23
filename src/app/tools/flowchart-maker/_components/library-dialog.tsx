"use client";

import { useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { downloadText } from "@/lib/download";
import { newId } from "@/lib/flowchart/constants";
import { toJson } from "@/lib/flowchart/storage";
import type { FlowchartDiagram, SavedDiagram } from "@/lib/flowchart/types";
import { DiagramThumbnail } from "./drawing-view";
import { TemplateCards } from "./template-cards";

interface LibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: SavedDiagram[];
  currentId: string;
  onList: (list: SavedDiagram[]) => void;
  /** Opens a diagram; the current one is kept in the list. */
  onPick: (diagram: FlowchartDiagram) => void;
}

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

export function LibraryDialog({ open, onOpenChange, list, currentId, onList, onPick }: LibraryDialogProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const pick = (diagram: FlowchartDiagram) => {
    onPick(diagram);
    onOpenChange(false);
  };

  const duplicate = (entry: SavedDiagram) => {
    const now = new Date().toISOString();
    const diagram = { ...entry.diagram, id: newId(), name: `${entry.diagram.name} (copy)` };
    onList([{ id: newId(), diagram, createdAt: now, updatedAt: now }, ...list]);
    setCopied(diagram.name);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Flowcharts</DialogTitle>
          <DialogDescription>
            Everything you make is kept in this browser. Clearing its site data deletes it, so export the ones that matter.
          </DialogDescription>
        </div>
        <section className="space-y-3">
          <h3 className="font-sans text-sm font-semibold">Start from a template</h3>
          <TemplateCards onPick={pick} />
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-sans text-sm font-semibold">My flowcharts</h3>
            {list.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadText(toJson(list.map((entry) => entry.diagram)), "my-flowcharts.json", "application/json")}
              >
                Back up all
              </Button>
            )}
          </div>
          <p role="status" className="sr-only">
            {copied && `Made ${copied}`}
          </p>
          {list.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing here yet. The flowchart you are working on is added when you start another.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {list.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 p-2">
                  <button
                    type="button"
                    onClick={() => (entry.diagram.id === currentId ? onOpenChange(false) : pick(entry.diagram))}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <DiagramThumbnail diagram={entry.diagram} className="h-12 w-20 shrink-0 rounded border border-border" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{entry.diagram.name || "Untitled flowchart"}</span>
                      <span className="block text-xs text-muted-foreground">
                        {entry.diagram.id === currentId ? "Open now" : formatDate(entry.updatedAt)}
                      </span>
                    </span>
                  </button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Duplicate ${entry.diagram.name}`} title="Duplicate" onClick={() => duplicate(entry)}>
                    <Copy />
                  </Button>
                  <ConfirmButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${entry.diagram.name}`}
                    title={`Delete ${entry.diagram.name || "this flowchart"}?`}
                    description="This can't be undone."
                    confirmLabel="Delete flowchart"
                    onConfirm={() => onList(list.filter((item) => item.id !== entry.id))}
                  >
                    <Trash2 />
                  </ConfirmButton>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useRef, useState, type ReactNode } from "react";
import { Copy, Download, FolderOpen, History, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Notice } from "@/components/shared/workspace";

export interface HistoryEntry {
  id: string;
  title: string;
  detail: string;
  updatedAt: string;
}

type Message = { tone: "success" | "error"; text: string };

interface HistorySheetProps {
  /** "invoice", "pay stub", "resume" */
  noun: string;
  entries: HistoryEntry[];
  onOpenChange: (open: boolean) => void;
  /** Save the open document. Returns what to tell the visitor. */
  onSave: () => Message;
  onLoad: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
  onImport: (json: string) => Message;
  /** Opening another document would lose changes. */
  confirmLoad: boolean;
  /** What duplicating does, when it is more than a copy. */
  duplicateLabel?: string;
  extraActions?: ReactNode;
}

const when = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { dateStyle: "medium" });
};

/** Saved documents, plus backup to a file and back. */
export function HistorySheet({
  noun,
  entries,
  onOpenChange,
  onSave,
  onLoad,
  onDuplicate,
  onDelete,
  onExport,
  onImport,
  confirmLoad,
  duplicateLabel = "Duplicate",
  extraActions,
}: HistorySheetProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const change = (next: boolean) => {
    setOpen(next);
    setMessage(null);
    onOpenChange(next);
  };
  const words = query.toLowerCase().trim();
  const shown = entries.filter((entry) => `${entry.title} ${entry.detail}`.toLowerCase().includes(words));

  return (
    <Sheet open={open} onOpenChange={change}>
      <SheetTrigger render={<Button type="button" variant="outline" />}>
        <History />
        History
      </SheetTrigger>
      <SheetContent className="data-[side=right]:w-[min(28rem,92vw)] data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Saved {noun}s</SheetTitle>
          <SheetDescription>
            Kept in this browser only. Clearing site data removes them, so export a backup of anything you need.
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setMessage(onSave())}>
              Save current {noun}
            </Button>
            <Button type="button" variant="outline" onClick={onExport}>
              <Download />
              Export backup
            </Button>
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload />
              Import
            </Button>
            {extraActions}
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              aria-label="Import a backup file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                file.text().then(
                  (text) => setMessage(onImport(text)),
                  () => setMessage({ tone: "error", text: "That file could not be read. Try choosing it again." }),
                );
              }}
            />
          </div>
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          {entries.length > 6 && (
            <Input type="search" aria-label={`Search saved ${noun}s`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
          )}
          <ul className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1 py-1">
            {shown.map((entry) => (
              <li key={entry.id} className="rounded-lg border border-border bg-card p-3">
                <p className="truncate font-medium">{entry.title}</p>
                <p className="truncate text-muted-foreground">{entry.detail}</p>
                <div className="mt-2 flex items-center gap-1">
                  <span className="mr-auto text-xs text-muted-foreground">{when(entry.updatedAt)}</span>
                  <ConfirmButton
                    variant="outline"
                    size="sm"
                    when={confirmLoad}
                    title={`Open ${entry.title}?`}
                    description={`The ${noun} you are working on has changes that are not in history. Opening another one replaces it.`}
                    confirmLabel="Open anyway"
                    onConfirm={() => {
                      onLoad(entry.id);
                      change(false);
                    }}
                  >
                    <FolderOpen />
                    Open
                  </ConfirmButton>
                  <ConfirmButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${duplicateLabel} ${entry.title}`}
                    when={confirmLoad}
                    title={`${duplicateLabel} ${entry.title}?`}
                    description={`The ${noun} you are working on has changes that are not in history. The new one replaces it.`}
                    confirmLabel="Continue anyway"
                    onConfirm={() => {
                      onDuplicate(entry.id);
                      change(false);
                    }}
                  >
                    <Copy />
                  </ConfirmButton>
                  <ConfirmButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${entry.title}`}
                    title={`Delete ${entry.title}?`}
                    description="It is removed from this browser and cannot be brought back."
                    confirmLabel="Delete"
                    onConfirm={() => onDelete(entry.id)}
                  >
                    <Trash2 />
                  </ConfirmButton>
                </div>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
                {entries.length === 0 ? `No saved ${noun}s yet.` : "Nothing matches that search."}
              </li>
            )}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  );
}

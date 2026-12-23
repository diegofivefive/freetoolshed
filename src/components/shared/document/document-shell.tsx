"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import type { jsPDF } from "jspdf";
import { Check, Download, FilePlus2, LoaderCircle, Printer, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { findTextIssues } from "@/lib/document/pdf-text";
import { downloadBlob } from "@/lib/download";
import { cn } from "@/lib/utils";
import { ProblemFields } from "./fields";
import { PdfPreview } from "./pdf-preview";
import { printPdf } from "./print-pdf";
import type { SaveState } from "./use-autosave";

export interface Problem {
  /** id of the control to focus. */
  fieldId: string;
  message: string;
}

interface DocumentShellProps<T> {
  /** "invoice", "pay stub", "resume" */
  noun: string;
  data: T;
  /** Must not change between renders. */
  render: (data: T) => Promise<jsPDF>;
  fileName: string;
  problems: Problem[];
  saveState: SaveState;
  /** False when starting over would lose nothing. */
  hasWork: boolean;
  onNew: () => void;
  newDescription: string;
  history: ReactNode;
  /** More actions, shown before Print. */
  actions?: ReactNode;
  /** After a download or print. */
  onExported?: () => void;
  /** Before a field is focused, e.g. to show the tab it is on. */
  onFocusField?: () => void;
  /** Shown above the preview. */
  previewHeader?: ReactNode;
  children: ReactNode;
}

const list = (chars: string[]) => chars.slice(0, 8).join(" ") + (chars.length > 8 ? " …" : "");

/** Form and live PDF side by side, with one row of actions. */
export function DocumentShell<T>({
  noun,
  data,
  render,
  fileName,
  problems,
  saveState,
  hasWork,
  onNew,
  newDescription,
  history,
  actions,
  onExported,
  onFocusField,
  previewHeader,
  children,
}: DocumentShellProps<T>) {
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);
  const issues = useMemo(() => findTextIssues(data), [data]);
  const problemIds = useMemo(() => new Set(checked ? problems.map((p) => p.fieldId) : []), [checked, problems]);

  const focusField = (id: string) => {
    setView("edit");
    onFocusField?.();
    // Two frames: the form may be hidden behind the preview on small screens.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const field = document.getElementById(id);
        field?.closest("details")?.setAttribute("open", "");
        field?.scrollIntoView({ block: "center" });
        field?.focus({ preventScroll: true });
      }),
    );
  };

  const switchView = (next: "edit" | "preview") => {
    setView(next);
    // The two views differ in length, so start at the top of the new one.
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) requestAnimationFrame(() => top.scrollIntoView());
  };

  const run = async (deliver: (blob: Blob) => void) => {
    if (problems.length > 0) {
      setChecked(true);
      focusField(problems[0].fieldId);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const doc = await render(data);
      deliver(doc.output("blob"));
      setChecked(false);
      onExported?.();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProblemFields value={problemIds}>
      <Workspace>
        <WorkspaceBar className="bg-muted lg:sticky lg:top-14 lg:z-20">
          <ConfirmButton
            variant="outline"
            title={`Start a new ${noun}?`}
            description={newDescription}
            confirmLabel={`Start new ${noun}`}
            when={hasWork}
            onConfirm={() => {
              setChecked(false);
              setView("edit");
              onNew();
            }}
          >
            <FilePlus2 />
            New
          </ConfirmButton>
          {history}
          <span role="status" className="flex items-center gap-1.5 px-1 text-sm text-muted-foreground max-sm:order-last max-sm:w-full">
            {saveState === "failed" ? (
              <>
                <TriangleAlert className="size-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                Not saved. Browser storage is full or turned off.
              </>
            ) : (
              <>
                {saveState === "saved" && <Check className="size-4" aria-hidden="true" />}
                {saveState === "saved" ? "Saved in this browser" : "Saving"}
              </>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {actions}
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(printPdf)}>
              <Printer />
              Print
            </Button>
            <Button type="button" disabled={busy} onClick={() => run((blob) => downloadBlob(blob, fileName))}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
              Download PDF
            </Button>
          </div>
        </WorkspaceBar>
        <div ref={topRef} className="scroll-mt-14" />
        <div className="sticky top-14 z-20 border-b border-border bg-muted px-3 py-2 lg:hidden">
          <Segmented
            label="View"
            className="flex w-full"
            value={view}
            onValueChange={switchView}
            options={[
              { value: "edit", label: "Edit" },
              { value: "preview", label: "Preview" },
            ]}
          />
        </div>

        {((checked && problems.length > 0) || failed) && (
          <div className="space-y-2 border-b border-border p-4">
            {checked && problems.length > 0 && (
              <Notice tone="error">
                <p className="font-medium">
                  {problems.length === 1 ? "One thing is" : `${problems.length} things are`} missing before the PDF can be made
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {problems.map((problem) => (
                    <li key={problem.fieldId + problem.message}>
                      <button
                        type="button"
                        className="rounded text-left underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        onClick={() => focusField(problem.fieldId)}
                      >
                        {problem.message}
                      </button>
                    </li>
                  ))}
                </ul>
              </Notice>
            )}
            {failed && (
              <Notice tone="error">
                The PDF could not be made. Your {noun} is still here. Remove any picture you added and try again.
              </Notice>
            )}
          </div>
        )}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className={cn("min-w-0", view === "preview" && "max-lg:hidden")}>{children}</div>
          <div className={cn("min-w-0 border-border bg-muted/50 lg:border-l", view === "edit" && "max-lg:hidden")}>
            <div className="space-y-3 p-4 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto">
              <div className="flex min-h-7 flex-wrap items-center justify-between gap-2 text-sm">
                <h2 className="font-medium">Preview</h2>
                <span className="text-muted-foreground tabular-nums" role="status">
                  {pageCount > 0 && `${pageCount} ${pageCount === 1 ? "page" : "pages"}`}
                </span>
              </div>
              {previewHeader}
              {issues.missing.length > 0 && (
                <Notice tone="warning">
                  The PDF fonts cover Western European letters only. These print as a question mark: {list(issues.missing)}
                </Notice>
              )}
              {issues.simplified.length > 0 && (
                <Notice tone="warning">These print without their accent: {list(issues.simplified)}</Notice>
              )}
              <PdfPreview data={data} render={render} onPageCount={setPageCount} />
            </div>
          </div>
        </div>
      </Workspace>
    </ProblemFields>
  );
}

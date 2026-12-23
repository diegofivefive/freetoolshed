"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, GripVertical, LoaderCircle, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Stat, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { downloadBlob, formatBytes, stripExtension } from "@/lib/download";
import { errorMessage } from "@/lib/pdf/errors";
import { displaySize } from "@/lib/pdf/geometry";
import { moveBefore } from "@/lib/pdf/list";
import { outputName, plural } from "@/lib/pdf/names";
import { allPages, parsePageRanges } from "@/lib/pdf/ranges";
import type { PdfView } from "@/lib/pdf/view";
import { cn } from "@/lib/utils";
import { JobStatus, MAX_PDF_MB, PDF_ACCEPT, SignedWarning, type SavedFile } from "../../_pdf/parts";
import { PageThumb } from "../../_pdf/page-thumb";
import { useJob } from "../../_pdf/use-job";
import { useSortable } from "../../_pdf/use-sortable";
import { GUIDE } from "./content";

interface MergeFile {
  id: string;
  file: File;
  view: PdfView | null;
  error: string | null;
  /** What the visitor typed; empty means all pages. */
  range: string;
}

/** Pages of a file in output order, or a message about the range. */
function pagesOf(item: MergeFile): { pages: number[]; error: string | null } {
  if (!item.view) return { pages: [], error: null };
  if (!item.range.trim()) return { pages: allPages(item.view.pageCount), error: null };
  const parsed = parsePageRanges(item.range, item.view.pageCount);
  return parsed.ok ? { pages: parsed.groups.flat(), error: null } : { pages: [], error: parsed.error };
}

export function MergePdf() {
  const [items, setItems] = useState<MergeFile[]>([]);
  const [outName, setOutName] = useState("merged");
  const [bookmarks, setBookmarks] = useState(true);
  const job = useJob<SavedFile>();
  const views = useRef(new Map<string, PdfView | null>());

  useEffect(() => {
    const open = views.current;
    return () => {
      open.forEach((view) => view?.destroy());
      open.clear();
    };
  }, []);

  const change = (next: (items: MergeFile[]) => MergeFile[]) => {
    job.reset();
    setItems(next);
  };

  const add = async (files: File[]) => {
    const added = files.map((file) => ({ id: crypto.randomUUID(), file, view: null, error: null, range: "" }));
    added.forEach(({ id }) => views.current.set(id, null));
    change((current) => [...current, ...added]);
    for (const { id, file } of added) {
      if (!views.current.has(id)) continue;
      let patch: Partial<MergeFile>;
      try {
        const { openPdf } = await import("@/lib/pdf/view");
        const view = await openPdf(file, { edit: true });
        // Removed, or the page was left, while it was opening.
        if (!views.current.has(id)) {
          view.destroy();
          continue;
        }
        views.current.set(id, view);
        patch = { view };
      } catch (error) {
        patch = { error: errorMessage(error, `${file.name} couldn't be opened. Try adding it again.`) };
      }
      setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    }
  };

  const remove = (id: string) => {
    views.current.get(id)?.destroy();
    views.current.delete(id);
    change((current) => current.filter((item) => item.id !== id));
  };

  const clear = () => {
    views.current.forEach((view) => view?.destroy());
    views.current.clear();
    change(() => []);
  };

  const move = (from: number, before: number) => change((current) => moveBefore(current, from, before));
  const sort = useSortable({ layout: "list", label: (i) => items[i]?.file.name ?? "", onDrop: move });

  const plans = items.map(pagesOf);
  const total = plans.reduce((sum, plan) => sum + plan.pages.length, 0);
  const opening = items.some((item) => !item.view && !item.error);
  const usable = items.filter((item) => item.view).length;
  const badRange = plans.some((plan) => plan.error);

  const merge = () =>
    job.run(
      "Reading files",
      async (report) => {
        const [{ assemblePages, addBookmarks }, { openForEditing, saveDocument, pdfBlob }] = await Promise.all([
          import("@/lib/pdf/assemble"),
          import("@/lib/pdf/document"),
        ]);
        const parts = items.flatMap((item, i) => (item.view ? [{ item, pages: plans[i].pages }] : []));
        const sources = [];
        for (const [i, { item }] of parts.entries()) {
          report(undefined, `Reading ${i + 1} of ${plural(parts.length, "file")}`);
          sources.push(await openForEditing(item.file));
        }
        const picks = parts.flatMap(({ pages }, source) => pages.map((page) => ({ source, page })));
        const { doc, pages } = await assemblePages(sources, picks, (done, all) => report(done / all, "Merging pages"));
        if (bookmarks) {
          let first = 0;
          addBookmarks(
            doc,
            parts.map(({ item, pages: own }) => {
              const entry = { title: stripExtension(item.file.name), page: pages[first] };
              first += own.length;
              return entry;
            }),
          );
        }
        report(undefined, "Saving");
        const blob = pdfBlob(await saveDocument(doc));
        const name = outputName(outName, "merged");
        const again = () => downloadBlob(blob, name);
        again();
        return { name, detail: `${plural(picks.length, "page")}, ${formatBytes(blob.size)}`, again };
      },
      "These files couldn't be merged. Remove the last file you added and try again to find the one causing it.",
    );

  if (items.length === 0) {
    return (
      <>
        <Workspace className="p-4 sm:p-5">
          <FileUpload
            accept={PDF_ACCEPT}
            multiple
            maxSizeMB={MAX_PDF_MB}
            onFiles={add}
            title="Drop your PDFs here, or click to choose"
            hint={`Two or more files, up to ${MAX_PDF_MB} MB each. They stay on this device.`}
          />
        </Workspace>
        <ToolGuide sections={GUIDE} />
      </>
    );
  }

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <p className="text-sm font-medium">{plural(items.length, "file")}</p>
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            title="Remove all files?"
            description="The list and page ranges will be cleared. The files on your device aren't changed."
            confirmLabel="Remove all"
            onConfirm={clear}
          >
            Remove all
          </ConfirmButton>
          <Button type="button" onClick={merge} disabled={job.busy || opening || badRange || total === 0}>
            <Download /> {job.busy ? "Merging" : "Merge and download"}
          </Button>
        </WorkspaceBar>
        <WorkspaceSplit
          aside={
            <>
              <Stat label="Pages in the merged file" value={total.toLocaleString("en-US")} emphasis />
              <Field label="File name" htmlFor="merge-name">
                <div className="flex items-center gap-2">
                  <Input
                    id="merge-name"
                    value={outName}
                    onChange={(e) => {
                      setOutName(e.target.value);
                      job.reset();
                    }}
                  />
                  <span className="text-sm text-muted-foreground">.pdf</span>
                </div>
              </Field>
              <div className="flex items-start justify-between gap-3">
                <label htmlFor="merge-bookmarks" className="text-sm">
                  <span className="font-medium">Add a bookmark for each file</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Shows in the sidebar of most PDF readers.
                  </span>
                </label>
                <Switch
                  id="merge-bookmarks"
                  checked={bookmarks}
                  onCheckedChange={(on) => {
                    setBookmarks(on);
                    job.reset();
                  }}
                />
              </div>
              {usable === 1 && !opening && (
                <Notice>Add another file to merge, or download just the pages you picked from this one.</Notice>
              )}
              <SignedWarning show={items.some((item) => item.view?.signed)} />
              <JobStatus {...job} />
            </>
          }
        >
          <ol data-sort-list className="space-y-2">
            {items.map((item, i) => {
              const side = sort.dropSide(i, items.length);
              const plan = plans[i];
              return (
                <li
                  key={item.id}
                  {...sort.itemProps(i)}
                  className={cn(
                    "relative flex items-center gap-2 rounded-xl border border-border bg-background p-2 sm:gap-3 sm:pr-3",
                    sort.drag?.from === i && "opacity-40",
                    side &&
                      "before:absolute before:inset-x-0 before:h-1 before:rounded-full before:bg-brand before:content-['']",
                    side === "before" && "before:-top-1.75",
                    side === "after" && "before:-bottom-1.75",
                  )}
                >
                  <span
                    data-drag-handle
                    className="flex h-12 w-5 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground"
                    aria-hidden="true"
                  >
                    <GripVertical className="size-4" />
                  </span>
                  {item.view ? (
                    <PageThumb
                      view={item.view}
                      page={plan.pages[0] ?? 1}
                      size={displaySize(item.view.boxes[(plan.pages[0] ?? 1) - 1])}
                      className="w-14 shrink-0 sm:w-18"
                    />
                  ) : (
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted sm:size-18">
                      {!item.error && <LoaderCircle className="size-5 animate-spin text-muted-foreground" />}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="truncate text-sm font-medium" title={item.file.name}>
                      {item.file.name}
                    </p>
                    {item.error ? (
                      <p role="alert" className="text-sm text-pink-600 dark:text-pink-400">
                        {item.error}
                      </p>
                    ) : item.view ? (
                      <>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
                          <span className="tabular-nums">
                            {plural(item.view.pageCount, "page")}, {formatBytes(item.file.size)}
                          </span>
                          <label className="flex items-center gap-2">
                            Use pages
                            <Input
                              value={item.range}
                              placeholder="All"
                              aria-label={`Pages to use from ${item.file.name}`}
                              aria-invalid={plan.error !== null}
                              className="w-28"
                              onChange={(e) => {
                                const range = e.target.value;
                                change((current) => current.map((it) => (it.id === item.id ? { ...it, range } : it)));
                              }}
                            />
                          </label>
                        </div>
                        {plan.error && (
                          <p role="alert" className="text-sm text-pink-600 dark:text-pink-400">
                            {plan.error}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Opening</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col sm:flex-row">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${item.file.name} up`}
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${item.file.name} down`}
                      disabled={i === items.length - 1}
                      onClick={() => move(i, i + 2)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${item.file.name}`}
                      onClick={() => remove(item.id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="mt-3">
            <FileUpload
              compact
              multiple
              accept={PDF_ACCEPT}
              maxSizeMB={MAX_PDF_MB}
              onFiles={add}
              title="Add more PDFs"
              hint="Drop them here or click"
            />
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Stat, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob, downloadZip, formatBytes, stripExtension } from "@/lib/download";
import { outputName, padNumber, plural } from "@/lib/pdf/names";
import { allPages, formatGroups, formatPages, groupsOf, parsePageRanges, toggleCut } from "@/lib/pdf/ranges";
import type { PdfView } from "@/lib/pdf/view";
import { cn } from "@/lib/utils";
import { PageGrid } from "../../_pdf/page-grid";
import { JobStatus, OpenFile, PdfDrop, SignedWarning, STICKY_BAR, StickyAside, type SavedFile } from "../../_pdf/parts";
import { useJob } from "../../_pdf/use-job";
import { usePdf } from "../../_pdf/use-pdf";
import { GUIDE } from "./content";

type Mode = "ranges" | "every" | "extract" | "single";

const MODES: { value: Mode; label: string }[] = [
  { value: "ranges", label: "Ranges" },
  { value: "every", label: "Every N pages" },
  { value: "extract", label: "Pick pages" },
  { value: "single", label: "Single pages" },
];

export function SplitPdf() {
  const pdf = usePdf({ edit: true });
  return (
    <>
      <Workspace>
        {pdf.view ? (
          <SplitWorkspace key={pdf.view.id} view={pdf.view} onClose={pdf.close} />
        ) : (
          <PdfDrop opening={pdf.opening} problem={pdf.problem?.message} onFile={pdf.open} />
        )}
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function SplitWorkspace({ view, onClose }: { view: PdfView; onClose: () => void }) {
  const count = view.pageCount;
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState(() => (count > 1 ? formatGroups(groupsOf(count, Math.ceil(count / 2))) : "1"));
  const [every, setEvery] = useState("2");
  const [picks, setPicks] = useState("");
  const [separate, setSeparate] = useState<"one" | "separate">("one");
  const [baseName, setBaseName] = useState(() => stripExtension(view.file.name));
  const job = useJob<SavedFile>();

  /** Any change makes the last result out of date. */
  const edit = (apply: () => void) => {
    job.reset();
    apply();
  };

  const step = Number(every);
  const parsedRanges = parsePageRanges(ranges, count);
  const parsedPicks = parsePageRanges(picks, count);
  let groups: number[][] = [];
  let problem: string | null = null;
  if (mode === "ranges") {
    if (parsedRanges.ok) groups = parsedRanges.groups;
    else problem = parsedRanges.error;
  } else if (mode === "every") {
    if (Number.isInteger(step) && step >= 1) groups = groupsOf(count, step);
    else problem = "Enter a whole number, 1 or more.";
  } else if (mode === "extract") {
    if (parsedPicks.ok) {
      const pages = parsedPicks.groups.flat();
      groups = separate === "one" ? [pages] : pages.map((page) => [page]);
    } else if (picks.trim()) problem = parsedPicks.error;
  } else {
    groups = groupsOf(count, 1);
  }

  const groupOfPage = new Map<number, number>();
  groups.forEach((group, i) => group.forEach((page) => !groupOfPage.has(page) && groupOfPage.set(page, i)));
  const selected = new Set(parsedPicks.ok ? parsedPicks.groups.flat() : []);
  const base = outputName(baseName, "split").replace(/\.pdf$/, "");
  const fileName = (group: number[]) => {
    if (group.length === 1) return `${base}-page-${padNumber(group[0], count)}.pdf`;
    const pages = formatPages(group, "_");
    return `${base}-pages-${pages.length > 40 ? `${pages.slice(0, 40)}-etc` : pages}.pdf`;
  };

  const split = () =>
    job.run(
      "Reading the file",
      async (report) => {
        const [{ assemblePages, copyTitle }, { openForEditing, saveDocument, pdfBlob }] = await Promise.all([
          import("@/lib/pdf/assemble"),
          import("@/lib/pdf/document"),
        ]);
        const source = await openForEditing(view.file);
        const files: { name: string; blob: Blob }[] = [];
        for (const [i, group] of groups.entries()) {
          report(i / groups.length, `Writing file ${i + 1} of ${groups.length}`);
          const { doc } = await assemblePages([source], group.map((page) => ({ source: 0, page })));
          copyTitle(source, doc);
          files.push({ name: fileName(group), blob: pdfBlob(await saveDocument(doc)) });
        }
        const size = files.reduce((sum, file) => sum + file.blob.size, 0);
        if (files.length === 1) {
          const [{ name, blob }] = files;
          const again = () => downloadBlob(blob, name);
          again();
          return { name, detail: `${plural(groups[0].length, "page")}, ${formatBytes(size)}`, again };
        }
        report(undefined, "Packing the ZIP");
        const name = `${base}-split.zip`;
        const again = () => void downloadZip(files, name);
        await downloadZip(files, name);
        return { name, detail: `${plural(files.length, "PDF")}, ${formatBytes(size)} in total`, again };
      },
      "This PDF couldn't be split. Open it in a PDF viewer, print it to a new PDF and try that copy.",
    );

  return (
    <>
      <WorkspaceBar className={STICKY_BAR}>
        <OpenFile view={view} dirty={false} onClose={onClose} />
        <Button type="button" onClick={split} disabled={job.busy || groups.length === 0}>
          <Download />
          {job.busy ? "Splitting" : groups.length > 1 ? `Download ${groups.length} PDFs` : "Download PDF"}
        </Button>
      </WorkspaceBar>
      <WorkspaceSplit
        className="[&>*:first-child]:order-last lg:[&>*:first-child]:order-none [&>*:last-child]:border-t-0"
        aside={
          <StickyAside>
            <Field label="Split by">
              <Segmented
                label="Split by"
                value={mode}
                onValueChange={(next) => edit(() => setMode(next))}
                options={MODES}
                className="grid w-full grid-cols-2"
              />
            </Field>

            {mode === "ranges" && (
              <Field
                label="Page ranges"
                htmlFor="split-ranges"
                hint="Each part between commas becomes a file. Click a page to start a new file there, and again to undo."
              >
                <Input
                  id="split-ranges"
                  value={ranges}
                  aria-invalid={problem !== null}
                  onChange={(e) => edit(() => setRanges(e.target.value))}
                />
              </Field>
            )}
            {mode === "every" && (
              <Field label="Pages in each file" htmlFor="split-every" hint="The last file gets whatever is left over.">
                <Input
                  id="split-every"
                  type="number"
                  min={1}
                  max={count}
                  value={every}
                  aria-invalid={problem !== null}
                  onChange={(e) => edit(() => setEvery(e.target.value))}
                />
              </Field>
            )}
            {mode === "extract" && (
              <>
                <Field
                  label="Pages to take"
                  htmlFor="split-picks"
                  value={selected.size > 0 ? plural(selected.size, "page") : undefined}
                  hint="Click pages to pick them, shift-click for everything in between, or type them here."
                >
                  <Input
                    id="split-picks"
                    value={picks}
                    placeholder="1-3, 7"
                    aria-invalid={problem !== null}
                    onChange={(e) => edit(() => setPicks(e.target.value))}
                  />
                </Field>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => edit(() => setPicks(formatPages(allPages(count))))}>
                    Pick all
                  </Button>
                  <Button type="button" variant="outline" size="sm" disabled={!picks} onClick={() => edit(() => setPicks(""))}>
                    Clear
                  </Button>
                </div>
                <Field label="Save as">
                  <Segmented
                    label="Save as"
                    value={separate}
                    onValueChange={(next) => edit(() => setSeparate(next))}
                    options={[
                      { value: "one", label: "One PDF" },
                      { value: "separate", label: "One per page" },
                    ]}
                    className="flex w-full"
                  />
                </Field>
              </>
            )}
            {mode === "single" && (
              <p className="text-sm text-muted-foreground">Every page becomes its own PDF, numbered in order.</p>
            )}
            {problem && (
              <p role="alert" className="text-sm text-pink-600 dark:text-pink-400">
                {problem}
              </p>
            )}

            <Field label="File name starts with" htmlFor="split-name">
              <Input id="split-name" value={baseName} onChange={(e) => edit(() => setBaseName(e.target.value))} />
            </Field>
            <Stat label={groups.length > 1 ? "Files, in one ZIP" : "Files"} value={groups.length} emphasis />
            <SignedWarning show={view.signed} />
            <JobStatus {...job} />
          </StickyAside>
        }
      >
        <PageGrid
          view={view}
          selected={mode === "extract" ? selected : undefined}
          onSelect={(pages) => edit(() => setPicks(formatPages([...pages].sort((a, b) => a - b))))}
          onPageClick={
            mode === "ranges"
              ? (page) => edit(() => setRanges(formatGroups(toggleCut(groups, page, count))))
              : mode === "extract"
                ? undefined
                : () => undefined
          }
          pageLabel={(page) => {
            const group = groupOfPage.get(page);
            if (mode === "extract") return `Page ${page}`;
            const where = group === undefined ? "not included" : `file ${group + 1}`;
            return mode === "ranges" ? `Page ${page}, ${where}. Start or join a file here` : `Page ${page}, ${where}`;
          }}
          tileClass={(page) => {
            if (mode === "extract") return undefined;
            const group = groupOfPage.get(page);
            return cn(
              mode !== "ranges" && "cursor-default",
              group === undefined ? "opacity-45" : group % 2 === 0 ? "bg-brand/10" : "bg-marigold/20",
            );
          }}
          note={(page) => {
            const group = groupOfPage.get(page);
            if (mode === "extract" || group === undefined) return null;
            return <span className="text-xs text-muted-foreground">File {group + 1}</span>;
          }}
        />
      </WorkspaceSplit>
    </>
  );
}

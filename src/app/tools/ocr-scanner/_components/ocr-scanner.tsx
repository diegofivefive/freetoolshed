"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, RotateCcw, RotateCw, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { stripExtension } from "@/lib/download";
import { DEFAULT_FILTERS, INPUT_ACCEPT, LANGUAGES, MAX_FILE_SIZE_MB, MAX_PDF_PAGES, UNSURE_BELOW } from "@/lib/ocr/constants";
import { loadPrefs, savePrefs } from "@/lib/ocr/storage";
import { countWords, locateWord, pageText } from "@/lib/ocr/text";
import type { ImageFilters, OcrPage, OcrPrefs } from "@/lib/ocr/types";
import { cn } from "@/lib/utils";
import { GUIDE_SECTIONS } from "./content";
import { ExportPanel } from "./export-panel";
import { PageImage } from "./page-image";
import { LanguageSettings, PictureSettings } from "./settings-panel";
import { settingsKey, useOcr } from "./use-ocr";

const ZOOMS = [1, 1.5, 2, 3];

const STATUS_LABEL: Record<OcrPage["status"], string> = {
  idle: "not read",
  waiting: "waiting",
  reading: "reading",
  done: "read",
  error: "failed",
};

export function OcrScanner() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [filters, setFilters] = useState<ImageFilters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  const [markUnsure, setMarkUnsure] = useState(true);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const addRef = useRef<HTMLInputElement>(null);

  const second = prefs.secondLanguage !== "none" && prefs.secondLanguage !== prefs.language ? [prefs.secondLanguage] : [];
  const settings = { languages: [prefs.language, ...second], filters };
  const ocr = useOcr(settings);
  const { pages } = ocr;

  const index = Math.max(0, pages.findIndex((page) => page.id === selectedId));
  const page = pages.at(index);

  const showRef = useRef(ocr.show);
  useEffect(() => {
    showRef.current = ocr.show;
  });
  useEffect(() => {
    if (page && !page.image) showRef.current(page);
  }, [page]);

  const edited = pages.some((item) => item.edited !== null);
  useEffect(() => {
    if (!edited) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edited]);

  const updatePrefs = (patch: Partial<OcrPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
  };

  const problems = ocr.problems.length > 0 && (
    <Notice
      tone="error"
      action={
        <Button variant="outline" size="sm" onClick={ocr.dismissProblems}>
          Dismiss
        </Button>
      }
    >
      {ocr.problems.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </Notice>
  );

  if (!page) {
    return (
      <>
        <Workspace>
          <WorkspaceSplit aside={<LanguageSettings prefs={prefs} onPrefs={updatePrefs} />}>
            <div className="space-y-4">
              {problems}
              {ocr.opening ? (
                <ProgressBar label="Opening" />
              ) : (
                <FileUpload
                  accept={INPUT_ACCEPT}
                  multiple
                  paste
                  maxSizeMB={MAX_FILE_SIZE_MB}
                  title="Drop pictures or scanned PDFs here, or click to choose"
                  hint={`PNG, JPG, WebP, BMP, GIF, AVIF or PDF (first ${MAX_PDF_PAGES} pages)`}
                  onFiles={(list) => void ocr.add(list)}
                />
              )}
            </div>
          </WorkspaceSplit>
        </Workspace>
        <ToolGuide sections={GUIDE_SECTIONS} />
      </>
    );
  }

  const text = pageText(page, prefs.keepLines);
  const active = pages.filter((item) => item.status === "waiting" || item.status === "reading");
  const reading = pages.find((item) => item.status === "reading");
  const unread = pages.filter((item) => item.status === "idle" || item.status === "error");
  const outdated = pages.filter((item) => item.status === "done" && item.readWith !== settingsKey(settings, item));
  const outdatedEdits = outdated.some((item) => item.edited !== null);
  const doneCount = pages.length - active.length - unread.length;
  const unsure = page.result?.words.filter((word) => word.confidence < UNSURE_BELOW).length ?? 0;
  const languageName = settings.languages.map((code) => LANGUAGES[code]).join(" and ");

  const goTo = (to: number) => {
    const target = pages[to];
    if (target) setSelectedId(target.id);
  };

  const selectWord = (wordIndex: number) => {
    const field = textRef.current;
    if (!field || !page.result) return;
    const range = locateWord(text, page.result.words, wordIndex);
    if (!range) return;
    field.focus();
    field.setSelectionRange(...range);
    // Browsers don't scroll to a selection made by a script, so estimate where it is.
    field.scrollTop = Math.max(0, (range[0] / Math.max(1, text.length)) * field.scrollHeight - field.clientHeight / 2);
  };

  const makePdf = async () => {
    const { makeSearchablePdf } = await import("@/lib/ocr/export");
    return makeSearchablePdf(
      pages.map((item) => {
        const source = ocr.files.sources.get(item.fileId);
        return {
          original: source?.isPdf ? { file: source.file, number: item.number } : undefined,
          turns: item.turns,
          picture: async () => (await ocr.files.picture(item)).blob,
          // A layer from before the page was turned wouldn't line up.
          textPdf: item.readWith?.endsWith(`,${item.turns}]`) ? (ocr.files.textLayers.get(item.id) ?? null) : null,
        };
      }),
    );
  };

  const fileIds = [...new Set(pages.map((item) => item.fileId))];

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Button variant="outline" onClick={() => addRef.current?.click()} disabled={ocr.opening}>
            <Plus /> Add files
          </Button>
          <input
            ref={addRef}
            type="file"
            multiple
            accept={INPUT_ACCEPT}
            aria-label="Files to add"
            className="hidden"
            onChange={(event) => {
              const list = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (list.length > 0) void ocr.add(list);
            }}
          />
          <div className="mx-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Previous page" disabled={index === 0} onClick={() => goTo(index - 1)}>
              <ChevronLeft />
            </Button>
            <span className="min-w-24 text-center text-sm tabular-nums">
              Page {index + 1} of {pages.length}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next page"
              disabled={index === pages.length - 1}
              onClick={() => goTo(index + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
          {fileIds.length > 1 && (
            <ConfirmButton
              variant="ghost"
              title={`Remove ${page.fileName}?`}
              description="Your corrections to its text will be lost."
              confirmLabel="Remove file"
              when={pages.some((item) => item.fileId === page.fileId && item.edited !== null)}
              onConfirm={() => ocr.removeFile(page.fileId)}
            >
              <Trash2 /> Remove file
            </ConfirmButton>
          )}
          <ConfirmButton
            variant="ghost"
            title="Start over?"
            description="All pages and your corrections will be removed."
            confirmLabel="Start over"
            when={edited}
            onConfirm={ocr.clear}
          >
            Start over
          </ConfirmButton>
        </WorkspaceBar>

        <WorkspaceSplit
          aside={
            <>
              <LanguageSettings prefs={prefs} onPrefs={updatePrefs} />
              {outdated.length > 0 && active.length === 0 && (
                <Notice
                  action={
                    <ConfirmButton
                      size="sm"
                      title="Read again?"
                      description="Your corrections on these pages will be replaced by the new text."
                      confirmLabel="Read again"
                      when={outdatedEdits}
                      onConfirm={() => ocr.read(outdated.map((item) => item.id))}
                    >
                      Read again
                    </ConfirmButton>
                  }
                >
                  The settings changed. Read {outdated.length === 1 ? "the page" : `${outdated.length} pages`} again to use them.
                </Notice>
              )}
              <label className="flex items-start justify-between gap-3 text-sm font-medium">
                <span>
                  Keep line breaks
                  <span className="block text-xs font-normal text-muted-foreground">For receipts, lists and poems. Off joins lines into paragraphs.</span>
                </span>
                <Switch checked={prefs.keepLines} onCheckedChange={(keepLines) => updatePrefs({ keepLines })} />
              </label>
              <PictureSettings filters={filters} onFilters={setFilters} />
              <div className="border-t border-border pt-5">
                <ExportPanel
                  texts={pages.map((item) => pageText(item, prefs.keepLines))}
                  name={stripExtension(pages[0].fileName)}
                  missing={active.length + unread.length}
                  format={prefs.exportFormat}
                  onFormat={(exportFormat) => updatePrefs({ exportFormat })}
                  makePdf={makePdf}
                />
              </div>
            </>
          }
        >
          <div className="space-y-4">
            {problems}
            {active.length > 0 && (
              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <ProgressBar
                    label={
                      ocr.loadingReader
                        ? `Loading the reader for ${languageName}`
                        : pages.length === 1
                          ? "Reading"
                          : `Reading, ${doneCount} of ${pages.length} pages done`
                    }
                    value={ocr.loadingReader ? undefined : (doneCount + (reading?.progress ?? 0)) / pages.length}
                  />
                </div>
                <Button variant="outline" onClick={ocr.cancel}>
                  Cancel
                </Button>
              </div>
            )}
            {active.length === 0 && unread.length > 0 && (
              <Notice
                tone={unread.some((item) => item.error) ? "error" : "info"}
                action={
                  <Button size="sm" onClick={() => ocr.read(unread.map((item) => item.id))}>
                    Read {unread.length === 1 ? "page" : `${unread.length} pages`}
                  </Button>
                }
              >
                {unread.find((item) => item.error)?.error ??
                  (unread.length === 1 ? "One page hasn't been read." : `${unread.length} pages haven't been read.`)}
              </Notice>
            )}

            {pages.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Pages">
                {pages.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={i === index}
                    aria-label={`Page ${i + 1}, ${item.fileName}, ${STATUS_LABEL[item.status]}`}
                    title={`${item.fileName}, page ${item.number}: ${STATUS_LABEL[item.status]}`}
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "flex h-8 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-md border px-2 text-sm tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      i === index ? "border-brand bg-brand/12 text-brand" : "border-border hover:bg-muted",
                    )}
                  >
                    {i + 1}
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        item.status === "done" && "bg-emerald-500",
                        item.status === "error" && "bg-pink-500",
                        item.status === "reading" && "animate-pulse bg-brand",
                        (item.status === "waiting" || item.status === "idle") && "bg-muted-foreground/40",
                      )}
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <section aria-label="Page picture" className="flex min-w-0 flex-col rounded-xl border border-border">
                <div className="flex h-11 items-center gap-1 border-b border-border px-2">
                  <span className="mr-auto min-w-0 truncate pl-1 text-sm font-medium" title={page.fileName}>
                    {page.fileName}
                  </span>
                  <Button variant="ghost" size="icon-sm" aria-label="Turn left" title="Turn left and read again" onClick={() => ocr.turn(page, -1)}>
                    <RotateCcw />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Turn right" title="Turn right and read again" onClick={() => ocr.turn(page, 1)}>
                    <RotateCw />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
                    <ZoomOut />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Zoom in"
                    disabled={zoom === ZOOMS.length - 1}
                    onClick={() => setZoom(zoom + 1)}
                  >
                    <ZoomIn />
                  </Button>
                </div>
                <div className="h-80 overflow-auto rounded-b-xl bg-muted/50 p-2 md:h-[34rem]" tabIndex={0} role="group" aria-label="Page, scrollable">
                  <PageImage key={page.id} page={page} filters={filters} zoom={ZOOMS[zoom]} markUnsure={markUnsure} onWord={selectWord} />
                </div>
              </section>

              <section aria-label="Page text" className="flex min-w-0 flex-col rounded-xl border border-border">
                <div className="flex h-11 items-center gap-2 border-b border-border px-2">
                  <label htmlFor="ocr-text" className="mr-auto pl-1 text-sm font-medium">
                    Text
                  </label>
                  {page.edited !== null && page.result && (
                    <ConfirmButton
                      variant="ghost"
                      size="sm"
                      title="Undo your corrections?"
                      description="The text on this page goes back to how it was read."
                      confirmLabel="Undo corrections"
                      onConfirm={() => ocr.edit(page.id, null)}
                    >
                      Undo corrections
                    </ConfirmButton>
                  )}
                  <CopyButton text={text} label="Copy page" variant="ghost" size="sm" disabled={!text} />
                </div>
                <textarea
                  id="ocr-text"
                  ref={textRef}
                  dir="auto"
                  value={text}
                  onChange={(event) => ocr.edit(page.id, event.target.value)}
                  readOnly={page.status === "reading" || page.status === "waiting"}
                  placeholder={
                    page.status === "done"
                      ? "No text was found on this page. Check that it is the right way up and the language is right."
                      : page.status === "reading"
                        ? "Reading this page"
                        : "This page hasn't been read yet."
                  }
                  className="h-80 min-h-80 w-full resize-none rounded-b-xl bg-background p-3 text-base leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-[34rem] md:text-sm md:leading-relaxed"
                />
              </section>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="tabular-nums" data-testid="words">
                {countWords(text).toLocaleString("en-US")} words
              </span>
              {page.status === "done" && page.result && page.result.words.length > 0 && (
                <>
                  <span className="tabular-nums" data-testid="confidence">
                    {Math.round(page.result.confidence)}% confidence
                  </span>
                  {unsure > 0 && (
                    <label className="flex items-center gap-2">
                      <Switch checked={markUnsure} onCheckedChange={setMarkUnsure} />
                      Mark {unsure === 1 ? "1 word" : `${unsure} words`} to check
                    </label>
                  )}
                  <span className="hidden md:inline">Click a word in the picture to find it in the text.</span>
                </>
              )}
            </div>
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}

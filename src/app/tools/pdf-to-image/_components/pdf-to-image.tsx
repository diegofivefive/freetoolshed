"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { downloadBlob, downloadZip, formatBytes, stripExtension } from "@/lib/download";
import { canvasPixelLimit, pixelSize, safeDpi } from "@/lib/pdf/export-size";
import type { Size } from "@/lib/pdf/geometry";
import { outputName, padNumber, plural } from "@/lib/pdf/names";
import { allPages, formatPages, parsePageRanges } from "@/lib/pdf/ranges";
import type { PdfView } from "@/lib/pdf/view";
import { PageGrid } from "../../_pdf/page-grid";
import { JobStatus, OpenFile, PdfDrop, STICKY_BAR, StickyAside, type SavedFile } from "../../_pdf/parts";
import { useJob } from "../../_pdf/use-job";
import { usePdf } from "../../_pdf/use-pdf";
import { GUIDE } from "./content";

const PRESETS = [72, 150, 300];
/** Above this many pixels in one go, warn about memory. */
const HEAVY_PIXELS = 600_000_000;

export function PdfToImage() {
  const pdf = usePdf({ edit: false });
  const [password, setPassword] = useState("");
  const locked = pdf.problem?.needsPassword;

  return (
    <>
      <Workspace>
        {pdf.view ? (
          <ImageWorkspace key={pdf.view.id} view={pdf.view} onClose={pdf.close} />
        ) : (
          <PdfDrop
            opening={pdf.opening}
            problem={locked ? undefined : pdf.problem?.message}
            onFile={(file) => {
              setPassword("");
              void pdf.open(file);
            }}
          >
            {locked && !pdf.opening && (
              <form
                className="mx-auto max-w-md space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (password) void pdf.open(locked, password).then((view) => view && setPassword(""));
                }}
              >
                <Field label={`Password for ${locked.name}`} htmlFor="pdf-password" hint="Used only in this browser to open the file.">
                  <div className="flex gap-2">
                    <Input
                      id="pdf-password"
                      type="password"
                      autoComplete="off"
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <Button type="submit" disabled={!password}>
                      Open
                    </Button>
                  </div>
                </Field>
                {pdf.problem?.message.startsWith("That password") && <Notice tone="error">{pdf.problem.message}</Notice>}
              </form>
            )}
          </PdfDrop>
        )}
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function ImageWorkspace({ view, onClose }: { view: PdfView; onClose: () => void }) {
  const count = view.pageCount;
  const [type, setType] = useState<"png" | "jpg">("png");
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(90);
  const [text, setText] = useState(() => formatPages(allPages(count)));
  const [measured, setMeasured] = useState<{ page: number; size: Size } | null>(null);
  const job = useJob<SavedFile & { reduced: number }>();

  const edit = (apply: () => void) => {
    job.reset();
    apply();
  };

  const parsed = parsePageRanges(text, count);
  const pages = parsed.ok ? [...new Set(parsed.groups.flat())] : [];
  const first = pages[0] ?? 1;

  useEffect(() => {
    let live = true;
    view.pageSize(first).then(
      (size) => live && setMeasured({ page: first, size }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [view, first]);

  const size = measured?.page === first ? measured.size : null;
  const used = size ? safeDpi(size, dpi, canvasPixelLimit()) : dpi;
  const pixels = size ? pixelSize(size, used) : null;
  const heavy = pixels !== null && pixels.width * pixels.height * pages.length > HEAVY_PIXELS;
  const base = outputName(stripExtension(view.file.name), "document").replace(/\.pdf$/, "");

  const convert = () =>
    job.run(
      "Starting",
      async (report) => {
        const { pageToImage } = await import("@/lib/pdf/export-images");
        const files: { name: string; blob: Blob }[] = [];
        let reduced = 0;
        for (const [i, page] of pages.entries()) {
          report(i / pages.length, `Page ${page}, ${i + 1} of ${pages.length}`);
          const image = await pageToImage(view, page, { type, dpi, quality: quality / 100 });
          if (image.dpi < dpi) reduced++;
          files.push({ name: `${base}-page-${padNumber(page, count)}.${type}`, blob: image.blob });
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        const bytes = files.reduce((sum, file) => sum + file.blob.size, 0);
        if (files.length === 1) {
          const [{ name, blob }] = files;
          const again = () => downloadBlob(blob, name);
          again();
          return { name, detail: formatBytes(bytes), again, reduced };
        }
        report(undefined, "Packing the ZIP");
        const name = `${base}-images.zip`;
        await downloadZip(files, name);
        const again = () => void downloadZip(files, name);
        return { name, detail: `${plural(files.length, "image")}, ${formatBytes(bytes)}`, again, reduced };
      },
      "These pages couldn't be drawn. Try a lower resolution, or fewer pages at a time.",
    );

  return (
    <>
      <WorkspaceBar className={STICKY_BAR}>
        <OpenFile view={view} dirty={false} onClose={onClose} />
        <Button type="button" onClick={convert} disabled={job.busy || pages.length === 0}>
          <Download />
          {job.busy ? "Converting" : pages.length === 1 ? "Download image" : `Download ${plural(pages.length, "image")}`}
        </Button>
      </WorkspaceBar>
      <WorkspaceSplit
        className="[&>*:first-child]:order-last lg:[&>*:first-child]:order-none [&>*:last-child]:border-t-0"
        aside={
          <StickyAside>
            <Field label="Format">
              <Segmented
                label="Image format"
                value={type}
                onValueChange={(next) => edit(() => setType(next))}
                options={[
                  { value: "png", label: "PNG" },
                  { value: "jpg", label: "JPG" },
                ]}
                className="flex w-full"
              />
            </Field>
            <Field
              label="Resolution"
              value={`${dpi} dpi`}
              hint={pixels ? `Page ${first} will be ${pixels.width} by ${pixels.height} pixels.` : undefined}
            >
              <Slider
                aria-label="Resolution in dpi"
                min={72}
                max={300}
                value={dpi}
                onValueChange={(next) => edit(() => setDpi(next))}
              />
              <div className="flex gap-1.5">
                {PRESETS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-pressed={dpi === preset}
                    onClick={() => edit(() => setDpi(preset))}
                    className="flex-1 aria-pressed:border-brand aria-pressed:bg-brand/10"
                  >
                    {preset}
                  </Button>
                ))}
              </div>
            </Field>
            {type === "jpg" && (
              <Field label="Quality" value={`${quality}%`}>
                <Slider
                  aria-label="JPG quality"
                  min={30}
                  max={100}
                  value={quality}
                  onValueChange={(next) => edit(() => setQuality(next))}
                />
              </Field>
            )}
            <Field
              label="Pages"
              htmlFor="image-pages"
              value={`${pages.length} of ${count}`}
              hint={parsed.ok ? "Click pages to pick them, or type ranges like 1-3, 7." : undefined}
            >
              <Input
                id="image-pages"
                value={text}
                aria-invalid={!parsed.ok}
                onChange={(e) => edit(() => setText(e.target.value))}
              />
            </Field>
            {!parsed.ok && (
              <p role="alert" className="text-sm text-pink-600 dark:text-pink-400">
                {parsed.error}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => edit(() => setText(formatPages(allPages(count))))}>
                Pick all
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => edit(() => setText(""))}>
                Clear
              </Button>
            </div>
            {used < dpi && (
              <Notice tone="warning">
                Page {first} is too large for {dpi} dpi in a browser. It will be saved at {used} dpi.
              </Notice>
            )}
            {heavy && (
              <Notice tone="warning">
                That&apos;s a lot of pixels. If the browser slows down or stops, save the pages in smaller groups.
              </Notice>
            )}
            <JobStatus {...job} />
            {job.result && job.result.reduced > 0 && (
              <Notice>
                {plural(job.result.reduced, "page")} had to be saved below {dpi} dpi because of their size.
              </Notice>
            )}
          </StickyAside>
        }
      >
        <PageGrid
          view={view}
          selected={new Set(pages)}
          onSelect={(next) => edit(() => setText(formatPages([...next].sort((a, b) => a - b))))}
        />
      </WorkspaceSplit>
    </>
  );
}

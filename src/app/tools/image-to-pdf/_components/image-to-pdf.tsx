"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownAZ, ArrowLeft, ArrowRight, Download, RotateCw, X } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob, formatBytes } from "@/lib/download";
import { normalizeTurn } from "@/lib/pdf/geometry";
import { layoutImage, turnedSize, type OrientationOption, type PageSizeOption } from "@/lib/pdf/image-layout";
import type { ImageQuality } from "@/lib/pdf/image-pdf";
import { moveBefore } from "@/lib/pdf/list";
import { outputName, plural } from "@/lib/pdf/names";
import { cn } from "@/lib/utils";
import { GRID_CLASS } from "../../_pdf/page-grid";
import { JobStatus, type SavedFile } from "../../_pdf/parts";
import { useJob } from "../../_pdf/use-job";
import { useSortable } from "../../_pdf/use-sortable";
import { GUIDE } from "./content";

interface Picture {
  id: string;
  file: File;
  width: number;
  height: number;
  turn: number;
  /** Small preview as an object URL. */
  preview: string;
}

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.heic,.heif";
const MARGINS = { none: 0, small: 18, large: 54 };
type Margin = keyof typeof MARGINS;

async function readPicture(file: File): Promise<Omit<Picture, "id" | "turn">> {
  const [{ decodeImage }, { canvasToBlob, freeCanvas }] = await Promise.all([
    import("@/lib/pdf/image-pdf"),
    import("@/lib/pdf/view"),
  ]);
  const bitmap = await decodeImage(file);
  const { width, height } = bitmap;
  const scale = Math.min(1, 400 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  }
  bitmap.close();
  const preview = URL.createObjectURL(await canvasToBlob(canvas, "image/png"));
  freeCanvas(canvas);
  return { file, width, height, preview };
}

export function ImageToPdf() {
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [reading, setReading] = useState(0);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState<PageSizeOption>("fit");
  const [orientation, setOrientation] = useState<OrientationOption>("auto");
  const [margin, setMargin] = useState<Margin>("none");
  const [quality, setQuality] = useState<ImageQuality>("original");
  const [outName, setOutName] = useState("images");
  const job = useJob<SavedFile>();
  const previews = useRef<Set<string> | null>(null);

  useEffect(() => {
    const urls = new Set<string>();
    previews.current = urls;
    return () => {
      previews.current = null;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const edit = (apply: () => void) => {
    job.reset();
    apply();
  };
  const release = (picture: Picture) => {
    URL.revokeObjectURL(picture.preview);
    previews.current?.delete(picture.preview);
  };

  const add = async (files: File[]) => {
    job.reset();
    setSkipped([]);
    setReading((n) => n + files.length);
    for (const file of files) {
      try {
        const picture = await readPicture(file);
        if (!previews.current) {
          URL.revokeObjectURL(picture.preview);
          return;
        }
        previews.current.add(picture.preview);
        setPictures((current) => [...current, { ...picture, id: crypto.randomUUID(), turn: 0 }]);
      } catch {
        setSkipped((names) => [...names, file.name]);
      }
      setReading((n) => n - 1);
    }
  };

  const move = (from: number, before: number) => edit(() => setPictures((current) => moveBefore(current, from, before)));
  const sort = useSortable({ layout: "grid", label: (i) => pictures[i]?.file.name ?? "", onDrop: move });

  const options = { pageSize, orientation, margin: MARGINS[margin] };

  const create = () =>
    job.run(
      "Starting",
      async (report) => {
        const [{ imagesToPdf }, { pdfBlob }] = await Promise.all([import("@/lib/pdf/image-pdf"), import("@/lib/pdf/document")]);
        const bytes = await imagesToPdf(pictures, { ...options, quality }, (done, total) =>
          report(done / total, `Adding image ${Math.min(done + 1, total)} of ${total}`),
        );
        const blob = pdfBlob(bytes);
        const name = outputName(outName, "images");
        const again = () => downloadBlob(blob, name);
        again();
        return { name, detail: `${plural(pictures.length, "page")}, ${formatBytes(blob.size)}`, again };
      },
      "The PDF couldn't be made. Choose Smaller file under Image quality, or add fewer pictures.",
    );

  const skippedNotice = skipped.length > 0 && (
    <Notice tone="error">
      {skipped.join(", ")} couldn&apos;t be read as {skipped.length === 1 ? "an image" : "images"}.
      {skipped.some((name) => /\.hei[cf]$/i.test(name)) &&
        " HEIC photos only open in Safari. Convert them to JPG first, or open this page in Safari."}
    </Notice>
  );

  if (pictures.length === 0) {
    return (
      <>
        <Workspace className="space-y-4 p-4 sm:p-5">
          <FileUpload
            accept={ACCEPT}
            multiple
            paste
            onFiles={add}
            title={reading > 0 ? "Reading your images" : "Drop images here, or click to choose"}
            hint="JPG, PNG, WebP, GIF, BMP or AVIF, up to 100 MB each"
          />
          {skippedNotice}
        </Workspace>
        <ToolGuide sections={GUIDE} />
      </>
    );
  }

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <p className="text-sm font-medium" aria-live="polite">
            {plural(pictures.length, "image")}
            {reading > 0 && <span className="font-normal text-muted-foreground">, reading {reading} more</span>}
          </p>
          <Button
            type="button"
            variant="ghost"
            disabled={pictures.length < 2}
            onClick={() =>
              edit(() =>
                setPictures((current) =>
                  [...current].sort((a, b) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true })),
                ),
              )
            }
          >
            <ArrowDownAZ /> Sort by name
          </Button>
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            title="Remove all images?"
            description="The order and rotations will be lost. The images on your device aren't changed."
            confirmLabel="Remove all"
            onConfirm={() =>
              edit(() => {
                pictures.forEach(release);
                setPictures([]);
              })
            }
          >
            Remove all
          </ConfirmButton>
          <Button type="button" onClick={create} disabled={job.busy || reading > 0}>
            <Download /> {job.busy ? "Making the PDF" : "Download PDF"}
          </Button>
        </WorkspaceBar>
        <WorkspaceSplit
          aside={
            <>
              <Field label="Page size">
                <Segmented
                  label="Page size"
                  value={pageSize}
                  onValueChange={(next) => edit(() => setPageSize(next))}
                  options={[
                    { value: "fit", label: "Match image" },
                    { value: "letter", label: "Letter" },
                    { value: "a4", label: "A4" },
                  ]}
                  className="flex w-full"
                />
              </Field>
              {pageSize !== "fit" && (
                <Field label="Orientation">
                  <Segmented
                    label="Orientation"
                    value={orientation}
                    onValueChange={(next) => edit(() => setOrientation(next))}
                    options={[
                      { value: "auto", label: "Auto" },
                      { value: "portrait", label: "Portrait" },
                      { value: "landscape", label: "Landscape" },
                    ]}
                    className="flex w-full"
                  />
                </Field>
              )}
              <Field label="Margin">
                <Segmented
                  label="Margin"
                  value={margin}
                  onValueChange={(next) => edit(() => setMargin(next))}
                  options={[
                    { value: "none", label: "None" },
                    { value: "small", label: "Small", title: "0.25 inch" },
                    { value: "large", label: "Large", title: "0.75 inch" },
                  ]}
                  className="flex w-full"
                />
              </Field>
              <Field
                label="Image quality"
                hint={
                  quality === "original"
                    ? "JPG and PNG pictures go in as they are."
                    : "Large pictures are scaled to 2200 pixels and saved as JPG."
                }
              >
                <Segmented
                  label="Image quality"
                  value={quality}
                  onValueChange={(next) => edit(() => setQuality(next))}
                  options={[
                    { value: "original", label: "Keep original" },
                    { value: "smaller", label: "Smaller file" },
                  ]}
                  className="flex w-full"
                />
              </Field>
              <Field label="File name" htmlFor="images-name">
                <div className="flex items-center gap-2">
                  <Input id="images-name" value={outName} onChange={(e) => edit(() => setOutName(e.target.value))} />
                  <span className="text-sm text-muted-foreground">.pdf</span>
                </div>
              </Field>
              <JobStatus {...job} />
            </>
          }
        >
          {skippedNotice && <div className="mb-3">{skippedNotice}</div>}
          <div data-sort-list className={GRID_CLASS}>
            {pictures.map((picture, i) => {
              const shown = turnedSize(picture, picture.turn);
              const { page, rect } = layoutImage(shown, options);
              const aspect = page.width / page.height;
              const sideways = picture.turn % 180 !== 0;
              const side = sort.dropSide(i, pictures.length);
              const percent = (value: number, of: number) => `${(value / of) * 100}%`;
              const natural = turnedSize(rect, picture.turn);
              return (
                <div
                  key={picture.id}
                  {...sort.itemProps(i)}
                  className={cn(
                    "relative flex cursor-grab flex-col gap-1.5 rounded-xl border border-transparent bg-muted/60 p-2 text-sm hover:border-input",
                    sort.drag?.from === i && "opacity-40",
                    side && "before:absolute before:inset-y-0 before:z-10 before:w-1 before:rounded-full before:bg-brand before:content-['']",
                    side === "before" && "before:-left-2",
                    side === "after" && "before:-right-2",
                  )}
                >
                  <div className="flex aspect-square items-center justify-center">
                    <div
                      className="relative overflow-hidden bg-white shadow-sm ring-1 ring-black/10"
                      style={{ width: `${Math.min(1, aspect) * 100}%`, aspectRatio: aspect }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={picture.preview}
                        alt={picture.file.name}
                        draggable={false}
                        className="absolute max-w-none"
                        style={{
                          left: percent(rect.x + rect.width / 2, page.width),
                          top: percent(rect.y + rect.height / 2, page.height),
                          width: percent(sideways ? natural.width : rect.width, page.width),
                          height: percent(sideways ? natural.height : rect.height, page.height),
                          transform: `translate(-50%, -50%) rotate(${picture.turn}deg)`,
                        }}
                      />
                    </div>
                  </div>
                  <p className="truncate text-center text-xs text-muted-foreground" title={picture.file.name}>
                    {picture.file.name}
                  </p>
                  <div className="flex items-center justify-between" data-no-drag>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Move ${picture.file.name} earlier`}
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowLeft />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Rotate ${picture.file.name}`}
                      onClick={() =>
                        edit(() =>
                          setPictures((current) =>
                            current.map((it) => (it.id === picture.id ? { ...it, turn: normalizeTurn(it.turn + 90) } : it)),
                          ),
                        )
                      }
                    >
                      <RotateCw />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remove ${picture.file.name}`}
                      onClick={() =>
                        edit(() => {
                          release(picture);
                          setPictures((current) => current.filter((it) => it.id !== picture.id));
                        })
                      }
                    >
                      <X />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Move ${picture.file.name} later`}
                      disabled={i === pictures.length - 1}
                      onClick={() => move(i, i + 2)}
                    >
                      <ArrowRight />
                    </Button>
                  </div>
                  <span
                    data-drag-handle
                    className="absolute top-3 left-3 flex h-6 min-w-6 touch-none items-center justify-center rounded-md bg-card px-1.5 text-xs font-medium tabular-nums shadow-sm"
                  >
                    {i + 1}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3">
            <FileUpload compact multiple paste accept={ACCEPT} onFiles={add} title="Add more images" hint="Drop, paste or click" />
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

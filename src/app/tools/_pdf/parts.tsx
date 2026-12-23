"use client";

import { FileText, LoaderCircle, X } from "lucide-react";
import { FileUpload } from "@/components/shared/file-upload";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Notice, ProgressBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/download";
import { plural } from "@/lib/pdf/names";
import type { PdfView } from "@/lib/pdf/view";

export const PDF_ACCEPT = ".pdf,application/pdf";
export const MAX_PDF_MB = 300;

/** First screen of the tools that work on one PDF. */
export function PdfDrop({
  opening,
  problem,
  onFile,
  children,
}: {
  opening: string | null;
  problem?: string;
  onFile: (file: File) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-4 p-4 sm:p-5">
      {opening ? (
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center" role="status">
          <LoaderCircle className="size-7 animate-spin text-brand" aria-hidden="true" />
          <p className="max-w-full px-4 break-words">Opening {opening}</p>
        </div>
      ) : (
        <FileUpload
          accept={PDF_ACCEPT}
          maxSizeMB={MAX_PDF_MB}
          onFiles={([file]) => onFile(file)}
          title="Drop a PDF here, or click to choose"
          hint={`Up to ${MAX_PDF_MB} MB. It stays on this device.`}
        />
      )}
      {problem && !opening && <Notice tone="error">{problem}</Notice>}
      {children}
    </div>
  );
}

/** Name, page count and a way to close the file. */
export function OpenFile({ view, dirty, onClose }: { view: PdfView; dirty: boolean; onClose: () => void }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <FileText className="size-4 shrink-0 text-cat-pdf" aria-hidden="true" />
      <p className="min-w-0 truncate text-sm">
        <span className="font-medium">{view.file.name}</span>{" "}
        <span className="text-muted-foreground">
          {plural(view.pageCount, "page")}, {formatBytes(view.file.size)}
        </span>
      </p>
      <ConfirmButton
        variant="ghost"
        size="icon-sm"
        aria-label="Close this file"
        title="Close this PDF?"
        description="What you've set up here will be lost. The file on your device isn't changed."
        confirmLabel="Close it"
        when={dirty}
        onConfirm={onClose}
      >
        <X />
      </ConfirmButton>
    </div>
  );
}

export function SignedWarning({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <Notice tone="warning">
      This PDF carries a certificate-based digital signature. Any change, including this one, makes that signature
      invalid in the new file. Keep the original.
    </Notice>
  );
}

export interface SavedFile {
  name: string;
  detail: string;
  again: () => void;
}

/** Progress, error and result of an export, in one place. */
export function JobStatus({
  progress,
  error,
  result,
}: {
  progress: { value?: number; label: string } | null;
  error: string | null;
  result?: SavedFile | null;
}) {
  return (
    <div aria-live="polite" className="space-y-3 empty:hidden">
      {progress && <ProgressBar {...progress} />}
      {error && <Notice tone="error">{error}</Notice>}
      {result && (
        <Notice tone="success">
          <p className="font-medium break-words">{result.name}</p>
          <p className="text-muted-foreground">{result.detail}</p>
          <Button type="button" variant="link" size="sm" className="mt-0.5 h-auto p-0" onClick={result.again}>
            Download again
          </Button>
        </Notice>
      )}
    </div>
  );
}

/** Pins a settings column in view next to a long page grid. */
export function StickyAside({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-5 lg:sticky lg:top-28 lg:-m-3.5 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:p-3.5">
      {children}
    </div>
  );
}

/** Class for a bar that stays under the site header while pages scroll. */
export const STICKY_BAR = "sticky top-14 z-20 bg-muted";

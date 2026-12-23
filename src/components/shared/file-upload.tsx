"use client";

import { useEffect, useRef, useState } from "react";
import { FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  /** Same syntax as <input accept>. Also checked for dropped and pasted files. */
  accept?: string;
  multiple?: boolean;
  maxSizeMB?: number;
  onFiles: (files: File[]) => void;
  className?: string;
  /** Replaces the default prompt. */
  children?: React.ReactNode;
  /** e.g. "Drop PDF files here" */
  title?: string;
  /** e.g. "PDF, up to 200 MB each" */
  hint?: string;
  /** Also take files pasted anywhere on the page. */
  paste?: boolean;
  /** Short version, for adding more files to a tool that already has some. */
  compact?: boolean;
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  return accept
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith(".")) return name.endsWith(rule);
      // Some systems report no type for less common formats; let the tool decide.
      if (!file.type) return true;
      if (rule.endsWith("/*")) return file.type.startsWith(rule.slice(0, -1));
      return file.type === rule;
    });
}

/** Drop area and file picker. Explains itself when a file is skipped. */
export function FileUpload({
  accept,
  multiple = false,
  maxSizeMB = 100,
  onFiles,
  className,
  children,
  title,
  hint,
  paste = false,
  compact = false,
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleFiles = (list: FileList | File[] | null) => {
    if (!list || list.length === 0) return;
    const all = Array.from(list);
    const typed = all.filter((file) => matchesAccept(file, accept));
    const sized = typed.filter((file) => file.size <= maxSizeMB * 1024 * 1024);
    const accepted = multiple ? sized : sized.slice(0, 1);

    const notes: string[] = [];
    if (typed.length < all.length) {
      notes.push(
        all.length === 1
          ? `${all[0].name} isn't a file type this tool can open.`
          : `${all.length - typed.length} skipped: not a file type this tool can open.`,
      );
    }
    if (sized.length < typed.length) {
      notes.push(`${typed.length - sized.length} skipped: larger than ${maxSizeMB} MB.`);
    }
    if (accepted.length < sized.length) notes.push("Only the first file was used.");
    setProblem(notes.length > 0 ? notes.join(" ") : null);
    if (accepted.length > 0) onFiles(accepted);
  };

  const handleRef = useRef(handleFiles);
  useEffect(() => {
    handleRef.current = handleFiles;
  });
  useEffect(() => {
    if (!paste) return;
    const onPaste = (event: ClipboardEvent) => {
      const files = event.clipboardData?.files;
      if (files && files.length > 0) {
        event.preventDefault();
        handleRef.current(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [paste]);

  return (
    <div>
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-input text-center transition-colors hover:border-brand hover:bg-brand/5 has-focus-visible:border-brand has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          compact ? "p-4" : "px-6 py-14",
          isDragging && "border-brand bg-brand/10",
          className,
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            handleFiles(e.target.files);
            // Lets the same file be chosen again after it is removed.
            e.target.value = "";
          }}
        />
        {children ?? (
          <>
            {!compact && (
              <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-marigold text-marigold-foreground">
                <FolderOpen className="size-7" aria-hidden="true" />
              </span>
            )}
            <p className={compact ? "text-sm font-medium" : "font-heading text-lg font-semibold"}>
              {title ?? (multiple ? "Drop files here, or click to choose" : "Drop a file here, or click to choose")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {hint ?? `Up to ${maxSizeMB} MB${multiple ? " each" : ""}`}
              {paste && !compact && ". You can also paste."}
            </p>
          </>
        )}
      </label>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-pink-600 dark:text-pink-400">
          {problem}
        </p>
      )}
    </div>
  );
}

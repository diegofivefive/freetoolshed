"use client";

import { useState, type ReactNode } from "react";
import { Download, Eye, EyeOff, FolderArchive, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/shared/workspace";
import { downloadBlob, downloadZip, formatBytes } from "@/lib/download";
import type { MediaOutput } from "@/lib/media-toolkit/jobs";
import type { SavedOutput } from "./use-media";

/** Player or picture for a finished file. */
export function MediaPreview({ url, type, name }: { url: string; type: string; name: string }) {
  if (type.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- a local object URL
    return <img src={url} alt={`Preview of ${name}`} className="max-h-96 max-w-full rounded-lg border border-border bg-muted object-contain" />;
  }
  if (type.startsWith("audio/")) return <audio src={url} controls className="w-full" aria-label={`Play ${name}`} />;
  return <video src={url} controls playsInline className="max-h-96 w-full rounded-lg bg-black" aria-label={`Play ${name}`} />;
}

export const canPreview = (type: string) => /^(image|audio|video)\//.test(type) && !/x-msvideo|matroska|mp2t|x-ms-wma|eac3|ac3/.test(type);

export function ZipButton({ files, zipName, label = "Download all (ZIP)" }: { files: MediaOutput[]; zipName: string; label?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const save = async () => {
    setState("busy");
    try {
      await downloadZip(files.map(({ name, blob }) => ({ name, blob })), zipName);
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <Button type="button" variant="outline" onClick={save} disabled={state === "busy"}>
      <FolderArchive />
      {state === "busy" ? "Making the ZIP" : state === "failed" ? "Too large to zip. Save files one by one" : label}
    </Button>
  );
}

/** Finished files with preview, download and removal. */
export function OutputPanel({
  title = "Results",
  outputs,
  onRemove,
  zipName,
  actions,
}: {
  title?: string;
  outputs: SavedOutput[];
  onRemove?: (id: string) => void;
  zipName: string;
  actions?: ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  if (outputs.length === 0) return null;
  return (
    <section aria-label={title} className="border-t border-border p-4 sm:p-5" data-testid="outputs">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">{title}</h2>
        {actions}
        {outputs.length > 1 && <ZipButton files={outputs} zipName={zipName} />}
      </div>
      <ul className="mt-2 divide-y divide-border">
        {outputs.map((output) => {
          const shown = open === output.id;
          return (
            <li key={output.id} className="py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="min-w-0 flex-1 basis-52">
                  <p className="text-sm font-medium break-words">{output.name}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {[formatBytes(output.blob.size), output.detail].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {canPreview(output.blob.type) && (
                    <Button type="button" variant="ghost" onClick={() => setOpen(shown ? null : output.id)} aria-expanded={shown}>
                      {shown ? <EyeOff /> : <Eye />}
                      {shown ? "Hide" : "Preview"}
                    </Button>
                  )}
                  <Button type="button" variant="outline" onClick={() => downloadBlob(output.blob, output.name)}>
                    <Download />
                    Download
                  </Button>
                  {onRemove && (
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${output.name}`} onClick={() => onRemove(output.id)}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </div>
              {output.warning && <Notice tone="warning" className="mt-2">{output.warning}</Notice>}
              {shown && (
                <div className="mt-3">
                  <MediaPreview url={output.url} type={output.blob.type} name={output.name} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

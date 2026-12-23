"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { CopyButton } from "@/components/shared/copy-button";
import { Notice } from "@/components/shared/workspace";
import { downloadBlob, downloadText } from "@/lib/download";
import { EXPORT_FORMATS } from "@/lib/ocr/constants";
import { joinPages } from "@/lib/ocr/text";
import type { ExportFormat } from "@/lib/ocr/types";

interface ExportPanelProps {
  texts: string[];
  /** File name without its ending. */
  name: string;
  /** Pages not read yet; they would be missing. */
  missing: number;
  format: ExportFormat;
  onFormat: (format: ExportFormat) => void;
  makePdf: () => Promise<Blob>;
}

export function ExportPanel({ texts, name, missing, format, onFormat, makePdf }: ExportPanelProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const all = joinPages(texts);
  const chosen = EXPORT_FORMATS.find((item) => item.value === format) ?? EXPORT_FORMATS[0];

  const save = async () => {
    setBusy(true);
    setFailed(false);
    try {
      if (format === "txt") downloadText(all, `${name}.txt`);
      else if (format === "docx") {
        const { makeDocx } = await import("@/lib/ocr/export");
        downloadBlob(await makeDocx(texts), `${name}.docx`);
      } else downloadBlob(await makePdf(), `${name}-searchable.pdf`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="ocr-export" className="space-y-3">
      <h2 id="ocr-export" className="text-lg font-semibold">
        Save the text
      </h2>
      <Segmented label="Format" value={format} onValueChange={onFormat} options={EXPORT_FORMATS} />
      <p className="text-xs leading-relaxed text-muted-foreground">{chosen.hint}</p>
      <Button size="lg" className="w-full" disabled={busy || (format !== "pdf" && !all)} onClick={() => void save()}>
        <Download /> {busy ? "Preparing" : `Download ${chosen.label === "Text" ? "text" : chosen.label}`}
      </Button>
      <CopyButton text={all} label={texts.length > 1 ? "Copy all pages" : "Copy text"} className="w-full" disabled={!all} />
      {missing > 0 && (
        <p className="text-xs text-muted-foreground">
          {missing === 1 ? "1 page hasn't" : `${missing} pages haven't`} been read yet, so {missing === 1 ? "its" : "their"} text is
          missing.
        </p>
      )}
      {failed && (
        <Notice tone="error">The file couldn&apos;t be made. Try another format, or remove some pages and try again.</Notice>
      )}
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import type { jsPDF } from "jspdf";
import { cn } from "@/lib/utils";
import { Notice } from "@/components/shared/workspace";
import { rasterizePdf, type RasterResult } from "./pdf-raster";

const MAX_PAGES = 12;
const PAGE_PIXELS = 1240;

/** Shows a finished canvas without re-rendering the page. */
export function PageCanvas({ source, label, className }: { source: HTMLCanvasElement; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
  }, [source]);
  return <canvas ref={ref} role="img" aria-label={label} className={cn("block h-auto w-full", className)} />;
}

interface PdfPreviewProps<T> {
  data: T;
  /** Must be the function that makes the download, so both always match. */
  render: (data: T) => Promise<jsPDF>;
  onPageCount?: (count: number) => void;
}

/** The real PDF, redrawn shortly after each change. */
export function PdfPreview<T>({ data, render, onPageCount }: PdfPreviewProps<T>) {
  const [result, setResult] = useState<RasterResult | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const doc = await render(data);
        if (cancelled) return;
        const next = await rasterizePdf(doc.output("arraybuffer"), {
          width: PAGE_PIXELS,
          maxPages: MAX_PAGES,
          isCancelled: () => cancelled,
        });
        if (!next || cancelled) return;
        setResult(next);
        setFailed(false);
        onPageCount?.(next.pageCount);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [data, render, onPageCount]);

  return (
    <div className="space-y-3">
      {failed && (
        <Notice tone="error">
          The preview could not be drawn. Your text is safe. Reload the page, or download the PDF to check it.
        </Notice>
      )}
      {result ? (
        result.pages.map((page, i) => (
          <div key={i} className="overflow-hidden rounded-sm bg-white shadow-md ring-1 ring-black/10">
            <PageCanvas source={page} label={`Page ${i + 1} of ${result.pageCount}`} />
          </div>
        ))
      ) : (
        !failed && <div className="aspect-[8.5/11] animate-pulse rounded-sm bg-white/70 ring-1 ring-black/10 dark:bg-white/10" />
      )}
      {result && result.pageCount > MAX_PAGES && (
        <p className="text-center text-sm text-muted-foreground">
          Showing the first {MAX_PAGES} of {result.pageCount} pages. The PDF has them all.
        </p>
      )}
    </div>
  );
}

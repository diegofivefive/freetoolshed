"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { UNSURE_BELOW } from "@/lib/ocr/constants";
import { adjustCanvas, drawTurned } from "@/lib/ocr/image";
import type { ImageFilters, OcrPage } from "@/lib/ocr/types";
import { cn } from "@/lib/utils";

/** Enough detail to read when enlarged, small enough to adjust while a slider moves. */
const PREVIEW_SIDE = 1800;

interface PageImageProps {
  page: OcrPage;
  filters: ImageFilters;
  zoom: number;
  markUnsure: boolean;
  onWord: (index: number) => void;
}

export function PageImage({ page, filters, zoom, markUnsure, onWord }: PageImageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<{ url: string; image: HTMLImageElement } | null>(null);
  const image = page.image;
  const url = image?.url;

  useEffect(() => {
    if (!url) return;
    let current = true;
    const element = new Image();
    element.onload = () => {
      if (current) setBitmap({ url, image: element });
    };
    element.src = url;
    return () => {
      current = false;
    };
  }, [url]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bitmap || bitmap.url !== url) return;
    const { naturalWidth: w, naturalHeight: h } = bitmap.image;
    const scale = Math.min(1, PREVIEW_SIDE / Math.max(w, h));
    const drawn = drawTurned(bitmap.image, w * scale, h * scale, 0);
    adjustCanvas(drawn, filters);
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    canvas.getContext("2d")?.drawImage(drawn, 0, 0);
  }, [bitmap, url, filters]);

  if (!image) {
    return (
      <div className="flex h-full min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Opening the page
      </div>
    );
  }

  return (
    <div className="relative mx-auto" style={{ width: `${zoom * 100}%`, aspectRatio: `${image.width} / ${image.height}` }}>
      <canvas ref={canvasRef} role="img" aria-label={`Page ${page.number} of ${page.fileName}`} className="absolute inset-0 size-full" />
      {page.status === "done" && page.result && (
        <svg className="absolute inset-0 size-full" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
          {page.result.words.map(({ box: [x0, y0, x1, y1], text, confidence }, index) => (
            <rect
              key={index}
              x={x0 * 1000}
              y={y0 * 1000}
              width={Math.max(0, x1 - x0) * 1000}
              height={Math.max(0, y1 - y0) * 1000}
              onClick={() => onWord(index)}
              className={cn(
                "cursor-pointer hover:fill-brand/25",
                markUnsure && confidence < UNSURE_BELOW ? "fill-amber-400/40" : "fill-transparent",
              )}
              pointerEvents="all"
            >
              <title>{`${text}: ${Math.round(confidence)}% sure`}</title>
            </rect>
          ))}
        </svg>
      )}
    </div>
  );
}

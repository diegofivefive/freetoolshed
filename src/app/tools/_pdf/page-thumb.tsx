"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Size } from "@/lib/pdf/geometry";
import type { PdfView } from "@/lib/pdf/view";
import { cn } from "@/lib/utils";

interface PageThumbProps {
  view: PdfView;
  /** From 1. */
  page: number;
  /** Extra clockwise rotation: 0, 90, 180 or 270. */
  turn?: number;
  /** Page size as displayed, after `turn`. Gives the box its shape before the picture is ready. */
  size?: Size;
  /** Drawn over the page, in a box exactly the size of the page. */
  children?: ReactNode;
  className?: string;
}

/** Small picture of a page in a square, rendered when it comes near the screen. */
export function PageThumb({ view, page, turn = 0, size, children, className }: PageThumbProps) {
  const box = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<Size | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let request: AbortController | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          request?.abort();
          request = null;
          return;
        }
        if (request) return;
        request = new AbortController();
        const { signal } = request;
        view.thumbnail(page, signal).then(
          (next) => {
            if (signal.aborted) return;
            setUrl(next);
            observer.disconnect();
          },
          (error: unknown) => {
            if (!signal.aborted && !(error instanceof DOMException)) setFailed(true);
          },
        );
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      request?.abort();
    };
  }, [view, page]);

  const sideways = turn % 180 !== 0;
  const shown =
    size ?? (natural ? (sideways ? { width: natural.height, height: natural.width } : natural) : { width: 612, height: 792 });
  const aspect = shown.width / shown.height;

  return (
    <div ref={box} className={cn("flex aspect-square items-center justify-center", className)}>
      <div
        className="relative overflow-hidden bg-white shadow-sm ring-1 ring-black/10"
        style={{ width: `${Math.min(1, aspect) * 100}%`, aspectRatio: aspect }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            draggable={false}
            onLoad={(e) => setNatural({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
            className="absolute top-1/2 left-1/2 max-w-none"
            style={{
              width: sideways ? `${100 / aspect}%` : "100%",
              height: sideways ? `${100 * aspect}%` : "100%",
              transform: `translate(-50%, -50%) rotate(${turn}deg)`,
            }}
          />
        ) : failed ? (
          <span className="absolute inset-0 flex items-center justify-center p-1 text-center text-xs text-neutral-500">
            No preview
          </span>
        ) : (
          <span className="absolute inset-0 animate-pulse bg-neutral-100" />
        )}
        {children}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { displaySize } from "@/lib/pdf/geometry";
import { BASELINE, itemSize, MARK_LINES, type SignItem } from "@/lib/pdf/sign-items";
import { measureUnitWidth, SANS_STACK } from "@/lib/pdf/text-image";
import type { PdfView } from "@/lib/pdf/view";
import { cn } from "@/lib/utils";

export const EMPTY_TEXT = "Type above";

export function sizeOnPage(item: SignItem) {
  return itemSize(item, (text) => measureUnitWidth(text || EMPTY_TEXT));
}

function describe(item: SignItem): string {
  if (item.kind === "image") return "Signature";
  if (item.kind === "mark") return item.mark === "check" ? "Check mark" : "Cross";
  return `Text: ${item.text || "empty"}`;
}

interface SignPageProps {
  view: PdfView;
  page: number;
  items: SignItem[];
  selected: string | null;
  onGrab: (event: PointerEvent<HTMLElement>, item: SignItem, resize: boolean) => void;
  onItemKey: (event: KeyboardEvent<HTMLElement>, item: SignItem) => void;
  onSelect: (id: string | null) => void;
  onEditText: () => void;
}

/** One page with the things placed on it. The page is drawn only while it is near the screen. */
export function SignPage({ view, page, items, selected, onGrab, onItemKey, onSelect, onEditText }: SignPageProps) {
  const holder = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"empty" | "drawn" | "failed">("empty");
  const size = displaySize(view.boxes[page - 1]);

  useEffect(() => {
    const element = holder.current;
    const canvas = canvasRef.current;
    if (!element || !canvas) return;
    let request: AbortController | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        request?.abort();
        request = null;
        if (!entry.isIntersecting) {
          canvas.width = 0;
          canvas.height = 0;
          setState("empty");
          return;
        }
        request = new AbortController();
        const { signal } = request;
        const pixels = Math.round(element.clientWidth * Math.min(2, Math.max(1.5, devicePixelRatio)));
        view.renderQueued(page, canvas, pixels, signal).then(
          () => !signal.aborted && setState("drawn"),
          () => !signal.aborted && setState("failed"),
        );
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      request?.abort();
    };
  }, [view, page]);

  const percent = (value: number, of: number) => `${(value / of) * 100}%`;

  return (
    <div
      ref={holder}
      data-sign-page={page}
      className="relative mx-auto w-full max-w-[56rem] bg-white shadow-sm ring-1 ring-black/10"
      style={{ aspectRatio: size.width / size.height }}
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest("[data-item]")) onSelect(null);
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" role="img" aria-label={`Page ${page}`} />
      {state === "empty" && <div className="absolute inset-0 animate-pulse bg-neutral-100" />}
      {state === "failed" && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-neutral-600">
          This page can&apos;t be shown, but you can still place items on it.
        </p>
      )}
      {items.map((item) => {
        const box = sizeOnPage(item);
        const active = selected === item.id;
        return (
          <div
            key={item.id}
            data-item={item.id}
            role="button"
            tabIndex={0}
            aria-label={`${describe(item)}. Arrow keys move it, Delete removes it.`}
            aria-pressed={active}
            onPointerDown={(e) => onGrab(e, item, false)}
            onFocus={() => onSelect(item.id)}
            onKeyDown={(e) => onItemKey(e, item)}
            onDoubleClick={() => item.kind === "text" && onEditText()}
            className={cn(
              "absolute cursor-move touch-none outline-1 outline-offset-2 outline-transparent select-none hover:outline-blue-400",
              active && "outline-2 outline-blue-600 hover:outline-blue-600",
            )}
            style={{
              left: percent(item.x, size.width),
              top: percent(item.y, size.height),
              width: percent(box.width, size.width),
              height: percent(box.height, size.height),
            }}
          >
            {item.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.src} alt="" draggable={false} className="size-full" />
            ) : (
              <svg viewBox={`0 0 ${box.width} ${box.height}`} className="block size-full overflow-visible" aria-hidden="true">
                {item.kind === "text" ? (
                  <text
                    y={BASELINE * item.size}
                    fontFamily={SANS_STACK}
                    fontSize={item.size}
                    fill={item.text ? item.color : "#9ca3af"}
                  >
                    {item.text || EMPTY_TEXT}
                  </text>
                ) : (
                  MARK_LINES[item.mark].map(([x1, y1, x2, y2], i) => (
                    <line
                      key={i}
                      x1={x1 * box.width}
                      y1={y1 * box.height}
                      x2={x2 * box.width}
                      y2={y2 * box.height}
                      stroke={item.color}
                      strokeWidth={box.height * 0.12}
                      strokeLinecap="round"
                    />
                  ))
                )}
              </svg>
            )}
            {/* Sits outside the corner, so that small marks can still be grabbed to move them. */}
            {active && (
              <span
                data-resize
                aria-hidden="true"
                onPointerDown={(e) => onGrab(e, item, true)}
                className="absolute -right-4 -bottom-4 size-4 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-blue-600 shadow before:absolute before:top-0 before:-right-3 before:-bottom-3 before:left-0 before:content-['']"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

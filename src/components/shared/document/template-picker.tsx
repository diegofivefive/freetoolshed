"use client";

import { useEffect, useState } from "react";
import type { jsPDF } from "jspdf";
import { cn } from "@/lib/utils";
import { PageCanvas } from "./pdf-preview";
import { rasterizePdf } from "./pdf-raster";

interface TemplatePickerProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string; description: string }[];
  /** Name for the thumbnail cache, unique per tool. */
  cacheKey: string;
  /** Renders sample content in a template. Must not change between renders. */
  renderSample: (template: T) => Promise<jsPDF>;
  className?: string;
}

const cache = new Map<string, HTMLCanvasElement>();

/** Templates as small pictures of a real page. */
export function TemplatePicker<T extends string>({
  value,
  onChange,
  options,
  cacheKey,
  renderSample,
  className,
}: TemplatePickerProps<T>) {
  const [, setLoaded] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // One at a time, after the main preview has had its turn.
    const timer = setTimeout(async () => {
      for (const option of options) {
        const key = `${cacheKey}/${option.value}`;
        if (cancelled) return;
        if (cache.has(key)) continue;
        try {
          const doc = await renderSample(option.value);
          const result = await rasterizePdf(doc.output("arraybuffer"), { width: 320, maxPages: 1 });
          if (result?.pages[0]) cache.set(key, result.pages[0]);
        } catch {
          // The label is enough without a picture.
        }
        if (!cancelled) setLoaded((n) => n + 1);
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [options, cacheKey, renderSample]);

  return (
    <div role="group" aria-label="Template" className={cn("grid grid-cols-3 gap-3", className)}>
      {options.map((option) => {
        const picture = cache.get(`${cacheKey}/${option.value}`);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className="group flex min-w-0 flex-col rounded-lg border border-border p-1.5 text-left outline-none hover:border-brand/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-brand aria-pressed:bg-brand/8 aria-pressed:ring-1 aria-pressed:ring-brand"
          >
            <span className="block aspect-[8.5/11] w-full shrink-0 overflow-hidden rounded-sm bg-white ring-1 ring-black/10">
              {picture && <PageCanvas source={picture} label="" />}
            </span>
            <span className="mt-1.5 block max-w-full truncate text-sm font-medium">{option.label}</span>
            <span className="block text-xs leading-snug text-muted-foreground">{option.description}</span>
          </button>
        );
      })}
    </div>
  );
}

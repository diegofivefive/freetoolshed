"use client";

import { useState } from "react";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/shared/workspace";
import { contrast, formatRatio, parseColor, suggestPassing, toHex, type Rgb } from "@/lib/color-tools/color";
import { cn } from "@/lib/utils";
import { ColorField } from "./color-picker";

const RULES: { label: string; detail: string; needs: number; level: string }[] = [
  { label: "Normal text", detail: "Smaller than 24 px, or 18.66 px bold", needs: 4.5, level: "AA" },
  { label: "Normal text", detail: "Enhanced", needs: 7, level: "AAA" },
  { label: "Large text", detail: "24 px and up, or 18.66 px bold and up", needs: 3, level: "AA" },
  { label: "Large text", detail: "Enhanced", needs: 4.5, level: "AAA" },
  { label: "Icons and controls", detail: "Borders, icons and chart parts", needs: 3, level: "AA" },
];

export function ContrastPanel({ color, onChange }: { color: Rgb; onChange: (color: Rgb) => void }) {
  const [background, setBackground] = useState<Rgb>({ r: 255, g: 255, b: 255 });
  const ratio = contrast(color, background);
  const text = toHex(color);
  const back = toHex(background);
  const target = ratio < 4.5 ? 4.5 : 7;
  const textFix = ratio < 7 ? suggestPassing(color, background, target) : null;
  const backFix = ratio < 7 ? suggestPassing(background, color, target) : null;
  const level = target === 4.5 ? "AA" : "AAA";

  const swatch = (label: string, value: string, apply: (color: Rgb) => void) => (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={value}
        aria-label={`Pick the ${label.toLowerCase()} color`}
        onChange={(event) => {
          const next = parseColor(event.target.value);
          if (next) apply(next);
        }}
        className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
      />
      <div className="min-w-0 flex-1">
        <ColorField id={`contrast-${label.toLowerCase()}`} label={label} value={value} onChange={apply} />
      </div>
    </div>
  );

  const fix = (label: string, color: Rgb, apply: () => void) => (
    <Button variant="outline" onClick={apply}>
      <span className="size-4 rounded border border-border" style={{ backgroundColor: toHex(color) }} />
      {label} <span className="font-mono">{toHex(color)}</span>
    </Button>
  );

  return (
    <div className="space-y-5">
      <div className="grid items-center gap-3 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)]">
        {swatch("Text", text, onChange)}
        <Button
          variant="outline"
          size="icon"
          aria-label="Swap text and background"
          title="Swap text and background"
          className="justify-self-center"
          onClick={() => {
            onChange(background);
            setBackground(color);
          }}
        >
          <ArrowLeftRight />
        </Button>
        {swatch("Background", back, setBackground)}
      </div>

      <div className="space-y-2 rounded-lg border border-border p-6" style={{ backgroundColor: back, color: text }}>
        <p className="text-2xl font-semibold">Large text looks like this</p>
        <p className="text-base">Normal text looks like this. Read a full sentence before you decide, because a number is only part of it.</p>
        <p className="text-sm">Small print and captions are the hardest to read.</p>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3" aria-live="polite">
        <p className="font-heading text-4xl font-semibold tabular-nums">{formatRatio(ratio)}:1</p>
        <p className="text-muted-foreground">
          {ratio >= 7 ? "Passes every level." : ratio >= 4.5 ? "Passes AA for all text." : ratio >= 3 ? "Only enough for large text and icons." : "Too low for text and icons."}
        </p>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {RULES.map((rule) => {
          const passes = ratio >= rule.needs;
          return (
            <li key={`${rule.label}-${rule.level}`} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="font-medium">
                  {rule.label}, {rule.level}
                </span>{" "}
                <span className="text-muted-foreground">{rule.detail}</span>
              </span>
              <span className="text-muted-foreground tabular-nums">{rule.needs}:1</span>
              <span
                className={cn(
                  "flex w-16 items-center gap-1 font-medium",
                  passes ? "text-emerald-700 dark:text-emerald-400" : "text-pink-600 dark:text-pink-400",
                )}
              >
                {passes ? <Check className="size-4" /> : <X className="size-4" />}
                {passes ? "Pass" : "Fail"}
              </span>
            </li>
          );
        })}
      </ul>

      {ratio < 7 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Closest colors that pass {level}</h2>
          {textFix || backFix ? (
            <div className="flex flex-wrap gap-2">
              {textFix && fix("Text", textFix, () => onChange(textFix))}
              {backFix && fix("Background", backFix, () => setBackground(backFix))}
            </div>
          ) : (
            <Notice>Changing the lightness of one color isn&apos;t enough for {level}. Change both, or start from black or white.</Notice>
          )}
        </section>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Workspace } from "@/components/shared/workspace";
import { parseColor, toHex, type Rgb } from "@/lib/color-tools/color";
import { ColorPicker } from "./color-picker";
import { ContrastPanel } from "./contrast-panel";
import { ImagePanel } from "./image-panel";
import { PalettePanel } from "./palette-panel";

const GUIDE: ToolGuideSection[] = [
  { title: "Pick a color", content: "Drag in the square and the hue bar, or type a HEX, RGB, HSL or OKLCH value into any of the boxes. In Chrome and Edge you can also pick a color from anywhere on your screen." },
  { title: "Palettes", content: "Shades gives eleven steps from light to dark. The other palettes turn the hue and keep the lightness similar. Click a color to use it." },
  { title: "From an image", content: "Open or paste an image, then click any pixel. The main colors of the image are listed too." },
  { title: "Contrast", content: "Checks text and background against WCAG 2.2. If the pair fails, it suggests the closest color that passes." },
  { title: "Saved colors", content: "Save keeps the current color in this browser, so it's there next time." },
];

const KEY = "freetoolshed-color-tools";
const MAX_SAVED = 24;

type Tab = "palettes" | "image" | "contrast";

interface Saved {
  color: string;
  colors: string[];
}

function load(): Saved {
  const base: Saved = { color: "#2f6fdb", colors: [] };
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Saved> | null;
    const isHex = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/.test(value);
    return {
      color: isHex(data?.color) ? data.color : base.color,
      colors: Array.isArray(data?.colors) ? data.colors.filter(isHex).slice(0, MAX_SAVED) : [],
    };
  } catch {
    return base;
  }
}

export function ColorTools() {
  const [saved, setSaved] = useState(load);
  const [tab, setTab] = useState<Tab>("palettes");
  const color = parseColor(saved.color) as Rgb;
  const setColor = (next: Rgb) => setSaved((current) => ({ ...current, color: toHex(next) }));

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(saved));
      } catch {
        // Saved colors just won't be there next time.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [saved]);

  const isSaved = saved.colors.includes(saved.color);

  return (
    <>
      <Workspace className="grid lg:grid-cols-[24rem_minmax(0,1fr)]">
        <div className="space-y-5 border-b border-border p-4 sm:p-5 lg:border-r lg:border-b-0">
          <ColorPicker color={color} onChange={setColor} />
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Saved colors</h2>
              <div className="flex gap-1">
                {saved.colors.length > 0 && (
                  <ConfirmButton
                    variant="ghost"
                    size="sm"
                    title="Remove all saved colors?"
                    description="The current color stays."
                    confirmLabel="Remove all"
                    onConfirm={() => setSaved({ ...saved, colors: [] })}
                  >
                    Clear
                  </ConfirmButton>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSaved || saved.colors.length >= MAX_SAVED}
                  onClick={() => setSaved({ ...saved, colors: [...saved.colors, saved.color] })}
                >
                  <Plus /> {isSaved ? "Saved" : "Save"}
                </Button>
              </div>
            </div>
            {saved.colors.length === 0 ? (
              <p className="text-sm text-muted-foreground">Colors you save appear here.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {saved.colors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Use ${hex}`}
                    title={hex}
                    onClick={() => setSaved({ ...saved, color: hex })}
                    className="size-8 rounded-md border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="min-w-0 space-y-5 p-4 sm:p-5">
          <Segmented
            label="Color tool"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: "palettes", label: "Palettes" },
              { value: "image", label: "From an image" },
              { value: "contrast", label: "Contrast" },
            ]}
          />
          {/* Kept mounted, so an open image or a background color isn't lost. */}
          <div hidden={tab !== "palettes"}>
            <PalettePanel color={color} onPick={setColor} />
          </div>
          <div hidden={tab !== "image"}>
            <ImagePanel onPick={setColor} active={tab === "image"} />
          </div>
          <div hidden={tab !== "contrast"}>
            <ContrastPanel color={color} onChange={setColor} />
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

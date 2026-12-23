"use client";

import { useState, useSyncExternalStore } from "react";
import { Pipette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyButton } from "@/components/shared/copy-button";
import { formatHsl, formatOklch, formatRgb, hsvToRgb, parseColor, rgbToHsv, roundRgb, toHex, type Hsv, type Rgb } from "@/lib/color-tools/color";

interface EyeDropperWindow {
  EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
}

const noSubscribe = () => () => {};
const hasEyeDropper = () => "EyeDropper" in window;

interface ColorPickerProps {
  color: Rgb;
  onChange: (color: Rgb) => void;
}

export function ColorPicker({ color, onChange }: ColorPickerProps) {
  // Greys have no hue and black has no saturation, so remember the last ones.
  const [memory, setMemory] = useState<Hsv>(() => rgbToHsv(color));
  const canPick = useSyncExternalStore(noSubscribe, hasEyeDropper, () => false);
  const same = toHex(hsvToRgb(memory)) === toHex(color);
  const hsv = same ? memory : rgbToHsv(color);

  const change = (next: Partial<Hsv>) => {
    const merged = { ...hsv, ...next };
    setMemory(merged);
    onChange(roundRgb(hsvToRgb(merged)));
  };

  const fromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (value: number) => Math.min(100, Math.max(0, value * 100));
    change({ s: share((event.clientX - box.left) / box.width), v: 100 - share((event.clientY - box.top) / box.height) });
  };

  const pickFromScreen = async () => {
    const { EyeDropper } = window as unknown as EyeDropperWindow;
    if (!EyeDropper) return;
    try {
      const { sRGBHex } = await new EyeDropper().open();
      const picked = parseColor(sRGBHex);
      if (picked) onChange(picked);
    } catch {
      // Canceled with Escape.
    }
  };

  const hex = toHex(color);
  return (
    <div className="space-y-4">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s)}
        aria-valuetext={`Saturation ${Math.round(hsv.s)}%, brightness ${Math.round(hsv.v)}%`}
        className="relative h-48 cursor-crosshair touch-none rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
        style={{
          backgroundColor: `hsl(${hsv.h} 100% 50%)`,
          backgroundImage: "linear-gradient(to top, black, transparent), linear-gradient(to right, white, transparent)",
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          fromPointer(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
        }}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 10 : 1;
          const moves: Record<string, Partial<Hsv>> = {
            ArrowLeft: { s: Math.max(0, hsv.s - step) },
            ArrowRight: { s: Math.min(100, hsv.s + step) },
            ArrowUp: { v: Math.min(100, hsv.v + step) },
            ArrowDown: { v: Math.max(0, hsv.v - step) },
          };
          if (!moves[event.key]) return;
          event.preventDefault();
          change(moves[event.key]);
        }}
      >
        <span
          className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_black]"
          style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%`, backgroundColor: hex }}
        />
      </div>
      <input
        type="range"
        min={0}
        max={359}
        value={Math.round(hsv.h) % 360}
        onChange={(event) => change({ h: Number(event.target.value) })}
        aria-label="Hue"
        className="h-4 w-full cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/60 [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1.5px_black] [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1.5px_black]"
        style={{ backgroundImage: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
      />
      {canPick && (
        <Button variant="outline" className="w-full" onClick={pickFromScreen}>
          <Pipette /> Pick from the screen
        </Button>
      )}
      <div className="space-y-2">
        <ColorField label="HEX" value={hex} onChange={onChange} />
        <ColorField label="RGB" value={formatRgb(color)} onChange={onChange} />
        <ColorField label="HSL" value={formatHsl(color)} onChange={onChange} />
        <ColorField label="OKLCH" value={formatOklch(color)} onChange={onChange} />
      </div>
    </div>
  );
}

/** Shows a color in one format. Any format can be typed or pasted into any field. */
export function ColorField({ label, value, onChange, id }: { label: string; value: string; onChange: (color: Rgb) => void; id?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseColor(draft) === null;
  const fieldId = id ?? `color-${label.toLowerCase()}`;
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={fieldId} className="min-w-14 shrink-0 text-sm font-medium">
        {label}
      </label>
      <Input
        id={fieldId}
        value={draft ?? value}
        aria-invalid={invalid}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => {
          setDraft(event.target.value);
          const color = parseColor(event.target.value);
          if (color) onChange(roundRgb(color));
        }}
        onFocus={(event) => event.target.select()}
        onBlur={() => setDraft(null)}
        className="min-w-0 flex-1 font-mono md:text-[13px]"
      />
      <CopyButton iconOnly variant="ghost" size="icon" label={`Copy ${label}`} text={value} />
    </div>
  );
}

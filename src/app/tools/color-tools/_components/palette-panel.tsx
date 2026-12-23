"use client";

import { CopyButton } from "@/components/shared/copy-button";
import { contrast, HARMONIES, harmony, shades, toHex, type HarmonyId, type Rgb, type Swatch } from "@/lib/color-tools/color";

const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const WHITE: Rgb = { r: 255, g: 255, b: 255 };
export const readableOn = (color: Rgb) => (contrast(color, WHITE) >= contrast(color, BLACK) ? "#ffffff" : "#000000");

const asCss = (prefix: string, swatches: Swatch[]) =>
  swatches.map(({ name, color }, i) => `--${prefix}-${/^\d+$/.test(name) ? name : i + 1}: ${toHex(color)};`).join("\n");

export function PalettePanel({ color, onPick }: { color: Rgb; onPick: (color: Rgb) => void }) {
  return (
    <div className="space-y-6">
      <Palette title="Shades" swatches={shades(color)} prefix="color" current={color} onPick={onPick} />
      {(Object.keys(HARMONIES) as HarmonyId[]).map((id) => (
        <Palette key={id} title={HARMONIES[id].label} swatches={harmony(color, id)} prefix={id} current={color} onPick={onPick} />
      ))}
    </div>
  );
}

function Palette({
  title,
  swatches,
  prefix,
  current,
  onPick,
}: {
  title: string;
  swatches: Swatch[];
  prefix: string;
  current: Rgb;
  onPick: (color: Rgb) => void;
}) {
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <div className="flex gap-1">
          <CopyButton size="sm" variant="ghost" label="Copy HEX" text={swatches.map((swatch) => toHex(swatch.color)).join(", ")} />
          <CopyButton size="sm" variant="ghost" label="Copy CSS" text={asCss(prefix, swatches)} />
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-px overflow-hidden rounded-lg border border-border bg-border">
        {swatches.map(({ name, color }) => {
          const hex = toHex(color);
          return (
            <button
              key={name}
              type="button"
              aria-label={`Use ${hex}, ${name}`}
              aria-pressed={hex === toHex(current)}
              onClick={() => onPick(color)}
              className="flex h-20 flex-col items-center justify-end gap-0.5 pb-2 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:font-bold"
              style={{ backgroundColor: hex, color: readableOn(color) }}
            >
              <span>{name}</span>
              <span className="font-mono">{hex}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/shared/workspace";
import { COMPRESSOR_PRESETS, EQ_PRESETS, type Effect } from "@/lib/audio/effects";
import { cn } from "@/lib/utils";

const EFFECTS: { id: Effect["id"]; label: string; about: string }[] = [
  { id: "volume", label: "Volume", about: "Louder or quieter. Peaks above the limit are cut off, so use Normalize for the loudest clean level." },
  { id: "normalize", label: "Normalize", about: "Raises or lowers everything so the loudest moment reaches the level you set." },
  { id: "fadeIn", label: "Fade in", about: "Starts silent and rises to full volume. Select just the first seconds to fade only those." },
  { id: "fadeOut", label: "Fade out", about: "Falls from full volume to silence. Select just the last seconds to fade only those." },
  { id: "denoise", label: "Reduce noise", about: "Turns down steady background sound such as hiss, hum or a fan. Too much can make voices sound watery." },
  { id: "speed", label: "Speed", about: "Plays faster or slower, which changes the length." },
  { id: "eq", label: "Equalizer", about: "Raises or lowers part of the sound, from low bass to high treble." },
  { id: "compress", label: "Compress", about: "Evens out loud and quiet parts." },
  { id: "reverse", label: "Reverse", about: "Plays backwards." },
];

const presetItems = (presets: Record<string, { label: string }>) =>
  Object.entries(presets).map(([value, { label }]) => ({ value, label }));
const EQ_ITEMS = [...presetItems(EQ_PRESETS), { value: "custom", label: "Custom band" }];
const COMPRESSOR_ITEMS = presetItems(COMPRESSOR_PRESETS);

interface EffectsPanelProps {
  /** "the selection" or "the whole track". */
  target: string;
  busy: boolean;
  previewing: boolean;
  onPreview: (effect: Effect) => void;
  onStopPreview: () => void;
  onApply: (effect: Effect, label: string) => void;
}

export function EffectsPanel({ target, busy, previewing, onPreview, onStopPreview, onApply }: EffectsPanelProps) {
  const [id, setId] = useState<Effect["id"]>("volume");
  const [volume, setVolume] = useState(3);
  const [peak, setPeak] = useState(-1);
  const [strength, setStrength] = useState(60);
  const [rate, setRate] = useState(1.25);
  const [keepPitch, setKeepPitch] = useState(true);
  const [eq, setEq] = useState("voiceClarity");
  const [frequency, setFrequency] = useState(1000);
  const [gain, setGain] = useState(4);
  const [width, setWidth] = useState(1);
  const [compressor, setCompressor] = useState("voice");

  const chosen = EFFECTS.find((effect) => effect.id === id) ?? EFFECTS[0];

  const build = (): Effect => {
    switch (id) {
      case "volume":
        return { id, db: volume };
      case "normalize":
        return { id, db: peak };
      case "denoise":
        return { id, strength: strength / 100 };
      case "speed":
        return { id, rate, keepPitch };
      case "eq":
        return {
          id,
          bands: eq === "custom" ? [{ type: "peaking", frequency, gain, Q: width }] : EQ_PRESETS[eq].bands,
        };
      case "compress":
        return { id, settings: COMPRESSOR_PRESETS[compressor].settings };
      default:
        return { id };
    }
  };

  const db = (value: number) => `${value > 0 ? "+" : ""}${value} dB`;

  return (
    <section aria-labelledby="effects-heading" className="rounded-xl border border-border">
      <h2 id="effects-heading" className="px-4 pt-3 font-sans text-sm font-semibold">
        Effects on {target}
      </h2>
      <div className="flex flex-wrap gap-1 px-3 py-2" role="group" aria-label="Effect">
        {EFFECTS.map((effect) => (
          <button
            key={effect.id}
            type="button"
            aria-pressed={effect.id === id}
            onClick={() => {
              onStopPreview();
              setId(effect.id);
            }}
            className={cn(
              "rounded-md px-2.5 py-1 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              effect.id === id ? "bg-brand/12 text-brand" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {effect.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 border-t border-border p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{chosen.about}</p>
          {id === "volume" && (
            <Field label="Change" value={db(volume)}>
              <Slider aria-label="Volume change" min={-24} max={24} step={0.5} value={volume} onValueChange={setVolume} />
            </Field>
          )}
          {id === "normalize" && (
            <Field label="Loudest level" value={db(peak)} hint="-1 dB leaves a little room, which MP3 needs.">
              <Slider aria-label="Loudest level" min={-12} max={0} step={0.5} value={peak} onValueChange={setPeak} />
            </Field>
          )}
          {id === "denoise" && (
            <Field label="Strength" value={`${strength}%`}>
              <Slider aria-label="Noise reduction strength" min={10} max={100} step={5} value={strength} onValueChange={setStrength} />
            </Field>
          )}
          {id === "speed" && (
            <>
              <Field label="Speed" value={`${rate.toFixed(2)}×`}>
                <Slider aria-label="Speed" min={0.5} max={2} step={0.05} value={rate} onValueChange={(value) => setRate(Math.round(value * 100) / 100)} />
              </Field>
              <label className="flex items-center gap-3 text-sm font-medium">
                <Switch checked={keepPitch} onCheckedChange={setKeepPitch} />
                Keep the pitch
              </label>
            </>
          )}
          {id === "eq" && (
            <>
              <PresetSelect label="Preset" value={eq} onChange={setEq} items={EQ_ITEMS} />
              {eq === "custom" && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Frequency" value={`${frequency} Hz`}>
                    <Slider
                      aria-label="Frequency"
                      min={Math.log10(20)}
                      max={Math.log10(16000)}
                      step={0.01}
                      value={Math.log10(frequency)}
                      onValueChange={(value) => setFrequency(Number((10 ** value).toPrecision(2)))}
                    />
                  </Field>
                  <Field label="Change" value={db(gain)}>
                    <Slider aria-label="Band gain" min={-18} max={18} step={1} value={gain} onValueChange={setGain} />
                  </Field>
                  <Field label="Sharpness (Q)" value={width}>
                    <Slider aria-label="Band sharpness" min={0.2} max={10} step={0.1} value={width} onValueChange={(value) => setWidth(Math.round(value * 10) / 10)} />
                  </Field>
                </div>
              )}
            </>
          )}
          {id === "compress" && (
            <Segmented
              label="Compressor preset"
              value={compressor}
              onValueChange={setCompressor}
              options={COMPRESSOR_ITEMS}
            />
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={() => (previewing ? onStopPreview() : onPreview(build()))}>
            {previewing ? <Square /> : <Play />}
            {previewing ? "Stop" : "Preview"}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => onApply(build(), chosen.label)}>
            Apply {chosen.label.toLowerCase()}
          </Button>
        </div>
      </div>
    </section>
  );
}

function PresetSelect({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)} items={items}>
      <SelectTrigger aria-label={label} className="w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

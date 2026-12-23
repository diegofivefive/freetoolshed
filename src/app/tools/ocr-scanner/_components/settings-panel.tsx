"use client";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/shared/workspace";
import { DEFAULT_FILTERS, LANGUAGES } from "@/lib/ocr/constants";
import { filtersAreDefault } from "@/lib/ocr/image";
import type { ImageFilters, OcrLanguage, OcrPrefs } from "@/lib/ocr/types";

const LANGUAGE_ITEMS = (Object.keys(LANGUAGES) as OcrLanguage[]).map((value) => ({ value, label: LANGUAGES[value] }));
const SECOND_ITEMS: { value: OcrPrefs["secondLanguage"]; label: string }[] = [
  { value: "none", label: "Nothing else" },
  ...LANGUAGE_ITEMS,
];

function LanguageSelect<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T;
  items: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={(next) => next && onChange(next)} items={items}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function LanguageSettings({ prefs, onPrefs }: { prefs: OcrPrefs; onPrefs: (patch: Partial<OcrPrefs>) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <LanguageSelect
        label="Language"
        value={prefs.language}
        items={LANGUAGE_ITEMS}
        onChange={(language) => onPrefs({ language })}
      />
      <LanguageSelect
        label="Also contains"
        value={prefs.secondLanguage}
        items={SECOND_ITEMS.filter((item) => item.value !== prefs.language)}
        onChange={(secondLanguage) => onPrefs({ secondLanguage })}
      />
    </div>
  );
}

interface PictureSettingsProps {
  filters: ImageFilters;
  onFilters: (filters: ImageFilters) => void;
}

export function PictureSettings({ filters, onFilters }: PictureSettingsProps) {
  return (
    <details className="border-t border-border pt-4 text-sm">
      <summary className="cursor-pointer font-medium marker:text-brand">Improve a faint or uneven picture</summary>
      <div className="mt-3 space-y-4">
        <Field label="Brightness" value={`${filters.brightness}%`}>
          <Slider
            aria-label="Brightness"
            min={20}
            max={200}
            step={5}
            value={filters.brightness}
            onValueChange={(brightness) => onFilters({ ...filters, brightness })}
          />
        </Field>
        <Field label="Contrast" value={`${filters.contrast}%`}>
          <Slider
            aria-label="Contrast"
            min={20}
            max={200}
            step={5}
            value={filters.contrast}
            onValueChange={(contrast) => onFilters({ ...filters, contrast })}
          />
        </Field>
        <label className="flex items-center justify-between gap-3 font-medium">
          Black and white
          <Switch
            checked={filters.threshold > 0}
            onCheckedChange={(on) => onFilters({ ...filters, threshold: on ? 128 : 0 })}
          />
        </label>
        {filters.threshold > 0 && (
          <Field label="Everything darker than this turns black" value={filters.threshold}>
            <Slider
              aria-label="Black and white level"
              min={5}
              max={250}
              step={5}
              value={filters.threshold}
              onValueChange={(threshold) => onFilters({ ...filters, threshold })}
            />
          </Field>
        )}
        <Button variant="outline" size="sm" disabled={filtersAreDefault(filters)} onClick={() => onFilters(DEFAULT_FILTERS)}>
          Reset picture
        </Button>
      </div>
    </details>
  );
}

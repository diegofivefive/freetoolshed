"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { formatClock, parseClock } from "@/lib/media-toolkit/time";

/** A time to type. Applies on Enter or when leaving the field. */
export function TimeField({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const parsed = draft === null ? value : parseClock(draft);
  const bad = parsed === null || parsed > max + 0.01;
  const apply = () => {
    if (draft !== null && !bad && parsed !== null) onChange(Math.min(parsed, max));
    setDraft(null);
  };
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        className="tabular-nums"
        inputMode="decimal"
        value={draft ?? formatClock(value, 2)}
        aria-invalid={bad}
        title="Minutes and seconds, like 1:05.5, or seconds"
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={apply}
        onKeyDown={(e) => {
          if (e.key === "Enter") apply();
          if (e.key === "Escape") setDraft(null);
        }}
      />
    </div>
  );
}

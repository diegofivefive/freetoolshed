"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { formatTime, parseTime } from "@/lib/audio/view";

/** A time the visitor can type, such as 1:05.40. Takes effect on Enter or when leaving the field. */
export function TimeField({ label, value, onChange }: { label: string; value: number; onChange: (seconds: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const seconds = draft === null ? null : parseTime(draft);
    if (seconds !== null) onChange(seconds);
    setDraft(null);
  };
  return (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      {label}
      <Input
        value={draft ?? formatTime(value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key === "Escape") setDraft(null);
        }}
        aria-invalid={draft !== null && parseTime(draft) === null}
        className="h-7 w-22 tabular-nums text-foreground"
      />
    </label>
  );
}

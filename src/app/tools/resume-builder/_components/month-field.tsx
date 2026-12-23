"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { SelectInput } from "@/components/shared/document/fields";
import { MONTHS } from "@/lib/resume/format";

const OPTIONS = [
  { value: "none", label: "Month" },
  ...MONTHS.map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label })),
];

/** Month and year as "2024-03", or just "2024". Works the same in every browser. */
export function MonthField({
  id,
  label,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const labelId = useId();
  const [, year = "", month = ""] = /^(\d*)(?:-(\d{2}))?/.exec(value) ?? [];
  const change = (nextYear: string, nextMonth: string) => onChange(nextMonth ? `${nextYear}-${nextMonth}` : nextYear);
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-1.5 disabled:opacity-50">
      <legend id={labelId} className="text-sm leading-none font-medium">
        {label}
      </legend>
      <div className={disabled ? "pointer-events-none flex gap-1.5" : "flex gap-1.5"}>
        <SelectInput
          id={`${id}-month`}
          aria-label={`${label}, month`}
          className="flex-1"
          options={OPTIONS}
          value={month || "none"}
          onChange={(next) => change(year, next === "none" ? "" : next)}
        />
        <Input
          id={id}
          aria-label={`${label}, year`}
          inputMode="numeric"
          autoComplete="off"
          placeholder="Year"
          value={year}
          onChange={(event) => change(event.target.value.replace(/\D/g, "").slice(0, 4), month)}
          className="w-18 shrink-0 tabular-nums"
        />
      </div>
    </fieldset>
  );
}

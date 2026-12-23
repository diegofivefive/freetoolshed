"use client";

import { useMemo } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { CATEGORIES, getCategory } from "@/lib/unit-converter/categories";
import { matchesUnit } from "@/lib/unit-converter/parse";
import type { CategoryId, UnitDefinition } from "@/lib/unit-converter/types";

interface UnitPickerProps {
  label: string;
  value: UnitDefinition;
  category: CategoryId;
  onChange: (unit: UnitDefinition) => void;
}

/** Unit list with a search box. Lists the open category; a search looks through all of them. */
export function UnitPicker({ label, value, category, onChange }: UnitPickerProps) {
  const items = useMemo(
    () => [
      ...getCategory(category).units,
      ...CATEGORIES.filter((entry) => entry.id !== category).flatMap((entry) => entry.units),
    ],
    [category],
  );

  return (
    <Combobox.Root<UnitDefinition>
      items={items}
      value={value}
      onValueChange={(unit) => unit && onChange(unit)}
      itemToStringLabel={(unit) => unit.name}
      isItemEqualToValue={(a, b) => a.id === b.id}
      filter={(unit, query) => (query.trim() ? matchesUnit(unit, query) : unit.category === category)}
      autoHighlight
    >
      <Combobox.Trigger
        aria-label={`${label}: ${value.name}. Change unit`}
        className="flex h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 text-left outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      >
        <span className="min-w-0 flex-1 truncate font-medium">{value.name}</span>
        <span className="shrink-0 text-sm text-muted-foreground">{value.symbol}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} align="start" className="isolate z-50">
          <Combobox.Popup
            aria-label={`${label} unit`}
            className="flex max-h-[min(24rem,var(--available-height))] w-(--anchor-width) min-w-72 flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/10"
          >
            <div className="flex items-center gap-2 border-b border-border px-3">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <Combobox.Input
                placeholder="Search all units"
                aria-label="Search all units"
                className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
              />
            </div>
            <Combobox.Empty className="px-3 text-sm text-muted-foreground not-empty:py-3">
              No unit matches. Try a symbol, such as kg.
            </Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 empty:p-0">
              {(unit: UnitDefinition) => (
                <Combobox.Item
                  key={unit.id}
                  value={unit}
                  className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <span className="min-w-0 flex-1">
                    {unit.name}
                    {unit.category !== category && (
                      <span className="block text-xs text-muted-foreground">{getCategory(unit.category).label}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{unit.symbol}</span>
                  <span className="size-4 shrink-0">
                    <Combobox.ItemIndicator>
                      <Check className="size-4 text-brand" aria-hidden="true" />
                    </Combobox.ItemIndicator>
                  </span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

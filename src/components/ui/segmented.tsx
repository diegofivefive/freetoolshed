"use client"

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

interface SegmentedProps<T extends string> {
  /** Accessible name for the group. */
  label: string
  value: T
  onValueChange: (value: T) => void
  options: { value: T; label: ReactNode; title?: string; disabled?: boolean }[]
  className?: string
}

/** A small set of either/or choices shown side by side. Use Select for more than five. */
function Segmented<T extends string>({
  label,
  value,
  onValueChange,
  options,
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex flex-wrap gap-0.5 rounded-lg bg-secondary p-0.5", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.title}
          disabled={option.disabled}
          aria-pressed={option.value === value}
          onClick={() => onValueChange(option.value)}
          className="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm [&_svg]:size-4"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export { Segmented }

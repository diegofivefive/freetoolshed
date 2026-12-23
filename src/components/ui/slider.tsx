"use client"

import { Slider as SliderPrimitive } from "@base-ui/react/slider"

import { cn } from "@/lib/utils"

interface SliderProps extends Omit<SliderPrimitive.Root.Props<number>, "onValueChange" | "onValueCommitted"> {
  "aria-label": string
  onValueChange?: (value: number) => void
  /** Fires when the drag ends: use it for expensive work. */
  onValueCommitted?: (value: number) => void
}

/** Single-value slider. Always pass aria-label. */
function Slider({
  className,
  onValueChange,
  onValueCommitted,
  "aria-label": ariaLabel,
  ...props
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("w-full", className)}
      onValueChange={(value) => onValueChange?.(value)}
      onValueCommitted={(value) => onValueCommitted?.(value)}
      {...props}
    >
      <SliderPrimitive.Control className="flex h-6 w-full touch-none items-center select-none data-disabled:opacity-50">
        <SliderPrimitive.Track className="relative h-1.5 w-full rounded-full bg-input">
          <SliderPrimitive.Indicator className="rounded-full bg-brand" />
          <SliderPrimitive.Thumb
            aria-label={ariaLabel}
            className="size-4.5 rounded-full border-2 border-brand bg-card shadow-sm outline-none transition-shadow hover:ring-4 hover:ring-brand/15 has-focus-visible:ring-4 has-focus-visible:ring-ring/50"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }

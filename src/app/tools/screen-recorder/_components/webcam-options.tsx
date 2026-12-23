"use client";

import { Segmented } from "@/components/ui/segmented";
import { WEBCAM_SIZE_RATIO } from "@/lib/screen-recorder/constants";
import type { WebcamConfig, WebcamPosition, WebcamShape, WebcamSize } from "@/lib/screen-recorder/types";
import { cn } from "@/lib/utils";
import { LiveVideo } from "./live-video";

const POSITIONS: { value: WebcamPosition; label: string; className: string }[] = [
  { value: "top-left", label: "Top left", className: "top-[3%] left-[2%]" },
  { value: "top-right", label: "Top right", className: "top-[3%] right-[2%]" },
  { value: "bottom-left", label: "Bottom left", className: "bottom-[3%] left-[2%]" },
  { value: "bottom-right", label: "Bottom right", className: "bottom-[3%] right-[2%]" },
];

const SIZES: { value: WebcamSize; label: string }[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
];

const SHAPES: { value: WebcamShape; label: string }[] = [
  { value: "circle", label: "Circle" },
  { value: "square", label: "Square" },
];

interface WebcamOptionsProps {
  webcam: WebcamConfig;
  onChange: (patch: Partial<WebcamConfig>) => void;
}

/** Size and shape, plus the corner when there is no layout picture to click on. */
export function WebcamOptions({ webcam, onChange, withCorner = false }: WebcamOptionsProps & { withCorner?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {withCorner && (
        <Segmented
          label="Webcam corner"
          value={webcam.position}
          onValueChange={(position) => onChange({ position })}
          options={POSITIONS}
        />
      )}
      <Segmented label="Webcam size" value={webcam.size} onValueChange={(size) => onChange({ size })} options={SIZES} />
      <Segmented label="Webcam shape" value={webcam.shape} onValueChange={(shape) => onChange({ shape })} options={SHAPES} />
    </div>
  );
}

/** A to-scale screen: click a corner to move the bubble there. */
export function WebcamLayout({ webcam, onChange, stream }: WebcamOptionsProps & { stream: MediaStream | null }) {
  return (
    <div
      role="group"
      aria-label="Webcam corner"
      className="relative aspect-video w-full max-w-sm overflow-hidden rounded-lg border border-border bg-muted"
    >
      {POSITIONS.map((position) => {
        const active = position.value === webcam.position;
        return (
          <button
            key={position.value}
            type="button"
            aria-label={position.label}
            aria-pressed={active}
            title={position.label}
            onClick={() => onChange({ position: position.value })}
            className={cn(
              "absolute aspect-square overflow-hidden border-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              position.className,
              webcam.shape === "circle" ? "rounded-full" : "rounded-md",
              active ? "border-brand bg-brand/25" : "border-dashed border-input hover:border-brand",
            )}
            style={{ height: `${WEBCAM_SIZE_RATIO[webcam.size] * 100}%` }}
          >
            {active && stream && (
              <LiveVideo stream={stream} label="Your webcam" className="size-full object-cover" />
            )}
          </button>
        );
      })}
    </div>
  );
}

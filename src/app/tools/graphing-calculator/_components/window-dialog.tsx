"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field, Notice } from "@/components/shared/workspace";
import { evaluateExpression } from "@/lib/graphing-calculator/engine";
import type { Viewport } from "@/lib/graphing-calculator/types";

export interface WindowSettings {
  viewport: Viewport;
  tRange: [string, string];
  piAxis: boolean;
}

interface WindowDialogProps extends WindowSettings {
  onClose: () => void;
  onApply: (settings: WindowSettings) => void;
}

const short = (value: number) => String(Number(value.toPrecision(6)));

/** Mounted only while open, so its draft always starts from the current view. */
export function WindowDialog({ viewport, tRange, piAxis, onClose, onApply }: WindowDialogProps) {
  const [draft, setDraft] = useState({
    xMin: short(viewport.xMin),
    xMax: short(viewport.xMax),
    yMin: short(viewport.yMin),
    yMax: short(viewport.yMax),
    tMin: tRange[0],
    tMax: tRange[1],
  });
  const [usePi, setUsePi] = useState(piAxis);
  const [error, setError] = useState("");

  const field = (key: keyof typeof draft, label: string) => (
    <Field label={label} htmlFor={`window-${key}`}>
      <Input
        id={`window-${key}`}
        value={draft[key]}
        onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
        className="font-mono"
      />
    </Field>
  );

  const apply = () => {
    const read = (key: keyof typeof draft) => evaluateExpression(draft[key]);
    for (const [low, high, name] of [
      ["xMin", "xMax", "x"],
      ["yMin", "yMax", "y"],
      ["tMin", "tMax", "t and theta"],
    ] as const) {
      if (!Number.isFinite(read(low)) || !Number.isFinite(read(high))) {
        setError(`Enter numbers for ${name}, such as -10 or 2pi.`);
        return;
      }
      if (read(low) >= read(high)) {
        setError(`For ${name}, the first number has to be smaller than the second.`);
        return;
      }
    }
    // Untouched fields keep the exact view, not the rounded text.
    const keep = (key: keyof Viewport) => (draft[key] === short(viewport[key]) ? viewport[key] : read(key));
    onApply({
      viewport: { xMin: keep("xMin"), xMax: keep("xMax"), yMin: keep("yMin"), yMax: keep("yMax") },
      tRange: [draft.tMin, draft.tMax],
      piAxis: usePi,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Graph window</DialogTitle>
        <DialogDescription>Expressions such as 2pi work here too.</DialogDescription>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            {field("xMin", "x from")}
            {field("xMax", "x to")}
            {field("yMin", "y from")}
            {field("yMax", "y to")}
            {field("tMin", "t and theta from")}
            {field("tMax", "t and theta to")}
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <Switch checked={usePi} onCheckedChange={setUsePi} />
            Label the x-axis in multiples of π
          </label>
          {error && <Notice tone="error">{error}</Notice>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Apply</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

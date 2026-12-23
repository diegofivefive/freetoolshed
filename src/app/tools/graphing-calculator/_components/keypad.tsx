"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  BODY_ROWS,
  DPAD_DOWN,
  DPAD_LEFT,
  DPAD_RIGHT,
  DPAD_UP,
  ROW_1,
  ROW_2,
  ROW_3,
  ROW_4,
  type KeyAction,
  type KeyCommand,
  type KeyDef,
  type KeyTone,
} from "./keypad-keys";

const TONE: Record<KeyTone, string> = {
  fn: "bg-secondary text-foreground",
  body: "bg-foreground/85 text-background",
  num: "bg-card text-foreground border border-border",
  second: "bg-marigold text-marigold-foreground",
  alpha: "bg-emerald-700 text-white",
  enter: "bg-primary text-primary-foreground",
};

interface KeypadProps {
  onInsert: (text: string) => void;
  onCommand: (command: KeyCommand) => void;
}

/** A TI-84 style keypad. Keys with no use here stay in place but are off. */
export function Keypad({ onInsert, onCommand }: KeypadProps) {
  const [modifier, setModifier] = useState<"second" | "alpha" | null>(null);

  const run = (action: KeyAction | undefined) => {
    if (!action) return;
    if ("command" in action && (action.command === "second" || action.command === "alpha")) {
      setModifier(modifier === action.command ? null : action.command);
      return;
    }
    setModifier(null);
    if ("insert" in action) onInsert(action.insert);
    else onCommand(action.command);
  };

  const renderKey = (key: KeyDef) => {
    const isModifier = key.color === "second" || key.color === "alpha";
    const action =
      modifier === "second" && !isModifier
        ? key.secondAction
        : modifier === "alpha" && !isModifier
          ? key.alphaAction
          : key.action;
    const shown =
      modifier === "second" && key.secondLabel && !isModifier
        ? key.secondLabel
        : modifier === "alpha" && key.alphaLabel && !isModifier
          ? key.alphaLabel
          : key.label;
    return (
      <div key={key.id} className="min-w-0">
        <div className="flex h-4 justify-between gap-1 px-0.5 text-[0.7rem] leading-4 whitespace-nowrap" aria-hidden="true">
          <span className="text-amber-700 dark:text-amber-400">{!isModifier && key.secondLabel}</span>
          <span className="text-emerald-700 dark:text-emerald-400">{key.alphaLabel}</span>
        </div>
        <button
          type="button"
          disabled={!action}
          title={action ? undefined : "Not used in this calculator"}
          aria-pressed={isModifier ? modifier === key.color : undefined}
          // Keep the cursor in the field being typed in.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run(action)}
          className={cn(
            "flex h-8 w-full items-center justify-center rounded-md px-0.5 text-sm font-medium transition-[filter,transform] outline-none hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:opacity-35 aria-pressed:ring-3 aria-pressed:ring-ring/60",
            TONE[key.color],
          )}
        >
          {shown}
        </button>
      </div>
    );
  };

  return (
    <div role="group" aria-label="TI-84 style keypad" className="mx-auto max-w-sm space-y-1.5">
      <div className="grid grid-cols-5 gap-1.5">{ROW_1.map(renderKey)}</div>
      <div className="grid grid-cols-5 gap-1.5">
        {ROW_2.map((key, i) => (key ? renderKey(key) : <div key={`gap-${i}`} />))}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {ROW_3.map(renderKey)}
        <div className="col-span-2 grid grid-cols-3 items-end gap-1">
          {[DPAD_LEFT, DPAD_UP, DPAD_RIGHT].map(renderKey)}
        </div>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {ROW_4.map(renderKey)}
        {renderKey(DPAD_DOWN)}
      </div>
      {BODY_ROWS.map((row, i) => (
        <div key={i} className="grid grid-cols-5 gap-1.5">
          {row.map(renderKey)}
        </div>
      ))}
    </div>
  );
}

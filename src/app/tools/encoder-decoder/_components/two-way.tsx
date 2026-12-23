"use client";

import type { ReactNode } from "react";
import { CopyButton } from "@/components/shared/copy-button";
import { Notice } from "@/components/shared/workspace";
import { CodeArea } from "../../_text/code-area";

/** The text the visitor typed last, and in which box. The other box is worked out from it. */
export interface TwoWayState {
  side: "plain" | "coded";
  text: string;
}

export const EMPTY_STATE: TwoWayState = { side: "plain", text: "" };

export type Converted = { text: string; error?: undefined } | { text?: undefined; error: Error };

export function convert(work: () => string): Converted {
  try {
    return { text: work() };
  } catch (error) {
    return { error: error instanceof Error ? error : new Error("This couldn't be converted.") };
  }
}

export function TwoWay({
  state,
  onChange,
  converted,
  codedLabel,
  placeholder,
  options,
  problemAction,
}: {
  state: TwoWayState;
  onChange: (state: TwoWayState) => void;
  converted: Converted;
  codedLabel: string;
  placeholder: string;
  options?: ReactNode;
  /** Shown in the error message, e.g. a button to save binary data. */
  problemAction?: ReactNode;
}) {
  const box = (side: TwoWayState["side"], label: string, hint: string) => {
    const own = state.side === side;
    const value = own ? state.text : (converted.text ?? "");
    return (
      <div className="flex min-w-0 flex-col">
        <div className="flex min-h-11 items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <span className="text-sm font-medium">{label}</span>
          <CopyButton size="sm" variant="ghost" text={value} disabled={!value} />
        </div>
        <CodeArea
          label={label}
          placeholder={hint}
          value={value}
          onValueChange={(text) => onChange({ side, text })}
          aria-invalid={own && converted.error !== undefined}
          boxClassName="h-44 md:h-80"
          className="break-all"
        />
      </div>
    );
  };

  return (
    <>
      {options && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border px-3 py-2.5">{options}</div>
      )}
      <div className="grid divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
        {box("plain", "Text", "Type text to encode.")}
        {box("coded", codedLabel, placeholder)}
      </div>
      {converted.error && (
        <div className="border-t border-border p-3">
          <Notice tone="error" action={problemAction}>
            {converted.error.message}
          </Notice>
        </div>
      )}
    </>
  );
}

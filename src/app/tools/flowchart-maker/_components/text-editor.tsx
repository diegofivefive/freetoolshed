"use client";

import { useEffect, useRef, useState } from "react";
import { FONT_FAMILY } from "@/lib/flowchart/constants";
import type { Box } from "@/lib/flowchart/geometry";

interface TextEditorProps {
  /** On-screen position within the canvas. */
  box: Box;
  text: string;
  fontSize: number;
  bold: boolean;
  align: "left" | "center" | "right";
  label: string;
  onDone: (text: string | null) => void;
}

/** Edits the text of a shape or line in place. Enter or clicking elsewhere keeps it, Escape doesn't. */
export function TextEditor({ box, text, fontSize, bold, align, label, onDone }: TextEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(text);
  const finished = useRef(false);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.select();
  }, []);

  const finish = (result: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(result);
  };

  // Phones zoom the page when a field's text is smaller than 16 pixels, so scale it down visually instead.
  const scale = fontSize < 16 ? fontSize / 16 : 1;
  const lines = value.split("\n").length;
  const height = Math.max(box.height, lines * fontSize * 1.3 + 8);

  return (
    <textarea
      ref={ref}
      aria-label={label}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(value)}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") finish(null);
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          finish(value);
        }
      }}
      className="absolute z-10 resize-none overflow-hidden rounded border-2 border-brand bg-card p-1 text-foreground shadow-md outline-none"
      style={{
        left: box.x,
        top: box.y + box.height / 2 - height / 2,
        width: box.width / scale,
        height: height / scale,
        transform: scale < 1 ? `scale(${scale})` : undefined,
        transformOrigin: "0 0",
        fontFamily: FONT_FAMILY,
        fontSize: fontSize / scale,
        lineHeight: 1.3,
        fontWeight: bold ? "bold" : "normal",
        textAlign: align,
      }}
    />
  );
}

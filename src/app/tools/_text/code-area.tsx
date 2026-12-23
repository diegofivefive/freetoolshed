"use client";

import { useRef, useState, type ComponentProps, type Ref } from "react";
import { cn } from "@/lib/utils";

interface CodeAreaProps extends Omit<ComponentProps<"textarea">, "value" | "onChange" | "ref" | "wrap"> {
  /** Accessible name. */
  label: string;
  value: string;
  onValueChange?: (value: string) => void;
  /** Number the lines. Long lines then scroll sideways instead of wrapping. */
  lineNumbers?: boolean;
  /** Called when a file is dropped on the box. */
  onFile?: (file: File) => void;
  textareaRef?: Ref<HTMLTextAreaElement>;
  /** Classes for the outer box; set the height here. */
  boxClassName?: string;
}

/** Borderless editing surface that fills its box. */
export function CodeArea({
  label,
  value,
  onValueChange,
  lineNumbers = false,
  onFile,
  textareaRef,
  boxClassName,
  className,
  onScroll,
  ...props
}: CodeAreaProps) {
  const gutter = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  let numbers = "";
  if (lineNumbers) {
    let count = 1;
    for (let i = value.indexOf("\n"); i !== -1; i = value.indexOf("\n", i + 1)) count++;
    const list = new Array<number>(count);
    for (let i = 0; i < count; i++) list[i] = i + 1;
    numbers = list.join("\n");
  }

  return (
    <div
      className={cn(
        "relative flex h-96 min-w-0 focus-within:ring-2 focus-within:ring-ring/50 focus-within:ring-inset",
        dragging && "bg-brand/10",
        boxClassName,
      )}
      onDragOver={(event) => {
        if (!onFile || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (!onFile || !file) return;
        event.preventDefault();
        onFile(file);
      }}
    >
      {lineNumbers && (
        <div
          ref={gutter}
          aria-hidden="true"
          className="shrink-0 overflow-hidden border-r border-border bg-muted/40 px-2 text-right font-mono text-xs leading-5 whitespace-pre text-muted-foreground select-none"
        >
          <div className="pt-3 pb-10">{numbers}</div>
        </div>
      )}
      <textarea
        ref={textareaRef}
        aria-label={label}
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap={lineNumbers ? "off" : "soft"}
        onChange={(event) => onValueChange?.(event.target.value)}
        onScroll={(event) => {
          if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop;
          onScroll?.(event);
        }}
        className={cn(
          "h-full w-full min-w-0 flex-1 resize-none bg-transparent p-3 font-mono text-base outline-none placeholder:text-muted-foreground md:text-sm",
          lineNumbers && "text-xs leading-5 whitespace-pre md:text-xs md:leading-5",
          className,
        )}
        {...props}
      />
    </div>
  );
}

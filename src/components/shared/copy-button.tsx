"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Check, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CopyButtonProps extends Omit<ComponentProps<typeof Button>, "onClick" | "children"> {
  /** Text to copy, or a function for text that is costly to build. */
  text: string | (() => string);
  label?: string;
  iconOnly?: boolean;
}

export function CopyButton({
  text,
  label = "Copy",
  iconOnly = false,
  variant = "outline",
  size,
  ...props
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === "function" ? text() : text);
      setState("copied");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };

  const Icon = state === "copied" ? Check : state === "failed" ? X : Copy;
  const message = state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : label;
  return (
    <Button
      type="button"
      variant={variant}
      size={size ?? (iconOnly ? "icon" : "default")}
      onClick={copy}
      aria-label={iconOnly ? message : undefined}
      title={iconOnly ? label : undefined}
      {...props}
    >
      <Icon className="size-4" />
      {!iconOnly && <span aria-live="polite">{message}</span>}
    </Button>
  );
}

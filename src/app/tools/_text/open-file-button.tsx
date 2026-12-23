"use client";

import { useRef, type ComponentProps } from "react";
import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A button that opens the file picker and hands over one file. */
export function OpenFileButton({
  accept,
  onFile,
  children = "Open file",
  inputLabel = "Open a file",
  variant = "outline",
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick"> & {
  accept?: string;
  onFile: (file: File) => void;
  inputLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" variant={variant} {...props} onClick={() => input.current?.click()}>
        <FolderOpen aria-hidden="true" />
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        aria-label={inputLabel}
        tabIndex={-1}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

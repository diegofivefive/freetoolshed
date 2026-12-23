"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/shared/workspace";

/**
 * Shrink the picture and turn any format the browser can open into PNG or JPEG,
 * which is what a PDF can hold.
 */
async function prepareImage(file: File, maxSide: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // An SVG without a size reports 0.
    const width = image.naturalWidth || 600;
    const height = image.naturalHeight || 600;
    const isVector = file.type === "image/svg+xml";
    const scale = isVector ? maxSide / Math.max(width, height) : Math.min(1, maxSide / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return file.type === "image/jpeg" ? canvas.toDataURL("image/jpeg", 0.9) : canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ImageField({
  label,
  hint,
  value,
  onChange,
  maxSide = 800,
}: {
  label: string;
  hint?: string;
  value: string | null;
  onChange: (value: string | null) => void;
  maxSide?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      onChange(await prepareImage(file, maxSide));
      setError(false);
    } catch {
      setError(true);
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
        className="hidden"
        aria-label={label}
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div
        className="flex flex-wrap items-center gap-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void pick(e.dataTransfer.files[0]);
        }}
      >
        {value && (
          // White behind it, as on paper.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} className="h-14 max-w-32 rounded-md border border-border bg-white object-contain p-1" />
        )}
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
          <ImagePlus />
          {value ? `Replace ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
        </Button>
        {value && (
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
        {!value && hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {error && <Notice tone="error">That picture could not be opened. Try a PNG or JPEG.</Notice>}
    </div>
  );
}

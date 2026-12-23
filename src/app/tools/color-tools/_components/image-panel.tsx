"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/shared/file-upload";
import { Notice } from "@/components/shared/workspace";
import { dominantColors, toHex, type Rgb } from "@/lib/color-tools/color";
import { decodeImage } from "@/lib/image-resizer/image";

/** Large photos are drawn at this size. Colors are still taken from real image data. */
const MAX_SIDE = 1600;
const LOUPE = 11;

interface Spot {
  x: number;
  y: number;
  left: number;
  top: number;
  color: Rgb;
}

export function ImagePanel({ onPick, active }: { onPick: (color: Rgb) => void; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<{ canvas: HTMLCanvasElement; name: string; colors: Rgb[] } | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [error, setError] = useState("");

  const open = async ([file]: File[]) => {
    if (!file) return;
    setError("");
    try {
      const { image, width, height, release } = await decodeImage(file);
      const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("no canvas");
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      release();
      const small = document.createElement("canvas");
      small.width = Math.min(160, canvas.width);
      small.height = Math.max(1, Math.round((small.width * canvas.height) / canvas.width));
      const smallCtx = small.getContext("2d", { willReadFrequently: true });
      smallCtx?.drawImage(canvas, 0, 0, small.width, small.height);
      const data = smallCtx?.getImageData(0, 0, small.width, small.height).data;
      setSource({ canvas, name: file.name, colors: data ? dominantColors(data, 8) : [] });
      setSpot(null);
    } catch {
      setError("This browser can't open this image. Save it as JPEG or PNG first.");
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    canvas.width = source.canvas.width;
    canvas.height = source.canvas.height;
    canvas.getContext("2d")?.drawImage(source.canvas, 0, 0);
  }, [source]);

  useEffect(() => {
    const ctx = loupeRef.current?.getContext("2d");
    if (!ctx || !spot || !source) return;
    const half = Math.floor(LOUPE / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 110, 110);
    ctx.drawImage(source.canvas, spot.x - half, spot.y - half, LOUPE, LOUPE, 0, 0, 110, 110);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.strokeRect(50, 50, 10, 10);
    ctx.strokeStyle = "black";
    ctx.lineWidth = 1;
    ctx.strokeRect(48.5, 48.5, 13, 13);
  }, [spot, source]);

  const look = (x: number, y: number): Spot | null => {
    const canvas = canvasRef.current;
    if (!source || !canvas) return null;
    const px = Math.min(source.canvas.width - 1, Math.max(0, x));
    const py = Math.min(source.canvas.height - 1, Math.max(0, y));
    const data = source.canvas.getContext("2d")?.getImageData(px, py, 1, 1).data;
    if (!data) return null;
    return {
      x: px,
      y: py,
      left: ((px + 0.5) / source.canvas.width) * canvas.clientWidth,
      top: ((py + 0.5) / source.canvas.height) * canvas.clientHeight,
      color: { r: data[0], g: data[1], b: data[2] },
    };
  };
  const fromPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return look(
      Math.floor(((event.clientX - box.left) / box.width) * event.currentTarget.width),
      Math.floor(((event.clientY - box.top) / box.height) * event.currentTarget.height),
    );
  };

  if (!source) {
    return (
      <div className="space-y-4">
        <FileUpload accept="image/*" paste={active} maxSizeMB={100} onFiles={open} title="Drop an image here, or choose a file" hint="Then click anywhere on it to take that color." />
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {source.colors.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Main colors</h2>
          <div className="flex flex-wrap gap-2">
            {source.colors.map((color) => {
              const hex = toHex(color);
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onPick(color)}
                  aria-label={`Use ${hex}`}
                  className="flex items-center gap-2 rounded-lg border border-border py-1 pr-2.5 pl-1 font-mono text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="size-7 rounded-md border border-border" style={{ backgroundColor: hex }} />
                  {hex}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="relative w-fit max-w-full">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="application"
          aria-label="Image. Click to take a color, or move with the arrow keys and press Enter."
          className="block max-h-[36rem] max-w-full cursor-crosshair rounded-lg border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
          onPointerMove={(event) => setSpot(fromPointer(event))}
          onPointerLeave={() => setSpot(null)}
          onPointerDown={(event) => {
            const at = fromPointer(event);
            setSpot(at);
            if (at) onPick(at.color);
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 20 : 1;
            const from = spot ?? look(Math.floor(source.canvas.width / 2), Math.floor(source.canvas.height / 2));
            const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[event.key];
            if (!from) return;
            if (arrow) setSpot(look(from.x + arrow[0] * step, from.y + arrow[1] * step));
            else if (event.key === "Enter" || event.key === " ") onPick(from.color);
            else return;
            event.preventDefault();
          }}
        />
        {spot && (
          <div
            className="pointer-events-none absolute z-10 overflow-hidden rounded-lg border border-border bg-popover shadow-lg"
            style={{
              left: spot.left,
              top: spot.top,
              transform: `translate(${spot.x > source.canvas.width / 2 ? "calc(-100% - 16px)" : "16px"}, ${spot.y > source.canvas.height / 2 ? "calc(-100% - 16px)" : "16px"})`,
            }}
          >
            <canvas ref={loupeRef} width={110} height={110} className="block" aria-hidden="true" />
            <p className="flex items-center gap-1.5 px-2 py-1 font-mono text-xs">
              <span className="size-3.5 rounded-sm border border-border" style={{ backgroundColor: toHex(spot.color) }} />
              {toHex(spot.color)}
            </p>
          </div>
        )}
      </div>
      <Button variant="outline" onClick={() => setSource(null)}>
        Use another image
      </Button>
    </div>
  );
}

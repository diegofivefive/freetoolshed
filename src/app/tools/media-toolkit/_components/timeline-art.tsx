"use client";

import { memo, useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import type { Peaks } from "./waveform-data";

export interface View {
  start: number;
  end: number;
}

/** Match the canvas to its box and the screen's pixel density, then draw. Redraws on resize. */
function useCanvas(draw: (canvas: HTMLCanvasElement, width: number, height: number, scale: number) => void | (() => void)) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let stop: void | (() => void);
    const paint = () => {
      stop?.();
      const scale = window.devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      if (width < 1) return;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      stop = draw(canvas, canvas.width, canvas.height, scale);
    };
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      stop?.();
    };
  }, [draw]);
  return ref;
}

export const Waveform = memo(function Waveform({ peaks, start, end }: { peaks: Peaks } & View) {
  // The bar color comes from CSS, so a theme change has to repaint.
  const { resolvedTheme } = useTheme();
  return <WaveformCanvas key={resolvedTheme} peaks={peaks} start={start} end={end} />;
});

function WaveformCanvas({ peaks, start, end }: { peaks: Peaks } & View) {
  const ref = useCanvas((canvas, width, height, scale) => {
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = getComputedStyle(canvas).color;
    const step = 3 * scale;
    const perPixel = ((end - start) * peaks.perSecond) / width;
    for (let x = 0; x < width; x += step) {
      const from = Math.floor(start * peaks.perSecond + x * perPixel);
      const to = Math.max(from + 1, Math.floor(start * peaks.perSecond + (x + step) * perPixel));
      let level = 0;
      for (let i = from; i < to && i < peaks.data.length; i++) level = Math.max(level, peaks.data[i]);
      const bar = Math.max(scale, level * height * 0.9);
      context.fillRect(x, (height - bar) / 2, 2 * scale, bar);
    }
  });
  return <canvas ref={ref} className="size-full text-brand" aria-hidden="true" />;
}

/** Frames of the video spread along the timeline. */
export const Filmstrip = memo(function Filmstrip({ url, start, end }: { url: string } & View) {
  const ref = useCanvas((canvas, width, height) => {
    let stopped = false;
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    const next = (event: string) =>
      new Promise<void>((resolve, reject) => {
        video.addEventListener(event, () => resolve(), { once: true });
        video.addEventListener("error", () => reject(new Error("unplayable")), { once: true });
      });
    const paint = async () => {
      const ready = next("loadeddata");
      video.src = url;
      await ready;
      const context = canvas.getContext("2d");
      if (!context || !video.videoWidth) return;
      const wide = Math.max(24, (height * video.videoWidth) / video.videoHeight);
      const count = Math.ceil(width / wide);
      for (let i = 0; i < count && !stopped; i++) {
        const done = next("seeked");
        video.currentTime = Math.min(start + (((i + 0.5) * wide) / width) * (end - start), Math.max(0, end - 0.05));
        await done;
        if (!stopped) context.drawImage(video, i * wide, 0, wide, height);
      }
    };
    // Wait a moment, so zooming and resizing don't start a new strip at every step.
    const timer = setTimeout(() => paint().catch(() => {}), 150);
    return () => {
      stopped = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
    };
  });
  return <canvas ref={ref} className="size-full" aria-hidden="true" />;
});

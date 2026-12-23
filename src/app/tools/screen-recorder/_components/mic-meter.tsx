"use client";

import { useEffect, useRef } from "react";
import { createLevelMeter } from "@/lib/screen-recorder/level-meter";

/** Live loudness bar for a microphone stream. */
export function MicMeter({ stream, muted = false }: { stream: MediaStream; muted?: boolean }) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stream.getAudioTracks().length === 0) return;
    const meter = createLevelMeter(stream);
    let shown = 0;
    let frame = 0;
    const draw = () => {
      shown = Math.max(meter.read(), shown * 0.92);
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown.toFixed(3)})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      meter.stop();
    };
  }, [stream]);

  return (
    <div
      role="img"
      aria-label={muted ? "Microphone muted" : "Microphone level"}
      className="h-2 w-full overflow-hidden rounded-full bg-secondary"
    >
      <div
        ref={barRef}
        data-testid="mic-level"
        className={`h-full origin-left rounded-full ${muted ? "bg-muted-foreground" : "bg-emerald-500"}`}
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

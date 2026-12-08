"use client";

import { useRef, useState } from "react";
import { ExternalLink, Maximize2, Play } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

interface SimulatorEmbedProps {
  /** Tool slug; the simulator is served from /embeds/<slug>.html. */
  slug: string;
  /** Accessible title for the iframe. */
  title: string;
  /** Short line shown in the toolbar. */
  note?: string;
  /**
   * For a large simulator: show a start screen and load nothing until the
   * visitor presses its button (or Full screen).
   */
  start?: {
    /** Button text, e.g. "Start the solar system". */
    label: string;
    /** Line under the button, e.g. the download size. */
    detail: string;
    /** Optional preview image from /public, shown behind the button. */
    image?: string;
  };
}

/**
 * Frame for a standalone HTML simulator built by scripts/build-sims.mjs from
 * src/app/tools/<slug>/_sim/. Adds a toolbar with full screen and new-tab
 * buttons. The frame fills the screen height below the site nav and toolbar.
 */
export function SimulatorEmbed({
  slug,
  title,
  note = "Runs entirely in your browser. Best on a desktop.",
  start,
}: SimulatorEmbedProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(!start);
  const src = `/embeds/${slug}.html`;

  const goFullscreen = () => {
    // Before the simulator has started, full screen the box and start it there;
    // the iframe then fills the box.
    if (!started) {
      setStarted(true);
      void boxRef.current?.requestFullscreen?.();
      return;
    }
    void frameRef.current?.requestFullscreen?.();
  };

  return (
    <div
      ref={boxRef}
      className="scroll-mt-16 overflow-hidden rounded-lg border border-border bg-black [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen>iframe]:h-auto [&:fullscreen>iframe]:flex-1 [&:fullscreen>iframe]:max-h-none"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
        <p className="text-sm text-muted-foreground">{note}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={goFullscreen}>
            <Maximize2 />
            Full screen
          </Button>
          <a
            href={src}
            target="_blank"
            rel="noopener"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink />
            Open in new tab
          </a>
        </div>
      </div>
      {started ? (
        <iframe
          ref={frameRef}
          src={src}
          title={title}
          allow="fullscreen"
          allowFullScreen
          className="block h-[calc(100dvh-7rem)] min-h-[520px] max-h-[1100px] w-full border-0"
        />
      ) : (
        <div className="relative flex h-[calc(100dvh-7rem)] min-h-[520px] max-h-[1100px] w-full items-center justify-center overflow-hidden">
          {start?.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={start.image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-60"
            />
          )}
          <div className="relative flex flex-col items-center gap-3 rounded-xl bg-black/60 px-8 py-6 text-center backdrop-blur-sm">
            <Button
              size="lg"
              className="h-11 px-5 text-base"
              onClick={() => {
                setStarted(true);
                boxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <Play />
              {start?.label}
            </Button>
            <p className="max-w-xs text-sm text-white/80">{start?.detail}</p>
          </div>
        </div>
      )}
    </div>
  );
}

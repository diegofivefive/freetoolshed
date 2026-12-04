"use client";

import { useRef } from "react";
import { ExternalLink, Maximize2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

interface SimulatorEmbedProps {
  /** Tool slug; the simulator is served from /embeds/<slug>.html. */
  slug: string;
  /** Accessible title for the iframe. */
  title: string;
  /** Short line shown in the toolbar. */
  note?: string;
}

/**
 * Frame for a standalone HTML simulator built by scripts/build-sims.mjs from
 * src/app/tools/<slug>/_sim/. Adds a toolbar with full screen and new-tab
 * buttons.
 */
export function SimulatorEmbed({
  slug,
  title,
  note = "Runs entirely in your browser. Best on a desktop.",
}: SimulatorEmbedProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const src = `/embeds/${slug}.html`;

  const goFullscreen = () => {
    void frameRef.current?.requestFullscreen?.();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-black">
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
      <iframe
        ref={frameRef}
        src={src}
        title={title}
        allow="fullscreen"
        allowFullScreen
        className="block h-[min(80vh,760px)] min-h-[560px] w-full border-0"
      />
    </div>
  );
}

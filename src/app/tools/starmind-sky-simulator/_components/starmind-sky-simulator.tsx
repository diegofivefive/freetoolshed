"use client";

import { useRef } from "react";
import { ExternalLink, Maximize2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const EMBED_SRC = "/embeds/starmind-sky-simulator.html";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Getting Started",
    content:
      "The simulator opens on a dark-sky site in the Nebraska Sandhills at dusk in December 2040, with all 1,000,000 Starmind satellites deployed.",
    steps: [
      "Drag the sky to look around; scroll to zoom",
      "Click any moving light to identify it",
      "Press Space to pause or resume time",
    ],
  },
  {
    title: "Satellite Count & Timeline",
    content:
      "Follow the deployment timeline (anchored to the FCC's 2035 and 2040 milestones) or switch to Manual count and slide from 0 to 1,000,000 satellites.",
    steps: [
      "Drag the timeline at the bottom to change the year",
      "Use the quick buttons: today, Starlink-sized, 100k, 1M",
    ],
  },
  {
    title: "Brightness",
    content:
      "The default assumes ISS-like surfaces on a Starmind-sized satellite. Use the brightness slider to explore dimmer (mitigated) or brighter cases, from 2.5× brighter to 600× dimmer than the ISS.",
  },
  {
    title: "Location & Time",
    content:
      "Pick a preset, type coordinates, or click a spot on the spinning globe, which also shows the orbit shells. Use Dusk, Midnight and Dawn to jump through the night, or speed time up to 3600×.",
  },
  {
    title: "Sky & Horizon",
    content:
      "Choose a horizon (prairie, forest, suburb, city, mountains, desert, ocean) and set light pollution on the Bortle scale. Brighter skies hide faint stars and satellites.",
  },
  {
    title: "Views & Extras",
    content:
      "Switch between normal, fisheye and whole-sky views. Turn on long-exposure trails, constellation lines, or a tint that separates satellites from stars.",
  },
  {
    title: "Reading the Numbers",
    content:
      "The stats panel compares naked-eye satellites with natural stars, shows the brightest satellite's magnitude, and the combined satellite light as a fraction of a full Moon. Lower magnitude means brighter.",
  },
];

export function StarmindSkySimulator() {
  const frameRef = useRef<HTMLIFrameElement>(null);

  const goFullscreen = () => {
    void frameRef.current?.requestFullscreen?.();
  };

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border bg-black">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
          <p className="text-sm text-muted-foreground">
            Runs entirely in your browser (WebGL 2). Best on a desktop.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={goFullscreen}>
              <Maximize2 />
              Full screen
            </Button>
            <a
              href={EMBED_SRC}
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
          src={EMBED_SRC}
          title="Starmind night sky simulator"
          allow="fullscreen"
          allowFullScreen
          className="block h-[min(80vh,760px)] min-h-[560px] w-full border-0"
        />
      </div>
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} />
    </>
  );
}

"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Reading the Map",
    content:
      "The orange line is the whole loop, ridden counter-clockwise from El Dorado, Kansas. Each circle is an overnight town, and the diamond is the start and finish.",
    steps: [
      "Click any part of the route, or any day in the list, to highlight that day in green.",
      "Use the region buttons above the map to show one part of the country; the rest of the loop fades out.",
      "Use Full screen or Open in new tab for a bigger map.",
    ],
  },
  {
    title: "The Day List",
    content:
      "Each day shows its start and end towns, its signature road (if it has one), the main roads used, the distance and the moving time. Rest or weather days sit between the days they follow.",
    steps: [
      "Click a day to see it on the map, or use the up and down arrow keys to step through the days.",
      "Moving time leaves out stops: add 1.5 to 2 hours a day for fuel, food and photos.",
    ],
  },
  {
    title: "Taking It With You",
    content:
      "The GPX files below the map carry the same route: an exact track for each day, a lighter version for phone apps, and trips built for the Garmin zūmo XT.",
  },
];

export function Usa48Loop() {
  return (
    <>
      <SimulatorEmbed
        slug="usa-48-state-motorcycle-loop"
        title="48-State Motorcycle Loop route map"
        note="Interactive route map. Runs in your browser, works offline once loaded."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "The Map and Timeline",
    content:
      "The map opens on growth or decline in 2024: blue countries are growing, orange ones are shrinking. Pick another measure from \"Map shows\" at the top.",
    steps: [
      "Press Play, or drag the timeline, to move from 1950 to 2100. Years after 2023 are the UN's projection.",
      "Hover over (or tap) a country to see its numbers, and click it to open it in the panel.",
      "Switch between the flat map and the globe at the top right. Scroll or pinch to zoom, and drag to move the map or turn the globe.",
      "The line under the timeline always shows the world total, with your scenario next to it when you've changed something.",
    ],
  },
  {
    title: "Countries and Regions",
    content:
      "The panel shows the place you've selected: the world, a region such as Africa, a subregion such as Western Africa, or one country.",
    steps: [
      "Type in \"Find a country or region\", or click a country on the map.",
      "Use the path at the top of the panel (World › Asia › Eastern Asia › Japan) to step back out to a region.",
      "The chart shows population from 1950 to 2100, with the UN's projection and its 95% range shaded.",
      "The pyramid shows how many men and women there are at each age in the year you're looking at.",
    ],
  },
  {
    title: "What If…",
    content:
      "Every switch starts on the UN's assumption. A change applies to the place in the panel: one country, every country in a region, or the whole world. The map, chart and pyramid update straight away, with the UN's projection kept alongside for comparison.",
    steps: [
      "Children per woman: follow the UN, nudge it up or down, hold it at today's level, set exactly replacement level, or pick a number to reach by 2050.",
      "Life expectancy: add or take away years by 2050, or freeze it at today's level.",
      "Migration: 0% means closed borders, 100% is the UN's expected flow, 200% doubles it.",
      "Show momentum: replacement-level fertility, no migration and no more gains in life expectancy, to show how young countries keep growing for decades anyway.",
      "More variables: mothers having children later, a natural boys-to-girls ratio at birth, and one-off events (a pandemic, a baby boom or bust).",
      "A country's own change wins over its region's, and a region's over the world's. Your changes are listed at the bottom of the panel; remove any with ×, or press Reset to UN projection.",
    ],
  },
  {
    title: "Religion View",
    content:
      "Press Religion at the top to see Pew Research Center's projection of each country's religious makeup from 2020 to 2070. Color the map by the largest group or by one group's share, and select a country or region to see how its makeup changes and why: age and births, people switching religion, and migration. Pew's own what-if comparisons show how much each of these matters.",
  },
];

export function WorldPopulation() {
  return (
    <>
      <SimulatorEmbed
        slug="world-population"
        title="World Population Simulator"
        note="Runs entirely in your browser (about 1.5 MB to download). Best on a desktop or tablet."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "The Map and Timeline",
    content:
      "The map opens on growth or decline this year: blue countries are growing, brown ones are shrinking. Pick another measure from \"Map shows\" at the top, or another subject from the tabs: Population, Religion, and Race & ethnicity.",
    steps: [
      "Press Play, or drag the timeline, to move from 1950 to 2100. Years after 2023 are the UN's projection.",
      "Hover over (or tap) a country to see its numbers, and click it to open it in the panel.",
      "Switch between the flat map and the globe at the top right. Drag to move the map or turn the globe. Zoom with + and −, by pinching, or with Ctrl (⌘ on a Mac) and scroll. Dots are places too small to draw.",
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
      "The pyramid shows how many men and women there are at each age in the year you're looking at, and the table under it compares three age groups with this year.",
    ],
  },
  {
    title: "What If…",
    content:
      "Every switch starts on the UN's assumption. A change applies to the place in the panel: one country, every country in a region, or the whole world. The map, chart and pyramid update straight away, with the UN's projection kept alongside for comparison.",
    steps: [
      "Children per woman: follow the UN, nudge it up or down, hold it at the 2023 level, set exactly replacement level, or pick a number to reach by 2050.",
      "Life expectancy: add or take away years by 2050, or freeze it at the 2023 level.",
      "Migration: 0% means closed borders, 100% is the UN's expected flow, 200% doubles it.",
      "Show momentum: replacement-level fertility, no migration and no more gains in life expectancy, to show how young countries keep growing for decades anyway.",
      "More variables: mothers having children later, a natural boys-to-girls ratio at birth, and one-off events (a pandemic, a baby boom or bust).",
      "A country's own change wins over its region's, and a region's over the world's, so you can also put one country back on the UN's path. Your changes are listed at the bottom of the panel; remove any with ×, or press Reset to UN projection.",
    ],
  },
  {
    title: "Religion Tab",
    content:
      "Press Religion at the top to see Pew Research Center's projection of each country's religious makeup from 2020 to 2070. Color the map by the largest group or by one group's share, and select a country or region to see how its makeup changes and why. The table's highlighted column follows the timeline, with each group's share, number of people and change since 2020. The reasons: age and births, people switching religion, and migration. Pew's own what-if comparisons show how much each of these matters.",
  },
  {
    title: "Race and Ethnicity Tab",
    content:
      "Press Race & ethnicity at the top. Countries count race and ethnicity in different ways, or not at all, so the map shows measures that compare across countries, and each country's own groups appear in its panel.",
    steps: [
      "Map shows: the largest group's share (each country's newest census up to the year on the timeline, 1990–2024), a diversity score (1945–2013), the share born in another country (1990–2024), Afro-descendant and Indigenous shares in Latin America, or where each country's data comes from. Press play to watch them change.",
      "Select a country to see its census groups in its own words, how they changed between censuses, and notes where a change in the question explains part of a jump.",
      "The United States, Canada and New Zealand have an Over time slider in the panel: drag it or press play to move from recent estimates into the official projection, switch between the agency's own scenarios (such as high or no immigration), and watch the age pyramid by group change.",
      "Bubbles, next to Flat map and Globe, plots every country by its diversity score and its share born abroad, sized by population, from 1990 to 2013. Press play to watch them move, and pick a country to see its path.",
      "Where there's no census count, the panel shows research estimates of the main groups (Ethnic Power Relations), marked as estimates.",
      "Select a region or the world for diversity and born-abroad figures and a table of its countries.",
    ],
  },
];

export function WorldPopulation() {
  return (
    <>
      <SimulatorEmbed
        slug="world-population"
        title="World Population Simulator"
        note="Runs entirely in your browser (about 2 MB to download). Best on a desktop or tablet."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

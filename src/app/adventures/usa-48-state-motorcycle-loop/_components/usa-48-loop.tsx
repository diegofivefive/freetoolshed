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
      "Click any part of the route, or any day in the list, to highlight that day in blue. Click anywhere off the route to clear it.",
      "On a computer, turn the wheel over the map to zoom and drag to move it. On a phone or tablet, pinch to zoom, then drag with one finger.",
      "The + and - buttons also zoom, and the button beside them brings back the whole map. Zoom in to see nearby towns, highways with their numbers, national park land, lakes and rivers. They are there for reference and are drawn less exactly than the route.",
      "Use the region buttons above the map to go to one part of the country; the rest of the loop fades out.",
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
    title: "The 48 Signature Roads",
    content:
      "The second tab lists the road picked for each state, in riding order, with its length, the day you ride it and a note.",
    steps: [
      "Click a road in the list to highlight it in blue, with a dot at each end. The map stays where it is, so zoom in for a closer look.",
      "With this tab open, you can also click along the route on the map to pick the signature road there.",
    ],
  },
  {
    title: "Start From Your Own Town",
    content:
      "The route is a closed loop, so you can start in any of its 46 overnight towns and finish back there. The roads stay the same; the days are renumbered from your start.",
    steps: [
      "Pick a town under Start and finish in, or pick a big city to get the overnight town closest to it.",
      "Add a leaving date, if you have one, to see the date of each riding day.",
      "Get the GPS files takes you to the downloads, which are renumbered to match.",
      "The map doesn't plan the ride from your home to the starting town, and you can't start partway through a day.",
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

"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Getting Started",
    content:
      "Press Start. The simulator downloads once (about 12 MB, with every texture and star included), shows the whole solar system on today's date, then eases in. The help card lists every control; open it again with ? at any time.",
    steps: [
      "Click a planet, moon or label to select it and fly there",
      "Drag to orbit the camera, scroll or pinch to zoom, and right-drag to pan",
      "Press 1 to 9 for the Sun through Neptune and 0 for Pluto, or / to search for any body",
    ],
  },
  {
    title: "True Scale and Body Size",
    content:
      "Distances and sizes are real, so from far away the planets are pinpoints. Drag the Body size slider to enlarge them for an overview; distances never change. Use the labels or the list on the left to fly to a body, then return the slider to true scale.",
  },
  {
    title: "Time",
    content:
      "Press Space to play or pause. Use [ and ] or the rate slider to go from real time up to 10 years a second, the reverse button to run time backwards, and the date to jump to any moment. T jumps back to now.",
  },
  {
    title: "Info Cards",
    content:
      "Selecting a body opens its card: live distance from the Sun and Earth, light time, orbital speed, size, mass and gravity, an overview, its internal structure, facts and its moons. Click a moon chip to fly to it.",
  },
  {
    title: "Overlays and Extras",
    content:
      "The top toolbar switches orbit lines (O), labels (L), the asteroid and Kuiper belts (B), the stars and Milky Way (K) and the spacecraft. Z adds the habitable zone, frost line and heliosphere, plus the Hill sphere and Roche limit of the planet you're on. M shows a mini-map and S a size comparison.",
  },
  {
    title: "Tour and Quiz",
    content:
      "Press G for a guided tour that flies from world to world with narration, or open the quiz from the toolbar to test what you've learned.",
  },
  {
    title: "Settings",
    content:
      "Settings has bloom and glow, star names (N), constellation lines (X), an ambient sound, a quality setting for slower computers and reduced motion. P saves a screenshot and Shift+F goes full screen.",
  },
];

export function OrbitSimulator() {
  return (
    <>
      <SimulatorEmbed
        slug="orbit-solar-system"
        title="Orbit 3D solar system simulator"
        note="Runs entirely in your browser (WebGL). Best on a desktop."
        start={{
          label: "Start the solar system",
          detail:
            "About a 12 MB download the first time, with every texture and star included. Nothing else loads after that.",
          image: "/images/simulators/orbit-solar-system-poster.jpg",
        }}
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

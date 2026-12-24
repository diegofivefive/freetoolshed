"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Watch an eclipse",
    content:
      "Pick an eclipse and a place, then press play. Auto speed hurries through the partial phases and slows down for the moments that matter.",
    steps: [
      "The buttons under the explanation jump to a stage, such as the diamond ring.",
      "Drag the sky to look around. During totality, turn all the way around to see the glow on every horizon.",
      "The round inset shows the Sun magnified. Select Sun for a close-up and Whole sky to go back.",
    ],
  },
  {
    title: "Read the timeline",
    content:
      "The brass shape is how much sunlight is left, drawn in camera stops. The blue band is totality, or the ring for an annular eclipse. The minutes around it are stretched, so distances aren't to scale.",
  },
  {
    title: "Preview a photo",
    content:
      "Photograph shows the frame your settings would give at the moment on the timeline.",
    steps: [
      "Choose one of six setups, from a phone to a telescope. Each loads its own settings and says what you get and what goes wrong.",
      "Change the lens, aperture, ISO, shutter, filter or mount. The exposure check says which parts of the Sun are burned out, good or too dark.",
      "Drag the photo to reframe it. On a fixed tripod, long shutters smear, and the frame shows it.",
      "Show a merged bracket combines many exposures, which is how detailed corona photos are made.",
    ],
  },
  {
    title: "Use the calculators",
    content:
      "Under the camera settings: Sun size and field of view, a shutter speed for every stage, the longest sharp shutter without tracking, and spacing for a sequence composite.",
  },
  {
    title: "Plan a trip",
    content:
      "Plan gives local times and the Sun's height for a place, and compares two places side by side.",
    steps: [
      "Zoom the globe with the scroll wheel, a pinch, or + and -. Drag to turn it.",
      "Select any point on the globe, or type a latitude and longitude. Check the time zone, because it's estimated for a custom spot.",
      "The shot list uses your camera settings. Print it or copy it as text.",
    ],
  },
  {
    title: "See it from space",
    content:
      "From space shows the Moon's shadow crossing Earth. Its timeline covers the shadow's whole trip, in Universal Time.",
    steps: [
      "Above Earth follows the shadow. Drag to look elsewhere, and use + and - to zoom.",
      "From the Moon looks back at a full Earth with the shadow on it.",
      "Side view draws the shadow cone to scale. Move the Moon nearer or farther to turn a total eclipse into a ring.",
    ],
  },
  {
    title: "Try the experiments",
    content:
      "Experiments has seven things to do on the day, from a kitchen colander to a diffraction grating. Each has a demo, a gear list and steps. The demos follow the timeline, so drag it to see how they change.",
  },
  {
    title: "Stay safe",
    content:
      "The two labels in the corner say when eclipse glasses and the camera filter must be on. Glasses come off only while the Moon completely covers the Sun, and never for a partial or annular eclipse. Never look through a camera, binoculars or a telescope while wearing eclipse glasses. The filter goes on the front of the lens.",
  },
];

export function SolarEclipse() {
  return (
    <>
      <SimulatorEmbed
        slug="solar-eclipse"
        title="Solar eclipse simulator"
        note="Runs entirely in your browser. Full screen gives the sky the most room."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

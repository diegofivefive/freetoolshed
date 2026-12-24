"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Start a design",
    content:
      "Pick one of seven starting designs, from a 6-inch planetary telescope to a 20-inch truss, then change anything.",
    steps: [
      "Set the main mirror's diameter and focal ratio. The rest of the telescope stays in proportion.",
      "On a computer, drag the circles on the drawing to move the focus, the mirror edge, the secondary or the front of the tube.",
      "Switch between millimeters and inches at the top.",
    ],
  },
  {
    title: "Size the secondary mirror",
    content:
      "The buttons under Secondary mirror size it to light a field of your choice evenly. A small one keeps contrast for planets. A larger one suits wide eyepieces and big camera sensors.",
  },
  {
    title: "Get everything to focus",
    content:
      "Each eyepiece and camera needs the focus at a different height above the tube. Choose a focuser, extension tube, Barlow and coma corrector, and the designer shows which of your equipment can reach focus. When something can't, use the suggested fix.",
  },
  {
    title: "Look through the eyepiece",
    content:
      "Eyepiece view shows a target at the right size and power, with the stars your telescope can reach under your sky.",
    steps: [
      "Set your sky's darkness, the steadiness of the air and your eye's pupil.",
      "Look closer magnifies the picture, as leaning in would.",
      "The table compares every eyepiece you own in this telescope.",
    ],
  },
  {
    title: "Preview a photo",
    content:
      "Camera view shows the frame, the corner falloff and the noise. It starts with a telescope that doesn't track, because most home-built ones don't.",
    steps: [
      "Under Mount, choose no tracking, an equatorial platform or a tracking mount.",
      "Each shot starts at the longest that keeps stars sharp. Make it longer to see them streak.",
      "Total exposure is all the shots added together. Turn on the single shot to see what stacking has to work with.",
      "The table compares shot lengths: how far stars trail, how many shots you'd stack and how much of the light is put to use.",
      "If your camera isn't listed, enter its sensor size and pixel size.",
    ],
  },
  {
    title: "Compare two designs",
    content:
      "Select Compare to pin the current design, then change something. The figures show what each one was, and the views appear side by side.",
  },
  {
    title: "Take it to the workshop",
    content:
      "Build sheet lists every measurement from the face of the mirror, with weights, the balance point and figures for grinding the mirror. Print it or copy it as text. Copy link saves the whole design in a web address.",
  },
];

export function TelescopeDesigner() {
  return (
    <>
      <SimulatorEmbed
        slug="newtonian-telescope-designer"
        title="Newtonian telescope designer"
        note="Runs entirely in your browser. Full screen gives the drawing the most room."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

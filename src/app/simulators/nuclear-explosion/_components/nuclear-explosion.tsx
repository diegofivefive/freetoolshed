"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Set the scene",
    content: "Type any city or town, or a latitude and longitude.",
    steps: [
      "Pick a weapon from the list, or drag Size for your own.",
      "Choose whether it explodes in the air or on the ground. A ground burst makes far more fallout.",
      "To move the explosion, choose Explosion under Click moves, then click the map.",
    ],
  },
  {
    title: "Watch it happen",
    content:
      "Press Start, or drag the timeline. Auto speed shows the first seconds slowly and the later hours quickly. Real time shows how long the blast takes to arrive.",
  },
  {
    title: "See who is in reach",
    content:
      "Damage draws a ring for each effect and estimates deaths and injuries from where people live. The range under each figure shows how uncertain it is.",
  },
  {
    title: "Follow the fallout",
    content:
      "Fallout shows radioactive dust drifting with the wind. Set the wind's speed and direction, then see the dose at your spot outside, in a house or in a basement.",
  },
  {
    title: "Stand in one place",
    content:
      "Click the map to place your spot, then open Your spot. It lists what would happen there and when. Watch from here shows the view.",
  },
  {
    title: "Share a scenario",
    content: "Copy link saves the city, weapon, spot and wind in a web address.",
  },
];

export function NuclearExplosion() {
  return (
    <>
      <SimulatorEmbed
        slug="nuclear-explosion"
        title="Nuclear explosion simulator"
        note="Drag to turn the city, scroll or pinch to zoom. Full screen gives it the most room."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

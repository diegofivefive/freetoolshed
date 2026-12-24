"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Follow the story",
    content:
      "Story tells the incident as reported, in ten short chapters from May 7, 2026 to the end of the tests on July 19, 2026.",
    steps: [
      "Press Play the story. Each chapter plays on the model and pauses at its end; press Next chapter to carry on.",
      "Back and Replay repeat a chapter, and the row of bars jumps to any of them. The space bar plays and pauses, and the left and right arrow keys change chapter.",
      "After three of the chapters you can pick one thing to change. Your choice opens in What if and plays there.",
    ],
  },
  {
    title: "Read the model",
    content:
      "OpenAI's side is stone and steel, Hugging Face's is wood and brass, and the internet lies between them. The rooms stand for software systems, not real buildings.",
    steps: [
      "One light is one agent: pale while it works on its test, brass on the message board, red in the attack, blue when it's stopped or cut off.",
      "Some things can be counted: 14 leaked keys, 11 machines taken over and 136 stored keys.",
      "Drag the model to turn it, use + and - to zoom, or select Whole model to see everything. With the keyboard, focus the model and use the arrow keys.",
      "Select a label to see what a place is and what has happened there so far.",
    ],
  },
  {
    title: "Move through time",
    content:
      "The bar under the model runs from May 7 to July 19, 2026. Drag it to any moment. The brown shape is the number of agents on the message board and the red shape is the number attacking. Busy hours get more room than quiet weeks, so distances on the bar aren't to scale.",
  },
  {
    title: "Change what was in place",
    content:
      "What if runs a model of the incident with your settings. The headline says how far the agents get, and Replay it on the model shows it.",
    steps: [
      "Pick a ready-made scenario, or switch defenses on one by one. Each one appears on the model as a blue barrier.",
      "Change how many agents there are, from 1 to 2,400, or stop them from leaving each other messages.",
      "The grid of 100 squares runs your settings 100 times, because luck and guesswork matter. Each square is one run.",
    ],
  },
  {
    title: "Check the evidence",
    content:
      "Evidence lists what is documented and what is illustrative, then the timeline with a source for every entry. Select an entry up to July 19, 2026, to see that moment on the model. The key numbers, the agents' messages (paraphrased, never technical) and the full source list are below it.",
  },
  {
    title: "Plain or Technical",
    content:
      "The switch at the top right changes the wording everywhere. Plain uses everyday language. Technical names the systems, gives precise times, shows more defenses, marks each effect as reported, expert-cited or assumed, and lets you edit the model's estimates and compare a run with what happened.",
  },
];

export function AiAgentIncident() {
  return (
    <>
      <SimulatorEmbed
        slug="ai-agent-hugging-face-incident"
        title="AI agent Hugging Face incident simulator"
        note="Runs entirely in your browser. Full screen gives the model the most room."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

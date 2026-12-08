"use client";

import { SimulatorEmbed } from "@/components/shared/simulator-embed";
import { ToolGuide } from "@/components/shared/tool-guide";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

const TOOL_GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Story or Explore",
    content:
      "The simulator opens in Story mode: the incident as reported, told in eight short chapters from May 7, 2026 to the investigation's end. Use the Story and Explore switch at the top to change mode at any time.",
    steps: [
      "In Story, press Play to watch a chapter. The map pauses at the end of each one; press Next to carry on, Back or Replay to see one again, or tap a dot to jump to any chapter. The left and right arrow keys work too.",
      "Each chapter has the date, a short plain account, what to watch on the map, and links to its sources.",
      "The last chapter asks what would have stopped this, with four scenarios and what happens in each. \"Watch it\" switches to Explore and plays that scenario.",
      "Explore gives you every control and keeps the replay at the same moment. Pressing Story again always goes back to the incident as it happened.",
    ],
  },
  {
    title: "Getting Started in Explore",
    content:
      "In Explore, press Play to follow the agents day by day, or press the space bar.",
    steps: [
      "Press Play and watch the map: dashed amber means probed, red means taken over, green means contained.",
      "The dots are the agents. They gather around Artifactory, the shared repository, while their message board is up and peel off toward Hugging Face as they join the attack.",
      "Use the arrow buttons to step from one event to the next, drag the timeline, or tap a chapter button such as Escape or Breach. The chart behind the timeline shows message traffic (purple) and agents attacking (red). Speed \"Auto\" gives each stretch between events about two seconds.",
      "At big moments a banner appears and the camera moves in. Turn this off with the Auto camera button.",
    ],
  },
  {
    title: "Scenarios and Defenses",
    content:
      "Pick a preset in the Scenario tab, or build your own. Any change re-runs the model straight away and keeps the replay at the same moment, so you can compare.",
    steps: [
      "Choose a preset such as Air-gapped evaluation, Monitoring on or Hardened Hugging Face.",
      "Switch defenses on or off. There are eight at OpenAI and six at Hugging Face.",
      "Change the swarm size (1 to 2,400 agents), the share of impossible tasks, or turn off the message board.",
    ],
  },
  {
    title: "Right Now, Events and Messages",
    content:
      "Right now shows the live counts at the current moment: agents, messages, keys found, actions and machines taken over. Events lists what has happened so far. Messages shows what the agents said to each other, paraphrased from the investigators' reports, never quoted and never technical. Click any item to jump to it.",
  },
  {
    title: "Results",
    content:
      "Results shows how far the agents got and puts this run next to the real incident. Green means less harm than in reality, red means more. Below that, the same settings run 100 times with the model's estimates drawn at random, with white marks showing the as-reported settings for comparison. \"Run another 100\" draws a new batch.",
  },
  {
    title: "Facts",
    content:
      "Facts has the real timeline with links to each source. Click an event between May 7 and July 19 to see that moment in the replay. In any scenario other than the real one, each event says what happened to it in your run: when it happened, or why it didn't. Below are the key reported numbers, where sources disagree, and the full source list.",
  },
  {
    title: "General or Detailed",
    content:
      "Use the switch at the top right. General keeps the language plain. Detailed shows the label on every rule (reported, expert-cited or assumption), each defense's effects with sources, and the low, likely and high value of all 26 model estimates, which you can edit.",
  },
  {
    title: "Random Runs",
    content:
      "Normally every estimate takes its most likely value, so the as-reported scenario replays the real dates exactly. Tick Random run to draw the estimates from their ranges instead. Each run has a number, so you can come back to the same one.",
  },
];

export function AiAgentIncident() {
  return (
    <>
      <SimulatorEmbed
        slug="ai-agent-hugging-face-incident"
        title="AI agent Hugging Face incident simulator"
        note="Runs entirely in your browser. Best on a desktop or tablet."
      />
      <ToolGuide sections={TOOL_GUIDE_SECTIONS} inline />
    </>
  );
}

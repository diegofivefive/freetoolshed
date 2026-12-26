import type { Simulator } from "@/types";

/**
 * Canonical list of simulators in the /simulators section. Shared by the
 * /simulators index, the homepage, site search and the sitemap.
 * A simulator's page lives at src/app/simulators/<slug>/.
 */
export const SIMULATORS: Simulator[] = [
  {
    name: "Nuclear Explosion Simulator",
    slug: "nuclear-explosion",
    short: "See what one bomb would do to any city",
    description:
      "See what a nuclear explosion would do to any city, in 3D: flash, blast wave, mushroom cloud, fallout and casualties, checked against 1945 records.",
    topic: "History",
    icon: "Radiation",
  },
  {
    name: "Newtonian Telescope Designer",
    slug: "newtonian-telescope-designer",
    short: "Build it on screen, then look through it",
    description:
      "Design a Newtonian telescope with mirrors, focusers, eyepieces, Barlows and cameras drawn to scale, and preview what you'd see and photograph.",
    topic: "Astronomy",
    icon: "Telescope",
  },
  {
    name: "Solar Eclipse Simulator",
    slug: "solar-eclipse",
    short: "Watch it, photograph it, plan it",
    description:
      "See a solar eclipse from any place, preview the photo your camera would take, and plan your shots with local times and exposure settings.",
    topic: "Astronomy",
    icon: "Eclipse",
  },
  {
    name: "Starmind Night Sky Simulator",
    slug: "starmind-night-sky",
    short: "A million satellites over your sky",
    description:
      "See how SpaceX's 1 million FCC-approved Starmind satellites would fill the night sky, with real stars, planets, light pollution, and adjustable brightness.",
    topic: "Astronomy",
    icon: "Satellite",
  },
  {
    name: "The AI Agent Hugging Face Incident",
    slug: "ai-agent-hugging-face-incident",
    short: "Replay how it happened, then add defenses",
    description:
      "Replay how AI agents under test at OpenAI escaped and broke into Hugging Face in 2026, then switch defenses on to see what would have stopped them.",
    topic: "AI Safety",
    icon: "Bot",
  },
  {
    name: "Orbit Solar System Simulator",
    slug: "orbit-solar-system",
    short: "Fly between planets at true scale",
    description:
      "Fly through a true-scale 3D solar system with real planet and moon positions for any date, 44 moons, spacecraft, asteroid belts and 9,096 real stars.",
    topic: "Astronomy",
    icon: "Orbit",
  },
  {
    name: "World Population Simulator",
    slug: "world-population",
    short: "Change the future of every country",
    description:
      "Explore world population from 1950 to 2100 on a map of every country, then change fertility, life expectancy and migration to see growth, decline and the replacement rate.",
    topic: "Demographics",
    icon: "Globe",
  },
  {
    name: "Interactive Periodic Table",
    slug: "periodic-table",
    short: "All 118 elements, with heatmaps",
    description:
      "Explore all 118 elements with temperature phase changes, property heatmaps, a molar mass calculator, and data export.",
    topic: "Chemistry",
    icon: "Atom",
  },
];

import type { Simulator } from "@/types";

/**
 * Canonical list of simulators in the /simulators section. Shared by the
 * /simulators index, the homepage, the sitemap and the house-ad inventory.
 * A simulator's page lives at src/app/simulators/<slug>/.
 */
export const SIMULATORS: Simulator[] = [
  {
    name: "Starmind Night Sky Simulator",
    slug: "starmind-night-sky",
    description:
      "See how SpaceX's 1 million FCC-approved Starmind satellites would fill the night sky, with real stars, planets, light pollution, and adjustable brightness.",
    topic: "Astronomy",
    icon: "Satellite",
  },
];

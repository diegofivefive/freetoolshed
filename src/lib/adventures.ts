import type { Adventure } from "@/types";

/**
 * Canonical list of adventures in the /adventures section. Shared by the
 * /adventures index, the homepage and the sitemap. An adventure's page lives
 * at src/app/adventures/<slug>/.
 */
export const ADVENTURES: Adventure[] = [
  {
    name: "48-State Motorcycle Loop",
    slug: "usa-48-state-motorcycle-loop",
    short: "15,400 miles of back roads in 46 riding days",
    description:
      "A 15,400-mile loop through all 48 contiguous states on back roads, with one signature motorcycle road in every state, 46 riding days and free GPX files for Garmin and phone apps.",
    kind: "Motorcycle · USA",
    icon: "Bike",
  },
];

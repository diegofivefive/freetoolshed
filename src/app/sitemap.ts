import type { MetadataRoute } from "next";
import { TOOLS } from "@/lib/tools";
import { SIMULATORS } from "@/lib/simulators";
import { ADVENTURES } from "@/lib/adventures";

const BASE_URL = "https://freetoolshed.com";

function entry(
  path: string,
  changeFrequency: "weekly" | "monthly",
  priority: number,
): MetadataRoute.Sitemap[number] {
  return { url: `${BASE_URL}${path}`, lastModified: new Date(), changeFrequency, priority };
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    entry("", "weekly", 1),
    entry("/tools", "weekly", 0.9),
    entry("/tools/media-toolkit", "weekly", 0.8),
    ...TOOLS.map((tool) => entry(`/tools/${tool.slug}`, "weekly", 0.8)),
    entry("/simulators", "weekly", 0.7),
    ...SIMULATORS.filter((sim) => !sim.badge).map((sim) =>
      entry(`/simulators/${sim.slug}`, "weekly", 0.8),
    ),
    entry("/adventures", "weekly", 0.7),
    ...ADVENTURES.filter((trip) => !trip.badge).map((trip) =>
      entry(`/adventures/${trip.slug}`, "weekly", 0.8),
    ),
    entry("/about", "monthly", 0.5),
    entry("/contact", "monthly", 0.5),
    entry("/privacy", "monthly", 0.3),
    entry("/terms", "monthly", 0.3),
  ];
}

export const dynamic = "force-static";

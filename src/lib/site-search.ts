import { TOOLS, TOOL_CATEGORIES } from "@/lib/tools";
import { SIMULATORS } from "@/lib/simulators";
import { ADVENTURES } from "@/lib/adventures";
import type { ToolCategoryId } from "@/types";

export interface SearchEntry {
  name: string;
  href: string;
  detail: string;
  group: "Tools" | "Simulators" | "Adventures";
  icon: string;
  category?: ToolCategoryId;
  /** Lowercase text to match against, besides the name. */
  haystack: string;
}

export const SEARCH_ENTRIES: SearchEntry[] = [
  ...TOOLS.map((tool) => ({
    name: tool.name,
    href: `/tools/${tool.slug}`,
    detail: tool.short,
    group: "Tools" as const,
    icon: tool.icon,
    category: tool.category,
    haystack: [
      tool.short,
      tool.paidAlternative ?? "",
      TOOL_CATEGORIES.find((category) => category.id === tool.category)?.name ?? "",
      ...(tool.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase(),
  })),
  ...SIMULATORS.map((sim) => ({
    name: sim.name,
    href: `/simulators/${sim.slug}`,
    detail: sim.topic,
    group: "Simulators" as const,
    icon: sim.icon,
    haystack: `${sim.topic} ${sim.description}`.toLowerCase(),
  })),
  ...ADVENTURES.map((trip) => ({
    name: trip.name,
    href: `/adventures/${trip.slug}`,
    detail: trip.kind,
    group: "Adventures" as const,
    icon: trip.icon,
    haystack: `${trip.kind} ${trip.description}`.toLowerCase(),
  })),
];

/** Every word must match; matches in the name rank above matches elsewhere. */
export function searchSite(query: string, entries: SearchEntry[] = SEARCH_ENTRIES): SearchEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;
  return entries
    .map((entry) => {
      const name = entry.name.toLowerCase();
      let score = 0;
      for (const word of words) {
        if (name.startsWith(word)) score += 4;
        else if (name.includes(` ${word}`)) score += 3;
        else if (name.includes(word)) score += 2;
        else if (entry.haystack.includes(word)) score += 1;
        else return { entry, score: 0 };
      }
      return { entry, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ entry }) => entry);
}

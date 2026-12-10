export interface Tool {
  name: string;
  slug: string;
  description: string;
  category: string;
  icon: string;
  paidAlternative?: string;
  badge?: string;
}

export interface ToolCategory {
  name: string;
  slug: string;
  tools: Tool[];
}

/** An interactive simulator in the /simulators section (no paid-alternative framing). */
export interface Simulator {
  name: string;
  slug: string;
  description: string;
  /** Short topic label shown on cards, e.g. "Astronomy". */
  topic: string;
  /** Lucide icon name (resolved in house-ad.tsx). */
  icon: string;
  badge?: string;
}

/** A planned route or trip in the /adventures section (map, day-by-day plan, downloads). */
export interface Adventure {
  name: string;
  slug: string;
  description: string;
  /** Short label shown on cards, e.g. "Motorcycle · USA". */
  kind: string;
  /** Lucide icon name. */
  icon: string;
  badge?: string;
}

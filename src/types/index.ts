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

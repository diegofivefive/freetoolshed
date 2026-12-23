export type ToolCategoryId =
  | "pdf"
  | "business"
  | "image"
  | "media"
  | "calculator"
  | "text";

export interface Tool {
  name: string;
  /** Path below /tools/, e.g. "unit-converter" or "media-toolkit/audio-merger". */
  slug: string;
  /** One or two sentences: used on the tool page metadata. */
  description: string;
  /** A few words for directory rows and search results. */
  short: string;
  category: ToolCategoryId;
  /** Lucide icon name, resolved in components/shared/tool-icon.tsx. */
  icon: string;
  paidAlternative?: string;
  /** Extra words people might search for. */
  keywords?: string[];
}

export interface ToolCategory {
  id: ToolCategoryId;
  name: string;
  blurb: string;
}

/** An interactive simulator in the /simulators section (no paid-alternative framing). */
export interface Simulator {
  name: string;
  slug: string;
  /** A few words for lists. */
  short: string;
  description: string;
  /** Short topic label shown on cards, e.g. "Astronomy". */
  topic: string;
  /** Lucide icon name (resolved in components/shared/tool-icon.tsx). */
  icon: string;
  badge?: string;
}

/** A planned route or trip in the /adventures section (map, day-by-day plan, downloads). */
export interface Adventure {
  name: string;
  slug: string;
  /** A few words for lists. */
  short: string;
  description: string;
  /** Short label shown on cards, e.g. "Motorcycle · USA". */
  kind: string;
  /** Lucide icon name. */
  icon: string;
  badge?: string;
}

import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export interface MediaToolContent {
  name: string;
  slug: string;
  paidAlternative?: string;
  /** For search results. */
  description: string;
  title: string;
  intro: string;
  summary: string;
  features: { title: string; body: string }[];
  howToTitle: string;
  steps: HowToStep[];
  limits: string[];
  faqs: FaqItem[];
}

export type Guide = ToolGuideSection[];

/** Questions with the same answer in every ffmpeg-based tool. */
export const ENGINE_FAQS: FaqItem[] = [
  {
    q: "Are my files uploaded?",
    a: "No. The work happens inside your browser tab with ffmpeg compiled to WebAssembly. The page downloads that engine (about 10 MB) from unpkg.com the first time you need it. Your files are never sent anywhere.",
  },
  {
    q: "How large can a file be?",
    a: "Up to 4 GB can be opened, because files are read from disk piece by piece. The result has to fit in browser memory, so results above about 1.5 GB may fail. If that happens, the tool says so.",
  },
];

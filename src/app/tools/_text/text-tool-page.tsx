import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  ToolContent,
  generateFaqJsonLd,
  type FaqItem,
  type HowToStep,
} from "@/components/shared/tool-content";
import { ToolPage, type ToolFeature } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";

export interface TextToolContent {
  slug: string;
  title: string;
  intro: string;
  summary: string;
  features: ToolFeature[];
  howToTitle: string;
  steps: HowToStep[];
  limits: string[];
  faqs: FaqItem[];
}

function entryFor(slug: string) {
  const entry = getTool(slug);
  if (!entry) throw new Error(`No entry for ${slug} in lib/tools.ts`);
  return entry;
}

export function textToolMetadata({ slug }: TextToolContent): Metadata {
  const { name, description, paidAlternative } = entryFor(slug);
  return generateToolMetadata({ name, description, slug, paidAlternative });
}

/** The whole page for a text or developer tool, built from its content file. */
export function TextToolPage({ content, tool }: { content: TextToolContent; tool: ReactNode }) {
  const { slug, title, intro, summary, features, howToTitle, steps, limits, faqs } = content;
  const { name, description } = entryFor(slug);
  return (
    <ToolPage
      slug={slug}
      title={title}
      intro={intro}
      summary={summary}
      features={features}
      tool={tool}
      jsonLd={[
        generateToolJsonLd({ name, description, slug }),
        generateHowToJsonLd({ name: howToTitle, slug, steps }),
        generateFaqJsonLd(faqs),
      ]}
    >
      <ToolContent howToTitle={howToTitle} steps={steps} limits={limits} faqs={faqs} />
    </ToolPage>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ToolContent, generateFaqJsonLd, type FaqItem, type HowToStep } from "@/components/shared/tool-content";
import { ToolPage, type ToolFeature } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";

export interface DocumentToolContent {
  slug: string;
  title: string;
  description: string;
  intro: string;
  summary: string;
  features: ToolFeature[];
  howToTitle: string;
  steps: HowToStep[];
  limits: string[];
  faqs: FaqItem[];
}

const nameOf = (slug: string) => getTool(slug)?.name ?? slug;

export function documentToolMetadata({ slug, description }: DocumentToolContent): Metadata {
  return generateToolMetadata({
    name: nameOf(slug),
    description,
    slug,
    paidAlternative: getTool(slug)?.paidAlternative,
  });
}

/** The whole page for a document tool, built from its content file. */
export function DocumentToolPage({ content, tool }: { content: DocumentToolContent; tool: ReactNode }) {
  const { slug, title, description, intro, summary, features, howToTitle, steps, limits, faqs } = content;
  return (
    <ToolPage
      slug={slug}
      title={title}
      intro={intro}
      summary={summary}
      features={features}
      tool={tool}
      jsonLd={[
        generateToolJsonLd({ name: nameOf(slug), description, slug }),
        generateHowToJsonLd({ name: howToTitle, slug, steps }),
        generateFaqJsonLd(faqs),
      ]}
    >
      <ToolContent howToTitle={howToTitle} steps={steps} limits={limits} faqs={faqs} />
    </ToolPage>
  );
}

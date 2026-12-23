import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import type { MediaToolContent } from "./media-tool-content";

export const metadataFor = ({ name, description, slug, paidAlternative }: MediaToolContent): Metadata =>
  generateToolMetadata({ name, description, slug, paidAlternative });

export function MediaToolPage({ content, tool }: { content: MediaToolContent; tool: ReactNode }) {
  const { name, slug, description, title, intro, summary, features, howToTitle, steps, limits, faqs } = content;
  return (
    <ToolPage
      slug={slug}
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: name },
      ]}
      jsonLd={[
        generateToolJsonLd({ name, description, slug }),
        generateFaqJsonLd(faqs),
        generateHowToJsonLd({ name: howToTitle, slug, steps }),
      ]}
      title={title}
      intro={intro}
      tool={tool}
      summary={summary}
      features={features}
    >
      <ToolContent howToTitle={howToTitle} steps={steps} limits={limits} faqs={faqs} />
    </ToolPage>
  );
}

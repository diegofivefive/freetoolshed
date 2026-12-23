import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, FEATURES, HOW_TO_TITLE, INTRO, LIMITS, STEPS, SUMMARY, TITLE } from "./_components/content";
import { OrganizePdfLoader } from "./_components/organize-pdf-loader";

const { name, description, slug, paidAlternative } = getTool("organize-pdf")!;

export const metadata = generateToolMetadata({ name, description, slug, paidAlternative });

export default function OrganizePdfPage() {
  return (
    <ToolPage
      slug={slug}
      title={TITLE}
      intro={INTRO}
      summary={SUMMARY}
      features={FEATURES}
      tool={<OrganizePdfLoader />}
      jsonLd={[
        generateToolJsonLd({ name, description, slug }),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

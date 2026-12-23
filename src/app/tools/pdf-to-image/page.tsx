import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, FEATURES, HOW_TO_TITLE, INTRO, LIMITS, STEPS, SUMMARY, TITLE } from "./_components/content";
import { PdfToImageLoader } from "./_components/pdf-to-image-loader";

const { name, description, slug, paidAlternative } = getTool("pdf-to-image")!;

export const metadata = generateToolMetadata({ name, description, slug, paidAlternative });

export default function PdfToImagePage() {
  return (
    <ToolPage
      slug={slug}
      title={TITLE}
      intro={INTRO}
      summary={SUMMARY}
      features={FEATURES}
      tool={<PdfToImageLoader />}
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

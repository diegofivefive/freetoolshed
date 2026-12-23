import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { generateFaqJsonLd, ToolContent } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { FAQS, HOW_TO_STEPS, LIMITS } from "./_components/content";
import { FlowchartMakerLoader } from "./_components/flowchart-maker-loader";

const toolConfig = {
  name: "Flowchart Maker",
  description:
    "Draw flowcharts in your browser: start from a template, connect steps with a click, and export PNG, SVG or PDF.",
  slug: "flowchart-maker",
  paidAlternative: "Lucidchart",
};

export const metadata = generateToolMetadata(toolConfig);

export default function FlowchartMakerPage() {
  return (
    <ToolPage
      slug={toolConfig.slug}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateFaqJsonLd(FAQS),
        generateHowToJsonLd({ name: "How to make a flowchart", slug: toolConfig.slug, steps: HOW_TO_STEPS }),
      ]}
      title="Free flowchart maker"
      intro="Draw clear flowcharts with the standard shapes. A free alternative to Lucidchart, with no sign-up and no watermark."
      tool={<FlowchartMakerLoader />}
      summary="Start from a template or an empty canvas, add and connect steps with the mouse, and export the result. Your flowcharts are saved in your browser as you work."
      features={[
        { title: "One click per step", body: "Click a dot beside a shape to add the next step, already connected and ready to type in." },
        { title: "Tidy by itself", body: "Shapes snap to each other and to the grid, and lines find their way around the shapes they join." },
        { title: "Five templates", body: "Process, decision tree, approval, customer support and software release." },
        { title: "Sharp exports", body: "PNG up to four times the size, SVG, PDF, and JSON to edit again later." },
      ]}
    >
      <ToolContent howToTitle="How to make a flowchart" steps={HOW_TO_STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

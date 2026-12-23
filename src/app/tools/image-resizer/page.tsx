import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { ImageResizerLoader } from "./_components/image-resizer-loader";

const { name, description, slug, paidAlternative } = getTool("image-resizer")!;
const toolConfig = { name, description, slug, paidAlternative };

const HOW_TO_TITLE = "How to resize images";

export const metadata = generateToolMetadata(toolConfig);

export default function ImageResizerPage() {
  return (
    <ToolPage
      slug={slug}
      title="Free image resizer"
      intro="Resize and compress a whole batch by pixels, percent or file size."
      tool={<ImageResizerLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          It resizes photos and graphics in your browser, so nothing is uploaded and there is no limit on how many you do. To cut out a part of a picture instead, use the{" "}
          <Link href="/tools/image-cropper" className="text-brand underline-offset-4 hover:underline">image cropper</Link>.
        </>
      }
      features={[
        { title: "Batches", body: "Add as many images as you like, give them all the same settings and save them in one ZIP file." },
        { title: "A file size you choose", body: "Set a limit in KB for upload forms. Quality is lowered first, and pixels only if that is not enough." },
        { title: "Four ways to fit", body: "Keep the whole image, fill and crop, pad with a color, or stretch to an exact size." },
        { title: "Sharp results", body: "Shrinking uses Lanczos resampling, which keeps fine detail clean instead of jagged." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

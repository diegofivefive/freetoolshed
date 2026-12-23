import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { ImageCropperLoader } from "./_components/image-cropper-loader";

const { name, description, slug, paidAlternative } = getTool("image-cropper")!;
const toolConfig = { name, description, slug, paidAlternative };

const HOW_TO_TITLE = "How to crop an image";

export const metadata = generateToolMetadata(toolConfig);

export default function ImageCropperPage() {
  return (
    <ToolPage
      slug={slug}
      title="Free image cropper"
      intro="Crop to any shape, straighten, rotate and flip, at full resolution."
      tool={<ImageCropperLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          It cuts the crop from your original at full size, in your browser. To resize or compress many pictures at once, use the{" "}
          <Link href="/tools/image-resizer" className="text-brand underline-offset-4 hover:underline">image resizer</Link>.
        </>
      }
      features={[
        { title: "Any shape", body: "Crop freely, type the exact pixels, or pick a ratio for social media, passports, prints and screens." },
        { title: "Straighten and flip", body: "Tilt by a tenth of a degree, turn in quarters and mirror. The crop never includes empty corners." },
        { title: "Circle crop", body: "Cut a round picture for a profile photo or logo, saved with transparent corners." },
        { title: "Mouse, touch or keyboard", body: "Drag the box or its handles, or nudge them by single pixels with the arrow keys." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

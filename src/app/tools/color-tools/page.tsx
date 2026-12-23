import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { ColorToolsLoader } from "./_components/color-tools-loader";

const { name, description, slug, paidAlternative } = getTool("color-tools")!;
const toolConfig = { name, description, slug, paidAlternative };

const HOW_TO_TITLE = "How to pick a color and check its contrast";

export const metadata = generateToolMetadata(toolConfig);

export default function ColorToolsPage() {
  return (
    <ToolPage
      slug={slug}
      title="Free Color Picker and Contrast Checker"
      intro="Pick a color, convert it, build a palette and check that text is readable."
      tool={<ColorToolsLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          One page for the everyday color jobs in web and graphic design. To change the size or format of your graphics, use the{" "}
          <Link href="/tools/image-resizer" className="text-brand underline-offset-4 hover:underline">image resizer</Link>.
        </>
      }
      features={[
        { title: "Four formats at once", body: "HEX, RGB, HSL and OKLCH stay in step. Paste any of them into any box." },
        { title: "Colors from an image", body: "Click a pixel with a magnifier to help, or take one of the main colors found for you." },
        { title: "Palettes", body: "Eleven shades from light to dark, plus complementary, analogous, triadic and other sets, ready to copy as CSS." },
        { title: "Contrast with a fix", body: "Checks a pair against WCAG 2.2, and suggests the closest color that passes when it fails." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

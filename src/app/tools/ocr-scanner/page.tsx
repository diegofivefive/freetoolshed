import Link from "next/link";
import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { generateFaqJsonLd, ToolContent } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { FAQS, HOW_TO_STEPS, LIMITS } from "./_components/content";
import { OcrScannerLoader } from "./_components/ocr-scanner-loader";

const toolConfig = {
  name: "OCR Scanner",
  description:
    "Get the text out of pictures, screenshots and scanned PDFs. Check it beside the page, then save it as text, Word or a searchable PDF.",
  slug: "ocr-scanner",
  paidAlternative: "Adobe Acrobat",
};

export const metadata = generateToolMetadata(toolConfig);

export default function OcrScannerPage() {
  return (
    <ToolPage
      slug={toolConfig.slug}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateFaqJsonLd(FAQS),
        generateHowToJsonLd({ name: "How to get text from a picture or scanned PDF", slug: toolConfig.slug, steps: HOW_TO_STEPS }),
      ]}
      title="Free OCR scanner"
      intro="Turn pictures, screenshots and scanned PDFs into text you can edit. A free alternative to Adobe Acrobat for reading scans."
      tool={<OcrScannerLoader />}
      summary="Add a picture or scanned PDF and its text appears beside the page, ready to correct, copy or save. Everything is read on your device."
      features={[
        { title: "Page and text side by side", body: "Doubtful words are marked, and clicking one in the picture finds it in the text." },
        { title: "43 languages", body: "Pick one, or combine two for mixed documents." },
        { title: "Searchable PDFs", body: "Keep the original pages and add invisible text you can search and copy." },
        { title: "Fixes for poor scans", body: "Turn pages, raise the contrast or switch to black and white, then read again." },
      ]}
    >
      <ToolContent howToTitle="How to get text from a picture or scanned PDF" steps={HOW_TO_STEPS} limits={LIMITS} faqs={FAQS}>
        <p className="max-w-3xl text-muted-foreground">
          Only need some of the pages? Use{" "}
          <Link href="/tools/split-pdf" className="text-brand underline underline-offset-4">
            split PDF
          </Link>{" "}
          first. To count or compare the words afterwards, try the{" "}
          <Link href="/tools/word-counter" className="text-brand underline underline-offset-4">
            word counter
          </Link>
          .
        </p>
      </ToolContent>
    </ToolPage>
  );
}

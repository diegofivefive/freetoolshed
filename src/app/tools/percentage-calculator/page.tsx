import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { PercentageCalculatorLoader } from "./_components/percentage-calculator-loader";

const { name, description, slug, paidAlternative } = getTool("percentage-calculator")!;
const toolConfig = { name, description, slug, paidAlternative };

const HOW_TO_TITLE = "How to work out a percentage";

export const metadata = generateToolMetadata(toolConfig);

export default function PercentageCalculatorPage() {
  return (
    <ToolPage
      slug={slug}
      title="Free percentage calculator"
      intro="Fill in the blanks and get the answer with the working shown."
      tool={<PercentageCalculatorLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          It puts the usual percentage questions into plain sentences, so you don&apos;t have to remember which number goes where. For loan payments and interest, use the{" "}
          <Link href="/tools/loan-calculator" className="text-brand underline-offset-4 hover:underline">loan calculator</Link>.
        </>
      }
      features={[
        { title: "Questions as sentences", body: "What is 15% of 80, 12 is what percent of 80, and the other common ones, all on one screen." },
        { title: "The working, step by step", body: "Every answer shows the sum behind it, so you can check it or learn how to do it by hand." },
        { title: "Discounts and tips", body: "Stack two discounts, add sales tax, and split a bill so that the shares cover the total." },
        { title: "Markup and margin", body: "Enter the cost and any one other number to get price, profit, markup and margin together." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { LoanCalculatorLoader } from "./_components/loan-calculator-loader";

const { name, description, slug, paidAlternative } = getTool("loan-calculator")!;
const toolConfig = { name, description, slug, paidAlternative };

const HOW_TO_TITLE = "How to work out a loan payment";

export const metadata = generateToolMetadata(toolConfig);

export default function LoanCalculatorPage() {
  return (
    <ToolPage
      slug={slug}
      title="Free loan calculator"
      intro="See the monthly payment, total interest and payoff date, and what extra payments change."
      tool={<LoanCalculatorLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          A calculator for fixed-rate loans that shows every payment, not only the monthly figure. For discounts, tips and markups, use the{" "}
          <Link href="/tools/percentage-calculator" className="text-brand underline-offset-4 hover:underline">percentage calculator</Link>.
        </>
      }
      features={[
        { title: "Mortgage, auto and personal", body: "Start from a sensible example for each kind of loan and change the numbers to match yours." },
        { title: "Extra payments", body: "Add an amount every month, once a year or one time, and see the interest and time it takes off." },
        { title: "The full schedule", body: "Yearly totals open into single payments, and the whole schedule saves as a CSV file for a spreadsheet." },
        { title: "Whole monthly cost", body: "Property tax, insurance and other fees can be added, shown apart from the loan payment itself." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

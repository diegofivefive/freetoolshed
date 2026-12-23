import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { getTool } from "@/lib/tools";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { DateCalculatorLoader } from "./_components/date-calculator-loader";

const { name, description, slug, paidAlternative } = getTool("date-calculator")!;
const toolConfig = { name, description, slug, paidAlternative };

const HOW_TO_TITLE = "How to count the days between two dates";

export const metadata = generateToolMetadata(toolConfig);

export default function DateCalculatorPage() {
  return (
    <ToolPage
      slug={slug}
      title="Free date calculator"
      intro="Count the days between dates, add time to a date, or work out business days and exact age."
      tool={<DateCalculatorLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          It treats dates as calendar days with no clock attached, so time zones and daylight saving never shift an answer. For converting hours, days and weeks, use the{" "}
          <Link href="/tools/unit-converter" className="text-brand underline-offset-4 hover:underline">unit converter</Link>.
        </>
      }
      features={[
        { title: "Days between dates", body: "The total in days, in weeks, and in years, months and days, with or without the last day." },
        { title: "Add or subtract", body: "Move a date by any mix of years, months, weeks and days, with month ends handled openly." },
        { title: "Business days", body: "Choose which days are the weekend and list your own holidays. Count working days or find a deadline." },
        { title: "Exact age", body: "Age in years, months and days on any date, and how long until the next birthday." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

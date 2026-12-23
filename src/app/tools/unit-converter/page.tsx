import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { CATEGORY_COUNT, UNIT_COUNT } from "@/lib/unit-converter/categories";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { UnitConverterLoader } from "./_components/unit-converter-loader";

const toolConfig = {
  name: "Unit Converter",
  description: `Convert between ${UNIT_COUNT} units in ${CATEGORY_COUNT} categories, from feet, pounds and cups to torque, flow rate and viscosity. Type values like 5 ft 3 in or 1/2.`,
  slug: "unit-converter",
  paidAlternative: "Wolfram Alpha",
};

const HOW_TO_TITLE = "How to convert units";

export const metadata = generateToolMetadata(toolConfig);

export default function UnitConverterPage() {
  return (
    <ToolPage
      slug="unit-converter"
      title="Free Unit Converter"
      intro={`Convert between ${UNIT_COUNT} units, from feet and pounds to torque and viscosity. Type a value the way you'd write it.`}
      tool={<UnitConverterLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug: toolConfig.slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          A fast converter for everyday and engineering units. It shows your value in the unit you asked for and in every
          other unit of the same kind, with the formula. For equations, use the{" "}
          <Link href="/tools/graphing-calculator" className="text-brand underline-offset-4 hover:underline">
            graphing calculator
          </Link>
          .
        </>
      }
      features={[
        { title: "Reads how you write", body: "Decimals, fractions, 1e3, 5 ft 3 in, 7 lb 8 oz, or a full question such as 5 miles to km." },
        { title: "Every unit at once", body: "A table shows the value in all units of the category. Click a row to convert to it, or copy it." },
        { title: "Favorites and recents", body: "Star the pairs you use often. Your last few pairs are kept too, in this browser only." },
        { title: "Whole columns", body: "Paste a list of values, convert them together, and copy them back or save a CSV file." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

import Link from "next/link";
import { ToolContent, generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { generateHowToJsonLd, generateToolJsonLd, generateToolMetadata } from "@/lib/seo";
import { FAQS, LIMITS, STEPS } from "./_components/content";
import { GraphingCalculatorLoader } from "./_components/graphing-calculator-loader";

const toolConfig = {
  name: "Graphing Calculator",
  description:
    "Graph functions, inequalities, polar and parametric curves, with zeros and intersections marked. Includes tables, statistics, matrices, distributions and a TI-84 style keypad.",
  slug: "graphing-calculator",
  paidAlternative: "TI-84 Plus",
};

const HOW_TO_TITLE = "How to graph a function";

export const metadata = generateToolMetadata(toolConfig);

export default function GraphingCalculatorPage() {
  return (
    <ToolPage
      slug="graphing-calculator"
      title="Free Graphing Calculator"
      intro="Type a function to graph it. Zeros, extremes and intersections are marked for you."
      tool={<GraphingCalculatorLoader />}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateHowToJsonLd({ name: HOW_TO_TITLE, slug: toolConfig.slug, steps: STEPS }),
        generateFaqJsonLd(FAQS),
      ]}
      summary={
        <>
          A graphing calculator for algebra, trigonometry, pre-calculus and statistics, with a keypad in the TI-84 layout if
          you prefer one. To convert units, use the{" "}
          <Link href="/tools/unit-converter" className="text-brand underline-offset-4 hover:underline">
            unit converter
          </Link>
          .
        </>
      }
      features={[
        { title: "More than y =", body: "Inequalities with shading, circles and other equations, polar and parametric curves, piecewise functions and sliders." },
        { title: "Answers on the graph", body: "Zeros, maximums, minimums and intersections in view are marked and listed with coordinates." },
        { title: "Statistics", body: "Six lists you can paste into, one-variable statistics, four regressions, and the fit drawn on your graph." },
        { title: "Matrices and distributions", body: "Matrices up to 10 × 10, and normal, t, chi-square, binomial and Poisson probabilities with a shaded plot." },
      ]}
    >
      <ToolContent howToTitle={HOW_TO_TITLE} steps={STEPS} limits={LIMITS} faqs={FAQS} />
    </ToolPage>
  );
}

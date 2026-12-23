import { generateToolMetadata, generateToolJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent } from "./_components/seo-content";
import { UnitConverterLoader } from "./_components/unit-converter-loader";

const toolConfig = {
  name: "Unit Converter",
  description:
    "Convert between 800+ units across 23 categories — from everyday measurements to engineering and scientific units like viscosity, thermal conductivity, and torque. Features animated visualizations, formula display, batch conversion, and a keyboard-first workflow.",
  slug: "unit-converter",
  paidAlternative: "Wolfram Alpha",
};

export const metadata = generateToolMetadata(toolConfig);

export default function UnitConverterPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this unit converter really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free with no sign-up, no downloads, and no hidden fees. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "What engineering and scientific units are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "This converter covers 23 categories including pressure (Pa, psi, bar, atm, mmHg), viscosity (Pa·s, cP, cSt, Stokes), thermal conductivity (W/m·K, BTU/hr·ft·°F), torque (N·m, ft·lbs, in·lbs), flow rate, electric current, voltage, and more — going well beyond everyday conversions.",
        },
      },
      {
        "@type": "Question",
        name: "How accurate are the conversions?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "All conversion factors are sourced from NIST reference standards and verified against published engineering tables. Results display up to 15 significant digits for maximum precision in scientific and engineering work.",
        },
      },
      {
        "@type": "Question",
        name: "Can I convert multiple values at once?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Batch mode lets you paste a list of values and convert them all simultaneously. Results cascade in with animated display and can be copied to clipboard or exported as CSV.",
        },
      },
      {
        "@type": "Question",
        name: "What keyboard shortcuts are available?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Press Ctrl+K (or Cmd+K on Mac) to open the command palette for natural language conversions like '5 miles to km'. Use Tab to cycle through fields, X to swap units, and Ctrl+B for batch mode.",
        },
      },
      {
        "@type": "Question",
        name: "Does it show the conversion formula?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. The formula bar shows the mathematical formula for every conversion with animated variable substitution as you type. For temperature and other nonlinear conversions, it displays the step-by-step calculation.",
        },
      },
      {
        "@type": "Question",
        name: "What are the visual scale comparisons?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The scale comparison panel shows animated visualizations of the conversion — thermometers for temperature, balance scales for mass, speedometer gauges for speed, and proportional bars for other categories — so you can see the relative magnitude at a glance.",
        },
      },
      {
        "@type": "Question",
        name: "Can I save frequently used conversions?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Pin your most-used conversion pairs as favorites for one-click access. Your favorites, recent conversions, and display preferences are saved automatically in your browser.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="unit-converter"
      jsonLd={[jsonLd, faqJsonLd]}
      title={
        <>
          Free Unit Converter
        </>
      }
      intro={
        <>
          Convert 800+ units across 23 categories with animated visualizations and
          formula display — a free alternative to Wolfram Alpha. No sign-up
          required.
        </>
      }
      tool={<UnitConverterLoader />}
      summary={
        <>
          Convert between 800+ units across 23 categories — length, weight,
          temperature, time, plus engineering and scientific units like viscosity,
          thermal conductivity, and torque. Features animated scale
          visualizations, the underlying conversion formula displayed inline,
          batch conversion of multiple values, and a keyboard-first command
          palette. A free alternative to Wolfram Alpha and ConvertWorld for
          everyday and specialist conversions.
        </>
      }
      features={[
        {
          title: <>Engineering &amp; Scientific Units</>,
          body: (
            <>
              Go beyond kg-to-lbs — convert viscosity, thermal conductivity,
              torque, pressure, flow rate, and 18 more categories used by
              engineers and scientists daily.
            </>
          ),
        },
        {
          title: <>Animated Scale Visualizations</>,
          body: (
            <>
              See your conversions come alive — thermometers for temperature,
              balance scales for mass, speedometer gauges for speed, and
              proportional bars for everything else.
            </>
          ),
        },
        {
          title: <>Keyboard-First Workflow</>,
          body: (
            <>
              Press Ctrl+K to type natural language like &quot;5 miles to km&quot;.
              Tab through fields, swap units with a keystroke, and batch-convert
              lists of values.
            </>
          ),
        },
        {
          title: <>Instant Formula Display</>,
          body: (
            <>
              Every conversion shows the underlying math with syntax-highlighted
              formulas and animated variable substitution — perfect for students
              and engineers.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}

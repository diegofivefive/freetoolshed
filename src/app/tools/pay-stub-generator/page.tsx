import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { PayStubGeneratorLoader } from "./_components/pay-stub-generator-loader";

const toolConfig = {
  name: "Pay Stub Generator",
  description:
    "Create professional pay stubs with earnings, deductions, YTD tracking, and instant PDF export.",
  slug: "pay-stub-generator",
  paidAlternative: "PayStubCreator",
};

export const metadata = generateToolMetadata(toolConfig);

export default function PayStubGeneratorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Create a Pay Stub",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this pay stub generator really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No hidden fees, no per-stub charges, and no sign-up required. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "Do I need to create an account?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. You can start creating pay stubs immediately without signing up or providing any personal information.",
        },
      },
      {
        "@type": "Question",
        name: "Is my data private and secure?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Your pay stub data never leaves your browser. All processing happens client-side on your device, so employee information stays completely private.",
        },
      },
      {
        "@type": "Question",
        name: "Can I use this for both hourly and salaried employees?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Toggle between hourly and salary mode. Hourly mode auto-calculates pay from hours and rate, while salary mode lets you enter a flat amount per pay period.",
        },
      },
      {
        "@type": "Question",
        name: "Does this calculate taxes automatically?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The tool provides standard US deduction categories (Federal, State, Social Security, Medicare, 401k, insurance) but you enter the amounts manually. This gives you full control and avoids errors from incorrect tax table assumptions.",
        },
      },
      {
        "@type": "Question",
        name: "What templates are available?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Three professional templates are included: Standard (traditional table layout), Modern (clean card-based design), and Compact (dense layout for detailed stubs).",
        },
      },
      {
        "@type": "Question",
        name: "Can I generate multiple pay stubs?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Save pay stubs to your history, duplicate them for the next pay period, and export all stubs as JSON for backup. Year-to-date tracking helps maintain accuracy across periods.",
        },
      },
      {
        "@type": "Question",
        name: "Can I add my company logo?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Upload your company logo in PNG, JPEG, or SVG format and it will appear on your pay stub and PDF export.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="pay-stub-generator"
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Pay Stub Generator
        </>
      }
      intro={
        <>
          Create professional pay stubs with earnings, deductions, and YTD
          tracking — a free alternative to PayStubCreator and ThePayStubs. No
          sign-up required.
        </>
      }
      tool={<PayStubGeneratorLoader />}
      summary={
        <>
          Generate professional pay stubs with itemized earnings, deductions, and
          year-to-date tracking, then export a print-ready PDF — all in your
          browser. Supports hourly and salary pay periods, federal/state/FICA
          deduction breakdowns, and standard US pay stub layouts. No sign-up, no
          upload, no per-stub fee. A free alternative to PayStubCreator and Real
          Check Stubs for legitimate use cases: replacing a lost stub, contractor
          pay, or household employer records.
        </>
      }
      features={[
        {
          title: <>Hourly &amp; Salary Support</>,
          body: (
            <>
              Generate pay stubs for hourly employees with overtime or salaried
              workers with flat amounts. Supports bonus, commission, and tips.
            </>
          ),
        },
        {
          title: <>Instant PDF Export</>,
          body: (
            <>
              Download professional pay stubs as PDF in one click. Your data never
              leaves your browser — everything is processed locally on your device.
            </>
          ),
        },
        {
          title: <>Standard US Deductions</>,
          body: (
            <>
              One-click setup for Federal, State, Social Security, Medicare,
              401(k), and health insurance deductions. Add custom deductions too.
            </>
          ),
        },
        {
          title: <>Year-to-Date Tracking</>,
          body: (
            <>
              Track cumulative earnings and deductions across pay periods with YTD
              totals on every pay stub. Save stubs to history for easy reference.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}

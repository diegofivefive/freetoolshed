import type { ReactNode } from "react";

export interface FaqItem {
  q: string;
  a: string;
}

export interface HowToStep {
  title: string;
  desc: string;
}

interface ToolContentProps {
  /** e.g. "How to merge PDF files" */
  howToTitle: string;
  steps: HowToStep[];
  /** Optional comparison: header row then body rows. The second column is this site. */
  comparison?: { title: string; head: string[]; rows: string[][]; note?: string };
  /** Plain statements of what the tool can't do. */
  limits?: string[];
  faqs: FaqItem[];
  children?: ReactNode;
}

/** Below-the-tool content for tool pages: intro, steps, comparison, limits and FAQ. */
export function ToolContent({
  howToTitle,
  steps,
  comparison,
  limits,
  faqs,
  children,
}: ToolContentProps) {
  return (
    <div className="mt-14 space-y-12">
      {children}

      <section>
        <h2 className="text-2xl font-semibold tracking-tight">{howToTitle}</h2>
        <ol className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title}>
              <span className="flex size-8 items-center justify-center rounded-full bg-marigold font-heading font-bold text-marigold-foreground">
                {i + 1}
              </span>
              <h3 className="mt-3 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {comparison && (
        <section>
          <h2 className="text-2xl font-semibold tracking-tight">{comparison.title}</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full max-w-4xl text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  {comparison.head.map((cell, i) => (
                    <th key={cell} className={`px-3 py-3 font-semibold first:pl-0 ${i === 1 ? "text-brand" : ""}`}>
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {comparison.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) => (
                      <td
                        key={i}
                        className={`px-3 py-2.5 first:pl-0 ${i === 0 ? "font-medium" : i === 1 ? "text-brand" : "text-muted-foreground"}`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comparison.note && <p className="mt-2 text-xs text-muted-foreground">{comparison.note}</p>}
        </section>
      )}

      {limits && limits.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold tracking-tight">Good to know</h2>
          <ul className="mt-3 max-w-3xl list-disc space-y-2 pl-5 text-muted-foreground marker:text-marigold">
            {limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
        <div className="mt-4 max-w-3xl divide-y divide-border border-y border-border">
          {faqs.map(({ q, a }) => (
            <details key={q} className="py-3">
              <summary className="cursor-pointer font-medium marker:text-brand">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

/** FAQPage structured data from the same list the page shows. */
export function generateFaqJsonLd(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

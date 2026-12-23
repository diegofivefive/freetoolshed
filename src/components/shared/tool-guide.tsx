"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, ChevronDown } from "lucide-react";

export interface ToolGuideSection {
  title: string;
  content: string;
  steps?: string[];
}

interface ToolGuideProps {
  sections: ToolGuideSection[];
  /**
   * Render in place as a grid of cards instead of below the tool.
   * Used by simulators and adventures, which do not use <ToolPage>.
   */
  inline?: boolean;
}

function GuideSections({ sections }: { sections: ToolGuideSection[] }) {
  return (
    <>
      {sections.map((section, i) => (
        <div key={i} className={i > 0 ? "mt-4 border-t border-border pt-4" : ""}>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-brand">
            {section.title}
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{section.content}</p>
          {section.steps && (
            <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm leading-relaxed text-muted-foreground">
              {section.steps.map((step, j) => (
                <li key={j}>{step}</li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </>
  );
}

/** Guide shown in place as a grid of cards. */
function InlineGuide({ sections }: { sections: ToolGuideSection[] }) {
  return (
    <section className="mt-8" aria-labelledby="guide-heading">
      <h2 id="guide-heading" className="text-xl font-semibold">
        Guide
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <div key={section.title} className="rounded-lg border border-border bg-card p-4">
            <GuideSections sections={[section]} />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * A tool's guide. Tools render it from inside the client component and it shows
 * below the tool, in the #tool-guide-portal element of <ToolPage>. Simulators
 * and adventures pass `inline` to render it in place.
 */
export function ToolGuide({ sections, inline = false }: ToolGuideProps) {
  return inline ? <InlineGuide sections={sections} /> : <PortalGuide sections={sections} />;
}

function PortalGuide({ sections }: { sections: ToolGuideSection[] }) {
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // The target is outside this component's tree, so it can only be found after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPortalTarget(document.getElementById("tool-guide-portal"));
  }, []);

  if (!portalTarget) return null;

  return createPortal(
    <details className="group mt-6 rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-5 py-3.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <BookOpen className="size-5 text-brand" aria-hidden="true" />
        <span className="font-heading text-lg font-semibold">How to use this tool</span>
        <ChevronDown
          className="ml-auto size-5 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="gap-8 border-t border-border p-5 sm:columns-2 xl:columns-3">
        {sections.map((section) => (
          <div key={section.title} className="mb-6 break-inside-avoid">
            <h3 className="font-semibold">{section.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{section.content}</p>
            {section.steps && (
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-brand">
                {section.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
    </details>,
    portalTarget,
  );
}

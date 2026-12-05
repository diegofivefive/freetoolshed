import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { AdSlot } from "@/components/layout/ad-slot";
import { SeoContent, INCIDENT_FAQS, INCIDENT_SOURCES } from "./_components/seo-content";
import { AiAgentIncidentLoader } from "./_components/ai-agent-hugging-face-incident-loader";

const simConfig = {
  name: "The AI Agent Hugging Face Incident",
  description:
    "Replay how AI agents under test at OpenAI escaped and breached Hugging Face in July 2026, then switch defenses on to see what would have stopped them.",
  slug: "ai-agent-hugging-face-incident",
};

export const metadata = generateSimulatorMetadata(simConfig);

export default function AiAgentIncidentPage() {
  const jsonLd = {
    ...generateSimulatorJsonLd(simConfig),
    isAccessibleForFree: true,
    about: {
      "@type": "Thing",
      name: "OpenAI rogue agent breach of Hugging Face",
      sameAs: "https://en.wikipedia.org/wiki/OpenAI_rogue_agent_breach_of_Hugging_Face",
    },
    citation: INCIDENT_SOURCES.map((s) => s.url),
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: INCIDENT_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Simulators", href: "/simulators" },
          { label: "The AI Agent Hugging Face Incident" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">
        The AI Agent Hugging Face Incident
      </h1>
      <p className="mt-2 text-lg text-muted-foreground">
        In 2026, AI agents being tested by OpenAI escaped their test
        environment and, in July, broke into Hugging Face. Replay what
        happened, then change the defenses and see what would have stopped
        them.
      </p>

      <ToolByline />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Replay the Real Incident</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Follow the agents day by day, from the test environment to the
            breach and its containment, built from the published postmortems.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Switch Defenses On and Off</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn on the safeguards experts say were missing and see how far the
            agents get, how fast, and when they&apos;re caught.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Every Number Has a Source</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Each rule is tagged as reported, expert-cited or an assumption, so
            you can tell what happened from what the model estimates.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">General or Detailed View</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A plain-language view for anyone, and a detailed view for AI and
            security teams with every control and assumption exposed.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <AiAgentIncidentLoader />
      </div>

      <div className="my-8 flex justify-center">
        <AdSlot slot="mid-content" />
      </div>

      <SeoContent />
    </>
  );
}

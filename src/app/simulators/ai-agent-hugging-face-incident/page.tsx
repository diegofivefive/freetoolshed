import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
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
        environment and, in July, broke into Hugging Face. Watch it unfold
        on a 3D model, then change the defenses and see what would have
        stopped them.
      </p>

      <ToolByline />

      <div className="mt-6">
        <AiAgentIncidentLoader />
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Watch it happen</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ten short chapters follow the agents across a 3D model, from their
            test rooms to the breach and its end. One light is one agent.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Change what was in place</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Switch on the safeguards experts say were missing. They appear on
            the model as barriers, and you see how far the agents get.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Documented or illustrative</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The Evidence view says which parts are documented and which are
            drawn to help you picture them, with a source for each event.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Plain or Technical</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Everyday language for anyone, or system names, precise times and
            editable estimates for people who work in AI and security.
          </p>
        </div>
      </div>

      <SeoContent />
    </>
  );
}

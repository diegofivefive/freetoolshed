import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { SeoContent, POPULATION_FAQS, POPULATION_SOURCES } from "./_components/seo-content";
import { WorldPopulationLoader } from "./_components/world-population-loader";

const simConfig = {
  name: "World Population Simulator",
  description:
    "Explore world population from 1950 to 2100 on a map of 237 countries. Change fertility, life expectancy and migration and see growth, decline and the replacement rate.",
  slug: "world-population",
};

export const metadata = generateSimulatorMetadata(simConfig);

export default function WorldPopulationPage() {
  const jsonLd = {
    ...generateSimulatorJsonLd(simConfig),
    isAccessibleForFree: true,
    about: {
      "@type": "Thing",
      name: "World population",
      sameAs: "https://en.wikipedia.org/wiki/World_population",
    },
    citation: POPULATION_SOURCES.map((s) => s.url),
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: POPULATION_FAQS.map((faq) => ({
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
          { label: "World Population Simulator" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">
        World Population Simulator
      </h1>
      <p className="mt-2 text-lg text-muted-foreground">
        Where is the world&apos;s population heading, and why? Explore growth,
        decline and the replacement rate for every country from 1950 to 2100,
        then change the future and compare it with the UN&apos;s projection.
      </p>

      <ToolByline />

      <div className="mt-6">
        <WorldPopulationLoader />
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Every Country on One Map</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Color the world by growth, children per woman, migration, life
            expectancy, median age or workers per retiree, from 1950 to 2100.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Change the Future</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Switch fertility, life expectancy and migration for one country, a
            region or the world, and watch the map and pyramids respond.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Always Next to the UN</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your scenario is shown against the UN&apos;s projection and its 95%
            range, so you can see how far from the experts you&apos;ve gone.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Religion, Race and Ethnicity</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tabs for Pew&apos;s religion projections to 2070 and for each
            country&apos;s census groups, diversity and people born abroad.
          </p>
        </div>
      </div>

      <SeoContent />
    </>
  );
}

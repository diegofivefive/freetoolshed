import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { SeoContent, NUCLEAR_FAQS, NUCLEAR_SOURCES } from "./_components/seo-content";
import { NuclearExplosionLoader } from "./_components/nuclear-explosion-loader";

const simConfig = {
  name: "Nuclear Explosion Simulator",
  description:
    "See what a nuclear explosion would do to any city, in 3D: flash, blast wave, mushroom cloud, fallout and casualties, checked against 1945 records.",
  slug: "nuclear-explosion",
};

export const metadata = generateSimulatorMetadata(simConfig);

const CARDS = [
  { title: "Any city, in 3D", text: "Search for any city or town. Its buildings, rivers, roads and population load from open maps, and zooming out gives a plain map of roads and towns." },
  { title: "From flash to fallout", text: "Play or drag through the first two days, from the first fraction of a second." },
  { title: "What would help", text: "Compare shelters, masks, clothing and medicines, with what each one does not do, from official guidance." },
  { title: "Stand somewhere", text: "Pick a spot for what happens there and when, and check the model against Hiroshima and Nagasaki." },
];

export default function NuclearExplosionPage() {
  const jsonLd = {
    ...generateSimulatorJsonLd(simConfig),
    isAccessibleForFree: true,
    about: {
      "@type": "Thing",
      name: "Effects of nuclear explosions",
      sameAs: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions",
    },
    citation: NUCLEAR_SOURCES.map((s) => s.url),
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: NUCLEAR_FAQS.map((faq) => ({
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
          { label: "Nuclear Explosion Simulator" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">Nuclear Explosion Simulator</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        Choose a city and a weapon, then watch the flash, blast wave, cloud and
        fallout spread across a 3D model of the real place.
      </p>

      <ToolByline />

      <div className="mt-6">
        <NuclearExplosionLoader />
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map((c) => (
          <div key={c.title} className="rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">{c.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{c.text}</p>
          </div>
        ))}
      </div>

      <SeoContent />
    </>
  );
}

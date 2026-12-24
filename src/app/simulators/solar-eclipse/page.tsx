import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { SeoContent, ECLIPSE_FAQS, ECLIPSE_SOURCES } from "./_components/seo-content";
import { SolarEclipseLoader } from "./_components/solar-eclipse-loader";

const simConfig = {
  name: "Solar Eclipse Simulator",
  description:
    "See a solar eclipse from any place, preview the photo your camera would take, and plan your shots for 2027 and later with local times and exposure settings.",
  slug: "solar-eclipse",
};

export const metadata = generateSimulatorMetadata(simConfig);

const CARDS = [
  { title: "Watch it from anywhere", text: "Eleven eclipses with the changing sky, the Moon's shadow and the corona, and each stage explained." },
  { title: "Preview your photo", text: "Choose a lens, exposure and filter, and see the frame you would get, including blur and burned-out highlights." },
  { title: "Start from a setup", text: "Six setups from a phone to a telescope, each with gear, settings, an example result and its weak point." },
  { title: "Plan and explore", text: "Local times, a printable shot list, the shadow seen from space, and seven experiments to try." },
];

export default function SolarEclipsePage() {
  const jsonLd = {
    ...generateSimulatorJsonLd(simConfig),
    isAccessibleForFree: true,
    about: {
      "@type": "Thing",
      name: "Solar eclipse",
      sameAs: "https://en.wikipedia.org/wiki/Solar_eclipse",
    },
    citation: ECLIPSE_SOURCES.map((s) => s.url),
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: ECLIPSE_FAQS.map((faq) => ({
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
          { label: "Solar Eclipse Simulator" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">Solar Eclipse Simulator</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        See an eclipse from the place you choose, preview the photo your camera
        would take, and plan the day.
      </p>

      <ToolByline />

      <div className="mt-6">
        <SolarEclipseLoader />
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

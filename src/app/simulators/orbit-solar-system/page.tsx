import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { SeoContent, ORBIT_FAQS } from "./_components/seo-content";
import { OrbitSimulatorLoader } from "./_components/orbit-simulator-loader";

const simConfig = {
  name: "Orbit Solar System Simulator",
  description:
    "Fly through a true-scale 3D solar system with the planets, 44 moons, dwarf planets, Halley's Comet and six spacecraft where they really are for any date, among 9,096 real stars.",
  slug: "orbit-solar-system",
};

export const metadata = generateSimulatorMetadata(simConfig);

export default function OrbitSolarSystemPage() {
  const jsonLd = generateSimulatorJsonLd(simConfig);
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: ORBIT_FAQS.map((faq) => ({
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
          { label: "Orbit Solar System Simulator" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">
        Orbit Solar System Simulator
      </h1>
      <p className="mt-2 text-lg text-muted-foreground">
        A true-scale 3D solar system where every planet, moon and spacecraft is
        where it really is for the date you pick. Free, runs in your browser,
        no sign-up required.
      </p>

      <ToolByline />

      <div className="mt-6">
        <OrbitSimulatorLoader />
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Real Positions, Any Date</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Planets from the VSOP87 theory, the Moon from ELP-2000/82 and moons
            checked against NASA JPL data. Run time forward or back up to 10
            years a second.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">True Scale</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Distances are never squeezed. A Body size slider enlarges the
            planets for an overview, then you fly in to see them at their real
            size.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">65 Worlds to Visit</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The Sun, 8 planets, 5 dwarf planets, 44 moons, Halley&apos;s Comet
            and 6 spacecraft, including both Voyagers and the James Webb Space
            Telescope.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Tour, Quiz &amp; Overlays</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Take the guided tour, try the quiz, compare sizes, or switch on the
            habitable zone, frost line, heliosphere, Hill sphere and Roche
            limit.
          </p>
        </div>
      </div>

      <SeoContent />
    </>
  );
}

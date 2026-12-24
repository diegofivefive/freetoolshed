import { generateSimulatorMetadata, generateSimulatorJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { SeoContent, TELESCOPE_FAQS, TELESCOPE_SOURCES } from "./_components/seo-content";
import { TelescopeDesignerLoader } from "./_components/telescope-designer-loader";

const simConfig = {
  name: "Newtonian Telescope Designer",
  description:
    "Design a Newtonian telescope: mirrors, focuser, eyepieces, Barlows and cameras, drawn to scale, with a preview of what you'd see and photograph.",
  slug: "newtonian-telescope-designer",
};

export const metadata = generateSimulatorMetadata(simConfig);

const CARDS = [
  { title: "Drawn to scale", text: "Move a slider and the tube, mirrors, light path and every dimension redraw, in millimeters or inches." },
  { title: "Look through it", text: "See Andromeda, the Moon, Jupiter, Saturn and 20 other targets as your eyepiece would show them under your sky." },
  { title: "Attach a camera", text: "21 cameras, with or without a tracking mount. See the frame, star trails, stacking needs and a simulated photo." },
  { title: "Check it before you build", text: "It warns when a camera can't reach focus or a secondary is too small, and offers a fix." },
];

export default function NewtonianTelescopeDesignerPage() {
  const jsonLd = {
    ...generateSimulatorJsonLd(simConfig),
    isAccessibleForFree: true,
    about: {
      "@type": "Thing",
      name: "Newtonian telescope",
      sameAs: "https://en.wikipedia.org/wiki/Newtonian_telescope",
    },
    citation: TELESCOPE_SOURCES.map((s) => s.url),
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: TELESCOPE_FAQS.map((faq) => ({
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
          { label: "Newtonian Telescope Designer" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">Newtonian Telescope Designer</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        Choose the mirrors, focuser, eyepieces and camera, and see the telescope
        and its views change as you go.
      </p>

      <ToolByline />

      <div className="mt-6">
        <TelescopeDesignerLoader />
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

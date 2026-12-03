import { generateToolMetadata, generateToolJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { SeoContent, STARMIND_FAQS } from "./_components/seo-content";
import { StarmindSkySimulatorLoader } from "./_components/starmind-sky-simulator-loader";
import { AdSlot } from "@/components/layout/ad-slot";

const toolConfig = {
  name: "Starmind Night Sky Simulator",
  description:
    "See how SpaceX's 1 million Starmind satellites would fill the night sky from any location, with real stars, the Moon, planets, light pollution and an adjustable brightness model.",
  slug: "starmind-sky-simulator",
  paidAlternative: "SkySafari",
};

export const metadata = generateToolMetadata(toolConfig);

export default function StarmindSkySimulatorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: STARMIND_FAQS.map((faq) => ({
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
          { label: "Starmind Night Sky Simulator" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">
        Free Starmind Night Sky Simulator
      </h1>
      <p className="mt-2 text-lg text-muted-foreground">
        See how SpaceX&apos;s FCC-approved constellation of 1 million orbital
        data center satellites would change the night sky where you live. A
        free alternative to SkySafari for exploring satellite skies. No sign-up
        required.
      </p>

      <ToolByline />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">0 to 1,000,000 Satellites</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Slide from today&apos;s sky to the full constellation, or follow
            the deployment timeline anchored to the FCC&apos;s 2035 and 2040
            milestones.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Real Orbits &amp; Shadow</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Six approved shells (30° and sun-synchronous, 500–1,002 km) with
            Earth&apos;s shadow, so only sunlit satellites shine, just as in
            the real sky.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Physics-Based Brightness</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Magnitudes come from size, reflectivity, distance and sun angle,
            compared directly with the ISS. Slide to dimmer, mitigated designs.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Any Location, Any Night</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a place on a spinning globe and set the date, horizon and
            light pollution. Real stars, Moon and planets are placed for that
            moment.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <StarmindSkySimulatorLoader />
      </div>

      <div className="my-8 flex justify-center">
        <AdSlot slot="mid-content" />
      </div>

      <SeoContent />
    </>
  );
}

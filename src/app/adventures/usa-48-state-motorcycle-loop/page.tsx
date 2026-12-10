import { generateAdventureMetadata, generateAdventureJsonLd } from "@/lib/seo";
import { ToolByline } from "@/components/shared/tool-byline";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { AdSlot } from "@/components/layout/ad-slot";
import { SeoContent, LOOP_FAQS } from "./_components/seo-content";
import { ROUTE_TOTALS, SIGNATURE_ROADS } from "./_components/route-data";
import { Usa48LoopLoader } from "./_components/usa-48-loop-loader";

const tripConfig = {
  name: "48-State Motorcycle Loop",
  description:
    "A 15,400-mile motorcycle loop through all 48 contiguous states on back roads, with one signature riding road in every state and a 46-day plan.",
  slug: "usa-48-state-motorcycle-loop",
};

export const metadata = generateAdventureMetadata(tripConfig);

export default function Usa48StateMotorcycleLoopPage() {
  const jsonLd = generateAdventureJsonLd({
    ...tripConfig,
    touristType: "Motorcycle touring",
    itinerary: SIGNATURE_ROADS.map((r) => ({ name: `${r.name}, ${r.state}`, description: r.note })),
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: LOOP_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
  const interstateShare = ((100 * ROUTE_TOTALS.interstateMiles) / ROUTE_TOTALS.miles).toFixed(1);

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
          { label: "Adventures", href: "/adventures" },
          { label: "48-State Motorcycle Loop" },
        ]}
      />

      <h1 className="text-3xl font-bold tracking-tight">48-State Motorcycle Loop</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        All 48 contiguous states in one {ROUTE_TOTALS.miles.toLocaleString("en-US")}-mile
        loop from El Dorado, Kansas, near Wichita: one signature motorcycle road
        in every state, joined on back roads, with a day-by-day plan and free GPX
        files.
      </p>

      <ToolByline />

      <div className="mt-6">
        <Usa48LoopLoader />
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">One Road in Every State</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The Dragon, the Million Dollar Highway, Beartooth, Big Sur, the
            Kancamagus and 43 more, linked in the most efficient order.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Back Roads First</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Only {interstateShare}% of the loop is on interstates. Highways are
            used only where they clearly save time.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Checked for Gravel</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Every mile was scanned for unpaved surfaces and rerouted around
            them; about 0.1 mile is flagged in the whole loop.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Ready for Your GPS</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Exact daily tracks for phone apps, plus trips built for the Garmin
            zūmo XT with silent shaping points.
          </p>
        </div>
      </div>

      <div className="my-8 flex justify-center">
        <AdSlot slot="mid-content" />
      </div>

      <SeoContent />
    </>
  );
}

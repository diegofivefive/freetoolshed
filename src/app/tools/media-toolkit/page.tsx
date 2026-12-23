import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ToolByline } from "@/components/shared/tool-byline";
import { generateFaqJsonLd } from "@/components/shared/tool-content";
import { ToolIcon } from "@/components/shared/tool-icon";
import { ToolList } from "@/components/shared/tool-list";
import { generatePageMetadata } from "@/lib/seo";
import { TOOLS } from "@/lib/tools";
import { ENGINE_FAQS } from "./_components/media-tool-content";

export const metadata = generatePageMetadata({
  title: "Free Media Toolkit Online — No Sign Up",
  description:
    "Convert, trim, merge and compress audio, video and images in your browser. A free alternative to Adobe Media Encoder for everyday jobs. No sign-up required.",
  path: "/tools/media-toolkit",
});

const FAQS = [
  ...ENGINE_FAQS,
  {
    q: "Is it as fast as a desktop program?",
    a: "No. Jobs that copy tracks, such as a fast video cut or saving the original audio, take seconds. Re-encoding video uses one processor core and is several times slower than a program such as HandBrake. Short clips are fine, and long HD videos are better done on the desktop.",
  },
  {
    q: "Which browsers work?",
    a: "Current versions of Chrome, Edge and Firefox. Safari should work too, but gets less testing. A computer is best for video, because phones have less memory.",
  },
];

export default function MediaToolkitPage() {
  const tools = TOOLS.filter((tool) => tool.slug.startsWith("media-toolkit/"));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free Media Toolkit",
    description: "Free browser-based tools for converting, trimming, merging and compressing audio, video and images.",
    url: "https://freetoolshed.com/tools/media-toolkit",
  };

  return (
    <>
      {[jsonLd, generateFaqJsonLd(FAQS)].map((data, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
      ))}
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: "Media Toolkit" }]} />
      <header className="flex items-start gap-4">
        <ToolIcon icon="Clapperboard" category="media" size="lg" className="hidden sm:inline-flex" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Free Media Toolkit</h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            Ten small tools for audio, video and images, each made for one job. Files are processed in your browser and never uploaded.
          </p>
        </div>
      </header>

      <ToolList tools={tools} className="mt-6 rounded-2xl border border-border bg-card p-3" />
      <ToolByline />

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
        <div className="mt-4 max-w-3xl divide-y divide-border border-y border-border">
          {FAQS.map(({ q, a }) => (
            <details key={q} className="py-3">
              <summary className="cursor-pointer font-medium marker:text-brand">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

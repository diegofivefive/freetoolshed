import { generatePageMetadata } from "@/lib/seo";
import { TOOLS } from "@/lib/tools";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ToolByline } from "@/components/shared/tool-byline";
import { ToolIcon } from "@/components/shared/tool-icon";
import { ToolList } from "@/components/shared/tool-list";
import { SeoContent } from "./_components/seo-content";

export const metadata = generatePageMetadata({
  title: "Free Media Toolkit Online — No Sign Up",
  description:
    "Merge, convert, compress, and trim audio and video files — all in your browser. A free alternative to Adobe Media Encoder. No sign-up required.",
  path: "/tools/media-toolkit",
});

export default function MediaToolkitPage() {
  const tools = TOOLS.filter((tool) => tool.slug.startsWith("media-toolkit/"));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free Media Toolkit",
    description:
      "A collection of free browser-based tools for merging, converting, compressing, and trimming audio and video files.",
    url: "https://freetoolshed.com/tools/media-toolkit",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Media Toolkit" },
        ]}
      />
      <header className="flex items-start gap-4">
        <ToolIcon icon="Clapperboard" category="media" size="lg" className="hidden sm:inline-flex" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Free Media Toolkit</h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            Merge, convert, compress, and trim audio and video files — a free
            alternative to Adobe Media Encoder. Your files are processed in the
            browser tab and never uploaded.
          </p>
        </div>
      </header>

      <ToolList tools={tools} className="mt-6 rounded-2xl border border-border bg-card p-3" />
      <ToolByline />
      <SeoContent />
    </>
  );
}

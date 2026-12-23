import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ToolDirectory } from "@/app/_components/tool-directory";
import { generatePageMetadata } from "@/lib/seo";
import { TOOLS } from "@/lib/tools";

export const metadata = generatePageMetadata({
  title: "All Free Online Tools — No Sign Up, No Ads",
  description:
    "Every free tool in the shed: PDF, invoices, resumes, images, audio, video, calculators and developer utilities. They run in your browser, with no sign up and no ads.",
  path: "/tools",
});

export default function ToolsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: TOOLS.map((tool, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: tool.name,
      url: `https://freetoolshed.com/tools/${tool.slug}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Tools" }]} />
      <h1 className="text-4xl font-bold tracking-tight">All tools</h1>
      <p className="mt-2 mb-6 max-w-2xl text-lg text-muted-foreground">
        Pick one and start. Nothing to install, and nothing you open here is
        uploaded.
      </p>
      <ToolDirectory />
    </>
  );
}

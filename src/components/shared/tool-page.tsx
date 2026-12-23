import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { ToolByline } from "@/components/shared/tool-byline";
import { ToolIcon } from "@/components/shared/tool-icon";
import { ToolList } from "@/components/shared/tool-list";
import { getRelatedTools, getTool } from "@/lib/tools";

export interface ToolFeature {
  title: ReactNode;
  body: ReactNode;
}

interface ToolPageProps {
  /** Slug from lib/tools.ts. Sets the icon, tint and related tools. */
  slug: string;
  /** The h1. */
  title: ReactNode;
  intro: ReactNode;
  /** The tool itself (a loader component). */
  tool: ReactNode;
  /** One-paragraph summary shown under the tool. */
  summary?: ReactNode;
  features?: ToolFeature[];
  /** schema.org objects to embed. */
  jsonLd?: object[];
  /** Defaults to Home / Tools / tool name. */
  breadcrumbs?: BreadcrumbItem[];
  /** Long-form content below the tool. */
  children?: ReactNode;
}

/**
 * The page every tool uses. The tool comes right after a short header and gets
 * the full width; the guide, summary and long-form content sit below it.
 */
export function ToolPage({
  slug,
  title,
  intro,
  tool,
  summary,
  features = [],
  jsonLd = [],
  breadcrumbs,
  children,
}: ToolPageProps) {
  const entry = getTool(slug);

  return (
    <>
      {jsonLd.map((data, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      ))}

      <Breadcrumbs
        items={
          breadcrumbs ?? [
            { label: "Home", href: "/" },
            { label: "Tools", href: "/tools" },
            { label: entry?.name ?? slug },
          ]
        }
      />

      <header className="flex items-start gap-4">
        <ToolIcon
          icon={entry?.icon ?? "Wrench"}
          category={entry?.category}
          size="lg"
          className="hidden sm:inline-flex"
        />
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">{intro}</p>
        </div>
        <p className="ml-auto hidden shrink-0 items-center gap-2 pt-2 text-sm text-muted-foreground xl:flex">
          <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          {entry?.category === "calculator" ? "Runs in your browser" : "Files stay on your device"}
        </p>
      </header>

      <div className="mt-6">{tool}</div>

      {/* Filled by <ToolGuide> from inside the tool. */}
      <div id="tool-guide-portal" />

      {(summary || features.length > 0) && (
        <section className="mt-14 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">What it does</h2>
            {summary && <p className="mt-3 leading-relaxed text-muted-foreground">{summary}</p>}
            <ToolByline />
          </div>
          <dl className="grid content-start gap-x-8 gap-y-5 sm:grid-cols-2">
            {features.map((feature, i) => (
              <div key={i}>
                <dt className="font-semibold">{feature.title}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{feature.body}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {children}

      <section className="mt-16 border-t border-border pt-8">
        <h2 className="text-2xl font-semibold tracking-tight">Related tools</h2>
        <ToolList tools={getRelatedTools(slug)} className="-mx-2.5 mt-4" />
      </section>
    </>
  );
}

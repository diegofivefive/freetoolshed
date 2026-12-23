import type { ReactNode } from "react";
import Link from "next/link";
import { ToolIcon } from "@/components/shared/tool-icon";
import { ToolList } from "@/components/shared/tool-list";
import { TOOLS, TOOL_CATEGORIES } from "@/lib/tools";

/** The framed list that holds the sections. */
export function SectionBoard({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-lg border border-black bg-card dark:border-border">{children}</div>;
}

/** One section: its name and what it is for on black, what is in it beside that. */
export function SectionRow({
  id,
  title,
  body,
  href,
  children,
}: {
  id: string;
  title: string;
  body: string;
  /** Makes the title a link to the section's own page. */
  href?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="group/row grid scroll-mt-16 lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[21rem_minmax(0,1fr)]"
    >
      <div className="on-black dark border-white/15 px-5 py-4 lg:border-b lg:py-5 lg:group-last/row:border-b-0">
        <h2 id={`${id}-heading`} className="text-xl font-bold tracking-tight">
          {href ? (
            <Link
              href={href}
              className="rounded-sm underline decoration-brass decoration-2 underline-offset-4 outline-none hover:text-brass focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </h2>
        <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      <div className="border-border p-2.5 sm:p-3 lg:border-b lg:group-last/row:border-b-0">{children}</div>
    </section>
  );
}

/** Every tool category as a section. */
export function ToolSections() {
  return TOOL_CATEGORIES.map((category) => (
    <SectionRow key={category.id} id={category.id} title={category.name} body={category.blurb}>
      <ToolList tools={TOOLS.filter((tool) => tool.category === category.id)} />
    </SectionRow>
  ));
}

/** Simulators or adventures, in the same rows as tools. */
export function PageList({ items }: { items: { href: string; name: string; short: string; icon: string }[] }) {
  return (
    <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="flex h-full items-center gap-3 rounded-lg p-2 outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ToolIcon icon={item.icon} category="image" />
            <span className="min-w-0">
              <span className="block font-medium leading-snug">{item.name}</span>
              <span className="block text-sm leading-snug text-muted-foreground">{item.short}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

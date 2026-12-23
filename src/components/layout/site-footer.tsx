import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { TOOL_CATEGORIES } from "@/lib/tools";

const linkClass =
  "rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

const COLUMNS = [
  {
    title: "Tools",
    links: TOOL_CATEGORIES.map(({ id, name }) => ({ href: `/tools#${id}`, label: name })),
  },
  {
    title: "Explore",
    links: [
      { href: "/simulators", label: "Simulators" },
      { href: "/adventures", label: "Adventures" },
    ],
  },
  {
    title: "Site",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-card">
      <div className="mx-auto grid max-w-[108rem] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <p className="flex items-center gap-2.5 font-heading text-lg font-bold">
            <Logo className="size-6" />
            Free Tool Shed
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Everyday tools that run in your browser. No ads, no accounts, and
            your files never leave your computer.
          </p>
          <p className="mt-6 text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Free Tool Shed
          </p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="font-semibold">{column.title}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {column.links.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className={linkClass}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}

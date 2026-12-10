import Link from "next/link";
import { Wrench } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function SiteNav() {
  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-heading text-lg font-semibold">
          <Wrench className="size-5 text-brand" />
          <span>Free Tool Shed</span>
        </Link>

        {/* About and Contact are also in the footer, so phones show only Simulators and Adventures. */}
        <div className="flex items-center gap-1">
          <Link
            href="/simulators"
            className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Simulators
          </Link>
          <Link
            href="/adventures"
            className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Adventures
          </Link>
          <Link
            href="/about"
            className="hidden rounded-md px-3 py-1.5 sm:inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            About
          </Link>
          <Link
            href="/contact"
            className="hidden rounded-md px-3 py-1.5 sm:inline-block text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Contact
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </nav>
  );
}

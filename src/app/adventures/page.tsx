import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { generatePageMetadata } from "@/lib/seo";
import { ADVENTURES } from "@/lib/adventures";

export const metadata = generatePageMetadata({
  title: "Adventures — Free Route Maps and Trip Plans",
  description:
    "Planned motorcycle and road-trip routes with interactive maps, day-by-day plans and free GPX downloads for Garmin and phone navigation apps.",
  path: "/adventures",
});

export default function AdventuresPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Adventures" }]} />

      <h1 className="text-3xl font-bold tracking-tight">Adventures</h1>
      <p className="mt-2 max-w-3xl text-lg text-muted-foreground">
        Long routes planned properly: the best roads in each region, linked in
        the most efficient order, split into realistic days, and checked for
        gravel. Every route has an interactive map and free GPX files.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {ADVENTURES.map((trip) => (
          <Link
            key={trip.slug}
            href={`/adventures/${trip.slug}`}
            rel={trip.badge ? "nofollow" : undefined}
          >
            <Card className="h-full transition-colors hover:border-brand/50 hover:bg-muted/50">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{trip.name}</CardTitle>
                  <Badge variant="secondary" className="text-xs">
                    {trip.badge ?? trip.kind}
                  </Badge>
                </div>
                <CardDescription>{trip.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}

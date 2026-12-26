import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { generatePageMetadata } from "@/lib/seo";
import { SIMULATORS } from "@/lib/simulators";

export const metadata = generatePageMetadata({
  title: "Free Online Simulators — Explore Real Events and Science",
  description:
    "Interactive simulators that run in your browser: explore real science and real-world events, change the assumptions, and see what happens. Free, no sign up.",
  path: "/simulators",
});

export default function SimulatorsPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Simulators" }]} />

      <h1 className="text-3xl font-bold tracking-tight">Simulators</h1>
      <p className="mt-2 max-w-3xl text-lg text-muted-foreground">
        Interactive models of real science and real-world events. Change the
        settings, replay what happened, and explore what could have happened
        instead. Everything runs in your browser, though the
        nuclear explosion simulator loads maps of most cities from public servers.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {SIMULATORS.map((sim) => (
          <Link
            key={sim.slug}
            href={`/simulators/${sim.slug}`}
            rel={sim.badge ? "nofollow" : undefined}
          >
            <Card className="h-full transition-colors hover:border-brand/50 hover:bg-muted/50">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{sim.name}</CardTitle>
                  <Badge variant="secondary" className="text-xs">
                    {sim.badge ?? sim.topic}
                  </Badge>
                </div>
                <CardDescription>{sim.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}

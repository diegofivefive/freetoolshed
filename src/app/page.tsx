import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/shared/tool-icon";
import { Pegboard } from "@/app/_components/pegboard-hero";
import { ToolDirectory } from "@/app/_components/tool-directory";
import { SIMULATORS } from "@/lib/simulators";
import { ADVENTURES } from "@/lib/adventures";

const PROMISES = [
  {
    title: "It really is free",
    body: "No trial, no paid tier, no watermark and no ads. The tools run on your computer, so they cost us almost nothing to offer.",
  },
  {
    title: "Your files stay with you",
    body: "Documents, photos, audio and video are opened and processed in the browser tab. They are never uploaded to us or anyone else.",
  },
  {
    title: "Open it and start",
    body: "No account and no email address. Tools that keep drafts save them in your own browser, ready for next time.",
  },
];

export default function HomePage() {
  return (
    <main className="flex-1">
      <section className="mx-auto grid w-full max-w-[108rem] items-center gap-10 px-4 pt-8 pb-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,40rem)] lg:gap-16 lg:px-8 lg:pt-14 2xl:grid-cols-[minmax(0,1fr)_minmax(0,54rem)]">
        <div>
          <h1 className="max-w-[13ch] text-5xl leading-[0.98] font-extrabold tracking-tight sm:text-6xl xl:text-7xl">
            Borrow any tool. Keep your files.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Free Tool Shed does the everyday jobs people pay software
            subscriptions for: invoices, resumes, PDFs, audio, video and more. It
            all runs in your browser, with no sign-up and no ads.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="h-11 px-5 text-base" render={<Link href="#tools" />} nativeButton={false}>
              Browse the tools
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 px-5 text-base"
              render={<Link href="/simulators" />}
              nativeButton={false}
            >
              Try a simulator
            </Button>
          </div>
        </div>
        <Pegboard />
      </section>

      <section id="tools" className="scroll-mt-14 border-y border-border bg-card">
        <div className="mx-auto w-full max-w-[108rem] px-4 pt-12 pb-6 sm:px-6 lg:px-8">
          <h2 className="mb-5 text-3xl font-bold tracking-tight">Everything in the shed</h2>
          <ToolDirectory />
        </div>
      </section>

      <section className="mx-auto w-full max-w-[108rem] px-4 pt-16 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold tracking-tight">Simulators and adventures</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Not everything here is for work. Fly through the solar system, change
          the future of the world&apos;s population, or plan a ride through 48
          states.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ...SIMULATORS.map((sim) => ({ ...sim, href: `/simulators/${sim.slug}` })),
            ...ADVENTURES.map((trip) => ({ ...trip, href: `/adventures/${trip.slug}` })),
          ].map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex h-full gap-4 rounded-2xl border border-border bg-card p-4 outline-none transition-colors hover:border-brand focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ToolIcon icon={item.icon} />
                <span>
                  <span className="block font-semibold">{item.name}</span>
                  <span className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-[108rem] px-4 pt-16 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold tracking-tight">How it stays simple</h2>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          {PROMISES.map((promise) => (
            <div key={promise.title} className="border-t-4 border-brass pt-4">
              <h3 className="font-heading text-xl font-semibold">{promise.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{promise.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 max-w-2xl text-muted-foreground">
          Missing something you&apos;d otherwise pay for?{" "}
          <Link href="/contact" className="font-medium text-brand underline underline-offset-4">
            Tell us which tool to build next
          </Link>
          .
        </p>
      </section>
    </main>
  );
}

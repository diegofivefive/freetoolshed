import Link from "next/link";
import { PageList, SectionBoard, SectionRow, ToolSections } from "@/app/_components/tool-sections";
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
    <main className="-mb-16 flex-1">
      <div className="mx-auto w-full max-w-[108rem] px-4 pt-6 pb-14 sm:px-6 lg:px-8 lg:pt-8">
        <div className="mb-6 grid items-end gap-x-12 gap-y-3 lg:grid-cols-[auto_minmax(0,27rem)] lg:justify-between">
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight xl:text-5xl">
            Borrow any tool. Keep your files.
          </h1>
          <p className="leading-relaxed text-muted-foreground">
            Free tools for the everyday jobs people pay software subscriptions
            for. Pick one and it opens in your browser, with no sign-up and no ads.
          </p>
        </div>

        <SectionBoard>
          <ToolSections />
          <SectionRow
            id="simulators"
            title="Simulators"
            href="/simulators"
            body="Working models of real science and real events. Change the settings and see what happens."
          >
            <PageList items={SIMULATORS.map((sim) => ({ ...sim, href: `/simulators/${sim.slug}` }))} />
          </SectionRow>
          <SectionRow
            id="adventures"
            title="Adventures"
            href="/adventures"
            body="Trips planned in full, with an interactive map, a day-by-day plan and files for your GPS."
          >
            <PageList items={ADVENTURES.map((trip) => ({ ...trip, href: `/adventures/${trip.slug}` }))} />
          </SectionRow>
        </SectionBoard>
      </div>

      <section className="bg-steel text-steel-foreground">
        <div className="mx-auto w-full max-w-[108rem] px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight">How it stays simple</h2>
          <div className="mt-6 grid gap-8 md:grid-cols-3">
            {PROMISES.map((promise) => (
              <div key={promise.title}>
                <h3 className="font-heading text-xl font-semibold">{promise.title}</h3>
                <p className="mt-2 max-w-prose leading-relaxed opacity-85">{promise.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8">
            Missing something you&apos;d otherwise pay for?{" "}
            <Link
              href="/contact"
              className="rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-brass"
            >
              Tell us which tool to build next
            </Link>
            .
          </p>
        </div>
      </section>
    </main>
  );
}

import { Separator } from "@/components/ui/separator";

export const STARMIND_FAQS: { q: string; a: string }[] = [
  {
    q: "What is Starmind?",
    a: "Starmind is SpaceX's planned constellation of orbital AI data center satellites. On November 25, 2026 the FCC authorized up to 1,000,000 of them, in six 50 km-thick shells between 500 and 1,002 km altitude, at 30° and sun-synchronous inclinations.",
  },
  {
    q: "How bright will Starmind satellites be?",
    a: "Each satellite is roughly 75 m by 30 m, with about 800–1,500 m² of cross-section. With ISS-like surfaces (the simulator's default), one overhead at 575 km is about magnitude −1.7, brighter than Sirius. That's still about 2.9 times fainter than the whole ISS, which is much larger. Real brightness depends on coatings and how the solar panels are angled, so the simulator lets you slide from 2.5× brighter to 600× dimmer than the ISS.",
  },
  {
    q: "How many Starmind satellites would I see at night?",
    a: "With all 1,000,000 deployed, a dark rural site at dusk shows tens of thousands brighter than the naked-eye limit, many times more than the roughly 2,000–3,000 stars visible at once. Even when the satellites are made 100 times dimmer, the count stays high, because most of them are sunlit around dawn and dusk.",
  },
  {
    q: "Why are so many satellites visible at dusk and dawn?",
    a: "A satellite is visible when it's in sunlight while you are in darkness. Shortly after sunset and before sunrise, satellites hundreds of kilometres up are still sunlit. The sun-synchronous Starmind shells ride the day/night line in dawn–dusk orbits, so they stay sunlit almost all the time.",
  },
  {
    q: "When will the satellites be launched?",
    a: "First launches have been targeted for late 2027 on Starship, with about 30–50 satellites per flight. The FCC requires 100,000 in orbit by November 2035 and all 1,000,000 by November 25, 2040. The simulator's timeline is an illustrative ramp anchored to those milestones.",
  },
  {
    q: "Are the stars, Moon and planets accurate?",
    a: "Yes, to within a few arcminutes. The sky uses the Yale Bright Star Catalog (8,404 stars to magnitude 6.5), and standard orbital formulas place the Sun, Moon and planets. Sky brightness from twilight, moonlight and light pollution sets how faint a star you can see.",
  },
  {
    q: "Which parts of the simulation are assumptions?",
    a: "How satellites are split among the six shells, the order they're launched in, and the pace of the deployment curve haven't been published. The simulator labels them as assumptions and lets you change the split and fill order. Satellite positions are a model of the constellation, not live tracking data.",
  },
  {
    q: "Is this simulator free? Do I need an account?",
    a: "It's completely free, with no sign-up and nothing to install. Everything runs in your browser using WebGL 2, and no data is sent to a server.",
  },
];

export function SeoContent() {
  return (
    <div className="mt-16 space-y-12">
      <Separator />

      <section>
        <h2 className="text-2xl font-semibold">
          See What 1 Million Starmind Satellites Would Do to the Night Sky
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          SpaceX&apos;s Starmind constellation of orbital data centers was
          approved by the FCC for up to one million satellites, each far larger
          than a Starlink satellite. This free simulator puts you under a
          realistic night sky (real stars, Moon, planets and light pollution)
          and lets you add the satellites one shell at a time. You can watch
          how many would be visible from your location, how bright they would
          be, and how the sky changes as deployment ramps up toward 2040.
          Planetarium apps like SkySafari and Stellarium show today&apos;s sky;
          this tool shows the sky Starmind would create.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>Up to 1,000,000 satellites animated in real time</li>
          <li>Six FCC-approved shells: 30° and sun-synchronous</li>
          <li>Earth&apos;s shadow and sunset-reddened satellites</li>
          <li>Physics-based brightness (diffuse-sphere model)</li>
          <li>Brightness slider from 2.5× brighter to 600× dimmer than the ISS</li>
          <li>Deployment timeline anchored to FCC milestones</li>
          <li>8,404 real stars, plus the Moon and planets</li>
          <li>Twilight, moonlight and Bortle light pollution</li>
          <li>Seven horizons: prairie, forest, suburb, city and more</li>
          <li>Spinning globe location picker showing orbit shells</li>
          <li>Normal, fisheye and whole-sky views</li>
          <li>Long-exposure satellite trails</li>
          <li>Click any satellite for altitude, distance and magnitude</li>
          <li>Live counts: satellites vs. natural stars visible</li>
          <li>Time controls from real time up to 3600×</li>
          <li>Runs offline in your browser, no sign-up</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">How to Use the Simulator</h2>
        <ol className="mt-4 space-y-4">
          {[
            {
              title: "1. Choose where you are",
              desc: "Pick a preset location, type latitude and longitude, or click a spot on the spinning globe. The horizon and light pollution can be set separately.",
            },
            {
              title: "2. Pick a date and time",
              desc: "Use the date picker and the time-of-night slider, or jump to Dusk, Midnight or Dawn. Satellites are most numerous around dusk and dawn.",
            },
            {
              title: "3. Set how many satellites are up",
              desc: "Follow the deployment timeline from 2027 to 2040, or switch to Manual count and drag from 0 to 1,000,000.",
            },
            {
              title: "4. Explore brightness",
              desc: "Start with ISS-like surfaces, then use the brightness slider to see how dark coatings or other mitigations would change the sky.",
            },
            {
              title: "5. Look around and identify satellites",
              desc: "Drag to look around and scroll to zoom. Click a moving light to see its shell, altitude, distance and magnitude, compared with the real ISS.",
            },
          ].map((step) => (
            <li key={step.title}>
              <p className="font-medium">{step.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-xl font-semibold">
          Starmind Simulator vs. Planetarium Apps
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="py-2 pr-4 font-semibold">Feature</th>
                <th className="py-2 pr-4 font-semibold">Free Tool Shed</th>
                <th className="py-2 font-semibold">
                  Typical planetarium apps (SkySafari, Stellarium)
                </th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              {[
                ["Price", "Free", "Free to paid, depending on app and edition"],
                ["Install or account needed", "No, runs in the browser", "Usually an app install"],
                ["Simulates a future 1M-satellite constellation", "Yes", "No, shows current satellites"],
                ["Deployment timeline to 2040", "Yes", "No"],
                ["Adjustable satellite brightness", "Yes", "No"],
                ["Naked-eye satellite vs. star counts", "Yes", "No"],
                ["Real stars, Moon and planets", "Yes (8,404 stars)", "Yes (much larger catalogs)"],
                ["Light pollution control", "Yes (Bortle 1–9)", "Varies by app"],
              ].map((row) => (
                <tr key={row[0]} className="border-b border-border/50">
                  {row.map((cell, i) => (
                    <td
                      key={i}
                      className={`py-2 ${i < row.length - 1 ? "pr-4" : ""} ${
                        i === 1 ? "font-medium text-foreground" : ""
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Sources</h2>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
          FCC authorization coverage (Spaceflight Now, New Atlas, Engadget,
          November 2026); the brightness model and shell reconstruction from
          &ldquo;Rings in the Sky&rdquo; (arXiv 2608.02757); the Yale Bright
          Star Catalog, 5th edition; Natural Earth map data; and d3-celestial
          constellation lines. Full details are in the simulator&apos;s
          &ldquo;About the data &amp; assumptions&rdquo; panel.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {STARMIND_FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group rounded-lg border border-border px-4 py-3"
            >
              <summary className="cursor-pointer font-medium">{faq.q}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

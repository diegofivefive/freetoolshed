import { Separator } from "@/components/ui/separator";

// Figures here come from the simulator's engine (_sim/src/engine.js).

export const NUCLEAR_FAQS: { q: string; a: string }[] = [
  {
    q: "How far does the damage from a nuclear bomb reach?",
    a: "It depends on the size and the height of the explosion. In this model, a 90 kiloton warhead exploding in the air flattens homes about 1.8 miles away, causes third-degree burns on bare skin out to about 2.8 miles, and breaks windows out to about 5 miles. At 800 kilotons those distances are about 3.8, 6 and 11 miles.",
  },
  {
    q: "Does a bomb ten times as powerful do ten times the damage?",
    a: "No. Blast distances grow with the cube root of the power, so ten times the power reaches a little over twice as far and covers under five times the area.",
  },
  {
    q: "How long after the flash does the blast arrive?",
    a: "The light is instant, but the blast travels only somewhat faster than sound. For a 90 kiloton air burst it takes about 7 seconds to travel 1.8 miles and about 22 seconds to travel 5 miles. That is why the advice is to drop, cover and stay away from windows as soon as you see a flash.",
  },
  {
    q: "What is the difference between an air burst and a ground burst?",
    a: "An air burst spreads blast damage over a wider area and leaves little fallout nearby, because the fireball never touches the soil. A ground burst damages a smaller area but sucks up earth, which falls back as radioactive dust for many miles downwind.",
  },
  {
    q: "What should you do after a nuclear explosion?",
    a: "Official US advice is to get inside the nearest solid building, go to the basement or the middle of it, and stay for at least 24 hours unless told otherwise. Fallout radiation fades quickly, to about a tenth after 7 hours and a hundredth after 2 days.",
  },
  {
    q: "How accurate is this simulator?",
    a: "Blast distances are good to about 20% and prompt radiation to about 200 meters. Casualty figures are much rougher, so it shows a range. For 1 megaton on the ground at Detroit, a 1979 US government study estimated 220,000 deaths and this model gives 228,000. It leaves out shielding by hills and buildings, spreading fires, electromagnetic pulse and deaths from fallout.",
  },
  {
    q: "Where do the 3D cities come from?",
    a: "From Overture Maps, which combines OpenStreetMap and other open data. Many places have no recorded building heights, so those are estimated from each building's size. Twelve major cities are stored on this site. Any other place loads its map from public servers run on Amazon, which see your IP address and the area you pick.",
  },
];

export const NUCLEAR_SOURCES: { label: string; url: string }[] = [
  { label: "Glasstone and Dolan, The Effects of Nuclear Weapons (1977)", url: "https://doi.org/10.2172/6852629" },
  { label: "US Office of Technology Assessment, The Effects of Nuclear War (1979)", url: "https://ota.fas.org/reports/7906.pdf" },
  { label: "D. W. Hanifen, Documentation and Analysis of the WSEG-10 Fallout Prediction Model (1980)", url: "https://www.osti.gov/biblio/7065796" },
  { label: "Ready.gov, what to do in a radiation emergency", url: "https://ready.gov/radiation" },
  { label: "Population: European Commission, Joint Research Centre, GHS-POP R2023A, year 2025, CC BY 4.0", url: "https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php" },
  { label: "Buildings, roads, water and places: Overture Maps Foundation", url: "https://docs.overturemaps.org/attribution/" },
  { label: "Map data from OpenStreetMap contributors, Open Database License", url: "https://www.openstreetmap.org/copyright" },
  { label: "Coastlines and borders: Natural Earth", url: "https://www.naturalearthdata.com/" },
];

const LINK = "text-muted-foreground underline underline-offset-2 hover:text-foreground";

export function SeoContent() {
  return (
    <div className="mt-12 space-y-10">
      <Separator />

      <section>
        <h2 className="text-2xl font-semibold">What a nuclear explosion does, second by second</h2>
        <div className="mt-3 max-w-3xl space-y-3 text-muted-foreground">
          <p>
            A nuclear explosion harms people in four ways, and they arrive at
            different times. The flash burns at once. Radiation from the
            explosion itself is over within about a minute. The blast wave
            takes seconds to reach places a few miles away. Fallout drifts down
            over the following hours.
          </p>
          <p>
            This simulator puts all four on one timeline over a real city, using
            formulas published by US government researchers. It covers effects
            only, and says where the science is uncertain.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>Any city or town, with 3D buildings, water, roads and population</li>
          <li>Weapons from 1 kiloton to 5 megatons, including nine real examples</li>
          <li>Air and ground bursts</li>
          <li>A timeline from the first instant to two days</li>
          <li>Damage rings for blast, burns and radiation</li>
          <li>Estimated deaths and injuries, with a range</li>
          <li>Fallout that follows the wind you set</li>
          <li>What happens at one spot, and the view from it</li>
          <li>Side-by-side check against Hiroshima and Nagasaki</li>
          <li>Links that reopen the same scenario</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="mt-3 max-w-3xl space-y-1.5 text-sm">
          {NUCLEAR_SOURCES.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {NUCLEAR_FAQS.map((faq) => (
            <details key={faq.q} className="group rounded-lg border border-border px-4 py-3">
              <summary className="cursor-pointer font-medium">{faq.q}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

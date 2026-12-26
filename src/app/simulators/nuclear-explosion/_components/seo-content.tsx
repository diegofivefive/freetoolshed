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
    q: "Does potassium iodide protect you from fallout?",
    a: "Only your thyroid. Potassium iodide fills the thyroid with ordinary iodine so it cannot take up radioactive iodine. It does nothing about cesium or strontium in fallout, nothing about gamma radiation from dust outside you, and nothing about blast or burns. US guidance is to take it only when officials say to, at the dose for your age, and the FDA notes that adults over 40 need it least because their risk of thyroid cancer from exposure is lowest.",
  },
  {
    q: "Do masks and a Tyvek suit help against radiation?",
    a: "They help against radioactive dust, not against gamma rays. An N95 is rated by OSHA to cut what you breathe in by about ten times and a full-face respirator by about fifty, which matters because fallout harms you most when it is inhaled or left on skin. Nothing you can wear stops gamma radiation from fallout on the ground around you; only distance, shielding and time do that. Taking off your outer clothing and shoes removes up to 90% of the contamination on you, which the CDC lists as the first step after getting inside.",
  },
  {
    q: "What is a dirty bomb, and how is it different?",
    a: "A dirty bomb is ordinary explosive that scatters radioactive material. There is no nuclear explosion, no fireball and no mushroom cloud, and the blast is the size of the explosive used. The harm is contamination and fear rather than mass casualties: the one official US planning study of such an attack expected about 180 deaths and 270 people needing treatment at each site, with up to 20,000 people carrying detectable dust. This simulator shows the contaminated area from published planning results and does not model how such a device would be made.",
  },
  {
    q: "Does rain make fallout worse?",
    a: "It concentrates it. Rain washes dust out of a small cloud quickly, so the fallout lands closer and heavier instead of spreading for a hundred miles downwind. Survivors of Hiroshima recorded this as black rain. A very large explosion pushes its cloud far above the weather, so rain reaches little of it and changes the pattern hardly at all.",
  },
  {
    q: "How long does fallout stay dangerous?",
    a: "Radiation from fallout falls fast at first, to about a tenth after 7 hours and a hundredth after 2 days, then slowly. What is left after a few months is the long-lived part, and in the worst areas it is enough to keep people from moving home. US guidance for deciding that is 2 rem in the first year and 0.5 rem in later years.",
  },
  {
    q: "How accurate is this simulator?",
    a: "Blast distances are good to about 20% and prompt radiation to about 200 meters. Casualty figures are much rougher, so it shows a range. For 1 megaton on the ground at Detroit, a 1979 US government study estimated 220,000 deaths and this model gives 228,000. It leaves out shielding by hills and buildings, spreading fires, electromagnetic pulse and deaths from fallout. Above about 10 megatons the published formulas are stretched well beyond the explosions they were fitted to, so those distances are rough.",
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
  { label: "FEMA, Planning Guidance for Response to a Nuclear Detonation, 3rd edition (2022)", url: "https://www.fema.gov/sites/default/files/documents/fema_nuc-detonation-planning-guide.pdf" },
  { label: "CDC, preparing for and responding to a nuclear detonation", url: "https://www.cdc.gov/radiation-emergencies/hcp/nuclear-detonations/preparing.html" },
  { label: "US Department of Health and Human Services, Radiation Emergency Medical Management (REMM)", url: "https://remm.hhs.gov/" },
  { label: "FDA, Potassium Iodide as a Thyroid Blocking Agent in Radiation Emergencies", url: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents/potassium-iodide-thyroid-blocking-agent-radiation-emergencies" },
  { label: "EPA, Protective Action Guides and Planning Guidance for Radiological Incidents", url: "https://www.epa.gov/radiation/protective-action-guides-pags" },
  { label: "OSHA, assigned protection factors for respirators, 29 CFR 1910.134", url: "https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.134" },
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
            only, and says where the science is uncertain. A separate tab covers
            what would actually help afterwards, from official guidance, and is
            plain about what each measure does not do.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>Any city or town, with 3D buildings, water, roads and population</li>
          <li>A wide map with main roads, state lines and small towns, out to a thousand miles</li>
          <li>Weapons from a dirty bomb and a 1 kiloton device up to the 100 megaton Tsar Bomba design</li>
          <li>Air and ground bursts</li>
          <li>A timeline from the first instant to two days</li>
          <li>Damage rings for blast, burns and radiation</li>
          <li>Estimated deaths and injuries, with a range</li>
          <li>Fallout that follows the wind you set, with rain, and the dose over a year</li>
          <li>A Survive tab: shelter, masks, clothing, medicines and supplies, from official guidance</li>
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

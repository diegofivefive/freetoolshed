import { Separator } from "@/components/ui/separator";

// Durations here come from the simulator's engine (_sim/src/engine.js).

export const ECLIPSE_FAQS: { q: string; a: string }[] = [
  {
    q: "When is the next total solar eclipse?",
    a: "August 2, 2027. Totality crosses southern Spain, North Africa, Egypt, Saudi Arabia, Yemen and Somalia. Near Luxor, Egypt, it lasts more than 6 minutes. The one after it is on July 22, 2028, across Australia and New Zealand.",
  },
  {
    q: "When is the next total solar eclipse in the United States?",
    a: "March 30, 2033, in Alaska. The lower 48 states wait until August 23, 2044, when totality touches Montana and North Dakota. A year later, on August 12, 2045, it crosses the country from California to Florida. You can simulate 2033 and 2045 here.",
  },
  {
    q: "What camera settings should I use for a solar eclipse?",
    a: "With a solar filter on, a starting point for the partial phases is f/8, ISO 100 and 1/250 s. In totality the filter comes off, and there is no single right setting: at f/8 and ISO 100, prominences need about 1/1000 s while the outer corona needs up to 1 second. Fix the aperture and ISO, and bracket the shutter across that range.",
  },
  {
    q: "What focal length do I need to photograph an eclipse?",
    a: "On full frame, 400 mm shows the Sun with plenty of room for the corona, and 600 mm shows more detail. Telescopes of 1000 mm or more suit beads and prominences. A 14–24 mm lens captures the landscape and the dark sky. The Sun's image is about 1/109 of the focal length, so it is less than 4 mm wide at 400 mm.",
  },
  {
    q: "When can I take the solar filter off?",
    a: "Only for totality. A camera filter can come off as the diamond ring appears and goes back on right after the Sun returns. Your eyes wait longer: keep eclipse glasses on until the last bead of sunlight has gone. During a partial or annular eclipse, neither ever comes off.",
  },
  {
    q: "Can I photograph an eclipse with a phone?",
    a: "Yes, but the Sun will be a small dot. Phones are best at the scene around you: the dark sky, the glowing horizon and the people. Start a video about two minutes before totality, prop the phone up and leave it running.",
  },
  {
    q: "Is a partial eclipse worth photographing?",
    a: "Yes, especially when the Sun is low. You can place the crescent beside a landmark, build a sequence, or photograph the crescent Suns that leaves throw on the ground. The solar filter stays on for every photo of the Sun. On January 14, 2029, Seattle sees the Sun 71% covered less than an hour after sunrise.",
  },
  {
    q: "How accurate are the times?",
    a: "The positions come from Fred Espenak's published eclipse elements. Our calculated length of totality agrees with their figures to within a second at the point of greatest eclipse. Allow several seconds of error on the clock times at your spot, because mountains and valleys on the Moon's edge shift the start and end.",
  },
  {
    q: "Is that what the corona will look like?",
    a: "Not exactly. The corona's shape changes with the Sun's activity and can't be known ahead of time, so the streamers, prominences and beads are illustrative. Their brightness follows NASA's exposure guide, which is what makes the photo preview useful. It also assumes a clear sky.",
  },
  {
    q: "Why does being just outside the path matter so much?",
    a: "Even 1% of the Sun is thousands of times brighter than the corona, so at 99% you don't see the corona, the dark sky or the glowing horizon. Try Madrid for August 2026: the city missed totality by a sliver. Then compare it with Burgos.",
  },
  {
    q: "Why are some solar eclipses total and others annular?",
    a: "The Moon's distance changes. When it is near, its full shadow reaches the ground and it covers the whole Sun. When it is far, the shadow's tip ends above the ground and a bright ring stays visible. The side view in From space lets you move the Moon and see the switch.",
  },
  {
    q: "What experiments can I do during a solar eclipse?",
    a: "Easy ones are projecting crescent Suns through a colander, watching shadows sharpen, and seeing red clothes go dark near totality. With some preparation you can log the temperature at two heights or film shadow bands. The hardest here are the flash spectrum and listening for distant radio stations.",
  },
  {
    q: "Is it free? Do I need an account?",
    a: "It's free, with no sign-up and nothing to install. It runs entirely in your browser and sends no data anywhere.",
  },
];

const ECLIPSES: { date: string; text: string }[] = [
  { date: "August 21, 2017", text: "Total. The United States, from Oregon to South Carolina." },
  { date: "April 8, 2024", text: "Total. Mexico, the United States from Texas to Maine, and eastern Canada." },
  { date: "August 12, 2026", text: "Total. Greenland, Iceland and northern Spain, close to sunset in Spain." },
  { date: "February 6, 2027", text: "Annular. Chile, Argentina and Uruguay near midday, then Ivory Coast, Ghana, Togo, Benin and Nigeria close to sunset." },
  { date: "August 2, 2027", text: "Total. Southern Spain, North Africa, Egypt, Saudi Arabia, Yemen and Somalia, with more than 6 minutes of totality in Egypt." },
  { date: "January 26, 2028", text: "Annular. Ecuador, Peru, Brazil, French Guiana, Portugal and Spain." },
  { date: "July 22, 2028", text: "Total. Australia, including Sydney, and New Zealand's South Island." },
  { date: "January 14, 2029", text: "Partial. North and Central America, from 26% covered in Mexico City to 82% in northern Canada. The Sun is low on the West Coast." },
  { date: "November 25, 2030", text: "Total. Namibia, Botswana, South Africa and Lesotho in the morning, and Australia late in the day." },
  { date: "March 30, 2033", text: "Total. Eastern Russia and Alaska, including Nome and Utqiagvik, with the Sun low in the sky." },
  { date: "August 12, 2045", text: "Total. The United States from California to Florida, the Caribbean and Brazil, with just over 6 minutes of totality at its longest." },
];

export const ECLIPSE_SOURCES: { label: string; url: string }[] = [
  { label: "Eclipse Predictions by Fred Espenak, www.EclipseWise.com", url: "https://www.eclipsewise.com/" },
  { label: "NASA, Solar Eclipse Exposure Guide (NASA/TP-2004-212762, table 23)", url: "https://eclipse.gsfc.nasa.gov/SEpubs/20060329/tables/table_23.html" },
  { label: "NASA, Eclipse viewing safety", url: "https://science.nasa.gov/eclipses/safety/" },
  { label: "American Astronomical Society, How to shoot solar eclipse images and videos", url: "https://eclipse.aas.org/imaging-video/images-videos" },
  { label: "NASA, Exploring shadow bands", url: "https://science.gsfc.nasa.gov/attic/eclipse2017.gsfc.nasa.gov/exploring-shadow-bands.html" },
  { label: "NASA, Tuning in to eclipse radio", url: "https://science.nasa.gov/solar-system/skywatching/nasa-funded-science-projects-tuning-in-to-eclipse-radio" },
  { label: "NPR, How an eclipse changes light, colors and shadows", url: "https://www.npr.org/sections/solar-eclipse/2024/04/06/1243056499/solar-eclipse-light-colors-shadows-vision-visual-effects" },
  { label: "Eclipse-Chasers, Eclipse weather experiments", url: "https://www.eclipse-chasers.com/article/papers/tseWeather.shtml" },
  { label: "Jay Anderson, Eclipsophile, site notes for August 2027", url: "https://eclipsophile.com/tse2027/" },
];

const STEPS: { title: string; desc: string }[] = [
  { title: "1. Choose an eclipse and a place", desc: "Pick from the lists, or open Plan and select any point on the globe." },
  { title: "2. Play it", desc: "Watch the sky change, or jump straight to a stage. Technical adds the numbers behind it." },
  { title: "3. Try a camera setup", desc: "Open Photograph, choose a setup and see the frame it would give. Then change the settings." },
  { title: "4. Explore further", desc: "Follow the shadow in From space, and pick something to try on the day in Experiments." },
  { title: "5. Take the plan with you", desc: "In Plan, print the shot list with local times and your own shutter speeds." },
];

export function SeoContent() {
  return (
    <div className="mt-16 space-y-12">
      <Separator />

      <section>
        <h2 className="text-2xl font-semibold">See an eclipse before you travel to it</h2>
        <div className="mt-3 max-w-3xl space-y-3 text-muted-foreground">
          <p>
            Totality lasts a few minutes at most, and you get one chance at
            it. This simulator shows what the sky does from the place you
            choose, second by second, and what your camera would record with
            the lens and settings you have.
          </p>
          <p>
            It is built for people who want to watch, photograph or travel to
            an eclipse. Plain explains each stage in everyday words, and
            Technical adds contacts, magnitudes and exposure in stops.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Eclipses you can simulate</h2>
        <ol className="mt-4 max-w-3xl space-y-2 text-sm">
          {ECLIPSES.map((e) => (
            <li key={e.date} className="grid gap-x-4 sm:grid-cols-[9.5rem_1fr]">
              <span className="font-medium">{e.date}</span>
              <span className="text-muted-foreground">{e.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>Eleven eclipses, from 2017 to 2045, from any place on Earth</li>
          <li>Changing daylight, the Moon&apos;s shadow, planets and stars</li>
          <li>Every stage explained in Plain or Technical words</li>
          <li>Photo preview from sensor, lens, aperture, ISO, shutter and filter</li>
          <li>Six camera setups, from phone to telescope, with example results</li>
          <li>Blur from the Sun&apos;s drift on a fixed tripod</li>
          <li>Merged bracket preview</li>
          <li>Shutter speed table for every stage</li>
          <li>Sun size, field of view and sequence composite calculators</li>
          <li>Landmark calculator: where to stand to put the Sun beside a building</li>
          <li>Coverage map for a partial eclipse, with wheel and pinch zoom</li>
          <li>Local contact times with the Sun&apos;s height and direction</li>
          <li>Two places compared side by side</li>
          <li>Shot list to print or copy</li>
          <li>The Moon&apos;s shadow on Earth, seen from above and from the Moon</li>
          <li>Shadow cone to scale, with an adjustable Moon distance</li>
          <li>Seven experiments with interactive demos</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">How to use the simulator</h2>
        <ol className="mt-4 space-y-4">
          {STEPS.map((step) => (
            <li key={step.title}>
              <p className="font-medium">{step.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Eye and camera safety</h2>
        <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Look without eclipse glasses only while the Moon completely covers the Sun, from inside the path of totality.</li>
          <li>There is no safe moment without them in a partial or annular eclipse.</li>
          <li>Never use eclipse glasses with a camera, binoculars or a telescope. The focused light can burn through them.</li>
          <li>A solar filter goes on the front of the lens, not behind the eyepiece.</li>
          <li>Don&apos;t use this simulator as your signal to take glasses off. Watch the Sun through them until the last light has gone.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="mt-3 max-w-3xl space-y-1.5 text-sm">
          {ECLIPSE_SOURCES.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {ECLIPSE_FAQS.map((faq) => (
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

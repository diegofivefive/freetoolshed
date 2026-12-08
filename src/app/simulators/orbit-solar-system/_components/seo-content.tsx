import { Separator } from "@/components/ui/separator";

export const ORBIT_FAQS: { q: string; a: string }[] = [
  {
    q: "Are the planet positions real?",
    a: "Yes. The planets come from the VSOP87 theory, accurate to about an arcsecond over centuries, and Earth's Moon from the ELP-2000/82 lunar theory. Pick any date and every planet is where it really was or will be. The Sun, planets, Pluto, Ceres and the major moons also rotate to the official IAU models, so surface features face the right way for that date.",
  },
  {
    q: "How accurate are the moons?",
    a: "The moons start from NASA JPL's published orbital elements and were then checked against JPL's Horizons system. Moons a single correction can't hold carry sampled correction tables for 2000 to 2075. Most stay within 5 degrees of their true place in orbit. Mimas can be about 6 degrees out, and Hyperion, which tumbles chaotically, about 17.",
  },
  {
    q: "Is the solar system shown to scale?",
    a: "Yes. Distances and sizes are both real, which is why the planets look like pinpoints from far away. The Body size slider enlarges the planets so you can see them all at once, but distances never change. Set it back to true scale and fly in to see each world at its real size.",
  },
  {
    q: "Which spacecraft are included?",
    a: "Voyager 1, Voyager 2, New Horizons, Parker Solar Probe, the James Webb Space Telescope and the Tesla Roadster launched in 2018 (shown as Starman). Their orbits are fixed at the build date, so they drift very slowly: five years on they are still within 0.07% of their true distance from the Sun. The JWST orbit is a representative halo orbit around the Sun–Earth L2 point, correct in size and period but not in exact phase.",
  },
  {
    q: "Why is the download about 12 MB?",
    a: "Every planet and moon texture, the 9,096-star catalogue, the asteroid and Kuiper belt models and all the orbit data are packed into one file, so after that single download the simulator never needs the network again. Nothing starts downloading until you press Start.",
  },
  {
    q: "Does it work on a phone or tablet?",
    a: "Yes, with touch: drag to orbit, pinch to zoom. It needs WebGL, which current phones and tablets support. On a slower device, choose Medium or Low quality in Settings. A desktop gives the most room for the info cards and controls.",
  },
  {
    q: "What are the habitable zone, frost line, Hill sphere and Roche limit?",
    a: "The habitable zone is the range of distances where liquid water could last on a planet's surface; the frost line is where water ice could form when the planets were born. A planet's Hill sphere is the region where its gravity can hold on to moons, and its Roche limit is how close a moon can come before tides pull it apart. Press Z to show them.",
  },
  {
    q: "Is it free? Do I need an account?",
    a: "It's completely free, with no sign-up and nothing to install. Everything runs in your browser, and no data is sent to a server.",
  },
];

export function SeoContent() {
  return (
    <div className="mt-16 space-y-12">
      <Separator />

      <section>
        <h2 className="text-2xl font-semibold">
          Explore the Real Solar System in 3D
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Orbit is a true-scale model of the solar system that runs in your
          browser. Every planet, moon, dwarf planet and spacecraft is placed
          from published astronomical theories and NASA JPL data for the date
          on the clock, so you can see tonight&apos;s arrangement of the
          planets, watch Jupiter&apos;s moons cast eclipse shadows, or run time
          forward to follow Voyager out of the solar system. Fly to any world
          for its live distance, size, internal structure and facts, or let the
          guided tour take you around.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>True scale: real distances and real sizes</li>
          <li>Planet positions from VSOP87 for any date</li>
          <li>Earth&apos;s Moon from the ELP-2000/82 theory</li>
          <li>44 moons checked against NASA JPL Horizons</li>
          <li>5 dwarf planets, Halley&apos;s Comet and 6 spacecraft</li>
          <li>Official IAU rotation models for planets and major moons</li>
          <li>Earth with day and night sides, city lights and clouds</li>
          <li>Saturn&apos;s rings with their shadows</li>
          <li>Eclipse shadows between planets and moons</li>
          <li>Asteroid belt with Kirkwood gaps, Hildas and Trojans</li>
          <li>Kuiper belt with Plutinos and the scattered disc</li>
          <li>9,096 real stars, constellations and the Milky Way</li>
          <li>Time from real time to 10 years a second, forwards or back</li>
          <li>Habitable zone, frost line and heliosphere overlays</li>
          <li>Hill sphere, Roche limit and barycentre markers</li>
          <li>Guided tour, quiz, mini-map and size comparison</li>
          <li>Search, keyboard shortcuts and touch gestures</li>
          <li>Works offline after one download, no sign-up</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">How to Use the Simulator</h2>
        <ol className="mt-4 space-y-4">
          {[
            {
              title: "1. Start it",
              desc: "Press Start the solar system. It opens on today's date with the whole system in view.",
            },
            {
              title: "2. Pick a world",
              desc: "Click a planet or label, press a number key, or search with /. The camera flies there and the info card opens.",
            },
            {
              title: "3. Change the scale",
              desc: "Drag the Body size slider to enlarge the planets for an overview, then set it back to true scale up close.",
            },
            {
              title: "4. Move through time",
              desc: "Press Space to play, speed up with ], run time backwards, or set any date to see where everything was or will be.",
            },
            {
              title: "5. Learn more",
              desc: "Turn on the overlays with Z, take the guided tour with G, or try the quiz.",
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
        <h2 className="text-xl font-semibold">Sources and Credits</h2>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
          Planet positions: VSOP87 (Bretagnon &amp; Francou) via the astronomia
          library. Moon and planetary satellites: ELP-2000/82, NASA JPL Solar
          System Dynamics satellite elements and JPL Horizons. Dwarf planets
          and Halley&apos;s Comet: JPL Small-Body Database. Rotation: IAU
          WGCCRE models. Planet textures ©{" "}
          <a
            href="https://www.solarsystemscope.com/textures/"
            target="_blank"
            rel="noopener"
            className="underline underline-offset-2"
          >
            Solar System Scope
          </a>{" "}
          (CC BY 4.0). Moon and Pluto maps: NASA/JPL-Caltech, NASA/JHUAPL/SwRI
          and USGS (public domain, via Wikimedia Commons). Stars: Yale Bright
          Star Catalogue; star names and constellation figures from
          d3-celestial (BSD, © Olaf Frohn); star distances from the{" "}
          <a
            href="https://github.com/astronexus/HYG-Database"
            target="_blank"
            rel="noopener"
            className="underline underline-offset-2"
          >
            HYG database
          </a>{" "}
          (CC BY-SA 4.0). Rendering: three.js.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Limits</h2>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
          All data is fixed when the simulator is built, and it never contacts
          NASA. Planets, the Moon and rotation hold for centuries. JPL&apos;s
          data for Parker Solar Probe ends in 2030 and for Saturn&apos;s small
          inner moons in 2050, so after those dates their positions are
          extrapolated.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {ORBIT_FAQS.map((faq) => (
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

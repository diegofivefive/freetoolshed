import { Separator } from "@/components/ui/separator";

// Figures here come from the simulator's engine (_sim/src/engine.js).

export const TELESCOPE_FAQS: { q: string; a: string }[] = [
  {
    q: "What size secondary mirror does a Newtonian need?",
    a: "Big enough to catch the whole light cone for the center of the field, plus a margin so the edges aren't dim. For an 8-inch f/6 with the focus 200 mm from the tube's center line, about 34 mm is the bare minimum and 50 mm lights a 20 mm circle evenly. The designer works this out for your own dimensions.",
  },
  {
    q: "How much does the secondary mirror hurt the image?",
    a: "Less than people fear, up to a point. In fine planetary detail, about 30% of the way to the mirror's limit, a perfect unobstructed mirror passes 62% of the contrast. A secondary 20% as wide as the main mirror brings that to 57%, and one 35% as wide brings it to 44%. Steady air and good alignment usually matter more.",
  },
  {
    q: "What focal ratio is best?",
    a: "It depends on use. From f/6 to f/8 is forgiving, easy to align and good on planets. From f/4 to f/5 keeps the tube short and gives wide fields, but stars near the edge flare unless you add a coma corrector. Big mirrors are usually fast so the eyepiece stays within reach of the ground.",
  },
  {
    q: "When do I need a coma corrector?",
    a: "Coma grows quickly as mirrors get faster. The sharp area in the middle is about 11 mm wide at f/8, 4.6 mm at f/6, 2.7 mm at f/5 and 1.4 mm at f/4. Most people want a corrector at f/5 and faster with wide eyepieces, and for nearly any deep-sky photo.",
  },
  {
    q: "Why won't my camera reach focus?",
    a: "The sensor sits deeper than an eyepiece's focal plane, and many telescopes put the focus too close to the tube. You can move the main mirror up the tube, fit a lower focuser, or use a Barlow, which moves the focus outward. The designer shows how far out you are and can move the mirror for you.",
  },
  {
    q: "What does a Barlow or doubler do?",
    a: "It stretches the light cone, so a 2× Barlow doubles the focal length and the power of every eyepiece. Its strength changes with distance: the farther the camera sits behind it, the stronger it gets. The designer includes that effect.",
  },
  {
    q: "Can I take photos without a tracking mount?",
    a: "Yes, by stacking many short shots. The sky slides past a still telescope by up to 15 arcseconds a second, so an 8-inch f/6 can expose for only a fraction of a second before stars turn into streaks. Software then lines up thousands of these shots and adds them together. The Moon and planets are easiest, followed by bright clusters and nebulae. Camera view shows the longest sharp shot, how many you need and how often to point the telescope again.",
  },
  {
    q: "Does stacking short shots equal one long exposure?",
    a: "Not quite. Every shot adds the camera's own noise, so very short ones waste part of the light. Stacking averages random noise down, by half for every four times as many shots, but it can't recover all of the light. A camera with low read noise loses less, and so does a bright target. Longer shots, a faster mirror, larger pixels or an equatorial platform all help.",
  },
  {
    q: "What are dark frames and flat frames?",
    a: "They are extra shots that let stacking software remove the camera's own marks. Dark frames are taken with the cap on, at the same exposure, gain and temperature as your photos, and remove hot pixels and fixed patterns. Flat frames are taken of an evenly lit white surface, without touching the camera or focus, and remove dark corners and dust spots. Take 20 to 50 of each.",
  },
  {
    q: "Which free software stacks astronomy photos?",
    a: "Siril, DeepSkyStacker and ASTAP stack deep-sky photos and use dark and flat frames. PlanetarySystemStacker is for videos of the Moon and planets. All four are open source and run on Windows, Mac and Linux.",
  },
  {
    q: "What will I see of the Andromeda Galaxy?",
    a: "A bright oval core with a long glow fading out on both sides, and its two small companion galaxies. It is about six times wider than the full Moon, so use your lowest power. Color and the sweeping arms in photos need a camera. A dark sky helps more than a bigger mirror.",
  },
  {
    q: "How big a telescope do I need to see spiral arms?",
    a: "From a dark site, the Whirlpool Galaxy starts to show its arms in telescopes of around 10 inches, and they become easier at 16 inches. Under a city sky, backyard telescopes don't show them to the eye. Try both by moving the sky slider.",
  },
  {
    q: "Are the views realistic?",
    a: "They are simulations of what is possible, not a promise. Sizes, framing and star positions are real. The deep-sky pictures come from observatories and Hubble, rescaled to each object's true total brightness. Whether something is visible follows a published model of the eye. The eyepiece view is brightened so a screen can show it, and an observer's experience, the air and the optics all change the result.",
  },
  {
    q: "Can I use this to build a telescope?",
    a: "Yes, as a design aid. The build sheet gives the positions of every part. Measure your real focuser, mirror and secondary first, because the built-in parts are typical sizes, and test the focus position before you drill the tube.",
  },
  {
    q: "Does it cover making the mirror?",
    a: "It covers the starting figures: radius of curvature, depth at the center, knife-edge travel for testing and how far a plain sphere would be from the right shape.",
  },
  {
    q: "Is it free? Do I need an account?",
    a: "It's free, with no sign-up and nothing to install. Your design is kept in your own browser, and a link you copy contains the whole design.",
  },
];

export const TELESCOPE_SOURCES: { label: string; url: string }[] = [
  { label: "Andrew Crumey, Human contrast threshold and astronomical visibility (2014)", url: "https://arxiv.org/abs/1405.4209" },
  { label: "Star positions and brightness: ESA/Gaia/DPAC, Gaia Data Release 3", url: "https://www.cosmos.esa.int/gaia" },
  { label: "Star catalog files prepared by the Stellarium project", url: "https://stellarium.org/" },
  { label: "Moon and planet maps: Solar System Scope, CC BY 4.0", url: "https://www.solarsystemscope.com/textures/" },
  { label: "Siril, open source astronomy image processing", url: "https://siril.org/" },
  { label: "DeepSkyStacker, open source stacking", url: "https://github.com/deepskystacker/DSS" },
  { label: "ASTAP, open source stacking and star field solving", url: "https://www.hnsky.org/astap.htm" },
  { label: "PlanetarySystemStacker, open source Moon and planet stacking", url: "https://github.com/Rolf-Hempel/PlanetarySystemStacker" },
  { label: "Mel Bartels, Telescope design calculators and articles, for further reading", url: "https://www.bbastrodesigns.com/" },
];

/** Pictures behind the deep-sky views. The licenses require these credits. */
const IMAGE_CREDITS: { name: string; credit: string; url: string }[] = [
  { name: "Andromeda Galaxy", credit: "Adam Evans, CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Andromeda_Galaxy_(with_h-alpha).jpg" },
  { name: "Orion Nebula", credit: "ESO/G. Beccari; NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team, CC BY 4.0", url: "https://www.eso.org/public/images/eso1723a/" },
  { name: "Whirlpool Galaxy", credit: "NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team (STScI/AURA), CC BY 4.0", url: "https://esahubble.org/images/heic0506a/" },
  { name: "Ring Nebula", credit: "The Hubble Heritage Team (AURA/STScI/NASA)", url: "https://commons.wikimedia.org/wiki/File:M57_The_Ring_Nebula.JPG" },
  { name: "Dumbbell Nebula", credit: "REU program/NOIRLab/NSF/AURA, CC BY 4.0", url: "https://noirlab.edu/public/images/noao-m27/" },
  { name: "Pinwheel Galaxy", credit: "European Space Agency & NASA, processing by Davide De Martin (ESA/Hubble), CC BY 4.0", url: "https://esahubble.org/images/heic0602a/" },
  { name: "Sombrero Galaxy", credit: "NASA/ESA and The Hubble Heritage Team (STScI/AURA), CC BY 4.0", url: "https://esahubble.org/images/opo0328a/" },
  { name: "Triangulum Galaxy", credit: "ESO, CC BY 4.0", url: "https://www.eso.org/public/images/eso1424a/" },
  { name: "Lagoon Nebula", credit: "KPNO/NOIRLab/NSF/AURA/Adam Block, CC BY 4.0", url: "https://noirlab.edu/public/images/noao-m8wideblock/" },
  { name: "Eagle Nebula", credit: "ESO, CC BY 4.0", url: "https://www.eso.org/public/images/eso0926a/" },
  { name: "Crab Nebula", credit: "NASA, ESA and Allison Loll/Jeff Hester (Arizona State University), acknowledgement Davide De Martin (ESA/Hubble), CC BY 4.0", url: "https://esahubble.org/images/heic0515a/" },
  { name: "North America Nebula", credit: "KPNO/NOIRLab/NSF/AURA/Adam Block, CC BY 4.0", url: "https://noirlab.edu/public/images/noao-n7000mosblock/" },
  { name: "Veil Nebula", credit: "N.A. Sharp, REU program/NOIRLab/NSF/AURA, CC BY 4.0", url: "https://noirlab.edu/public/images/noao-veile/" },
  { name: "M81 and M82", credit: "KPNO/NOIRLab/NSF/AURA/Adam Block, CC BY 4.0", url: "https://noirlab.edu/public/images/noao-m81wideblock/" },
  { name: "Horsehead Nebula", credit: "T.A. Rector (NOIRLab/NSF/AURA) and Hubble Heritage Team (STScI/AURA/NASA), CC BY 4.0", url: "https://noirlab.edu/public/images/noao0126a/" },
  { name: "NGC 891", credit: "KPNO/NOIRLab/NSF/AURA/Dale Cupp/Flynn Haase, CC BY 4.0", url: "https://noirlab.edu/public/images/noao-n891cuppw/" },
];

const STEPS: { title: string; desc: string }[] = [
  { title: "1. Pick a starting design", desc: "Choose the one closest to what you want, or keep the 8-inch." },
  { title: "2. Set the mirrors", desc: "Move the diameter and focal ratio, then size the secondary for the field you want lit." },
  { title: "3. Add your equipment", desc: "Choose a focuser, eyepieces, a Barlow and a camera. Fix anything that can't reach focus." },
  { title: "4. Look at the sky", desc: "Set your sky's darkness and compare targets in Eyepiece view and Camera view." },
  { title: "5. Take the numbers with you", desc: "Print the build sheet, or copy a link that holds the whole design." },
];

const TERMS: { term: string; text: string }[] = [
  { term: "Focal ratio", text: "Focal length divided by mirror diameter. A smaller number means a shorter tube, a wider field and tighter tolerances." },
  { term: "Fully lit field", text: "The circle at the focus that receives light from the whole main mirror. Outside it, the image slowly dims." },
  { term: "Exit pupil", text: "The width of the light beam leaving the eyepiece. If it is wider than your eye's pupil, some light is lost." },
  { term: "Coma", text: "The comet-shaped flare on stars away from the center, strongest in fast mirrors." },
  { term: "Stacking", text: "Lining up many short photos and adding them together, so faint detail rises above the noise." },
  { term: "Back focus", text: "How far the focus sits above the focuser. Cameras need more of it than most eyepieces." },
];

const LINK = "text-muted-foreground underline underline-offset-2 hover:text-foreground";

export function SeoContent() {
  return (
    <div className="mt-16 space-y-12">
      <Separator />

      <section>
        <h2 className="text-2xl font-semibold">Design a telescope and see what it shows</h2>
        <div className="mt-3 max-w-3xl space-y-3 text-muted-foreground">
          <p>
            A Newtonian is the simplest serious telescope: one curved mirror,
            one small flat mirror and an eyepiece at the side of the tube. The
            parts depend on each other, though. A faster mirror shortens the
            tube but needs a larger secondary, and a camera can force the whole
            layout to move.
          </p>
          <p>
            This designer keeps every part connected. Change one and the
            drawing, the views and the build sheet follow, for a first
            telescope or a 20-inch truss.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>Main mirrors from 2.4 to 40 inches, f/2.5 to f/12</li>
          <li>Secondary size, offset and shadow, checked by tracing light through the tube</li>
          <li>Focusers, extension tubes and travel, with a focus check for every eyepiece and camera</li>
          <li>Barlows, coma correctors and reducers</li>
          <li>87 eyepieces and 21 cameras, or enter your own</li>
          <li>Cutaway drawing to scale, and the telescope beside a person</li>
          <li>24 targets with real star fields</li>
          <li>Visibility under your own sky, from city to desert</li>
          <li>Photo preview with noise, corner falloff and star shapes</li>
          <li>Untracked photography: longest sharp shot, star trails, stacking and how often to re-aim</li>
          <li>Contrast charts and star shapes across the field</li>
          <li>Weight, balance point and eyepiece height</li>
          <li>Mirror-making figures and support points</li>
          <li>Two designs side by side</li>
          <li>Printable build sheet and shareable links</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">How to use the designer</h2>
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
        <h2 className="text-xl font-semibold">Terms worth knowing</h2>
        <dl className="mt-4 max-w-3xl space-y-2 text-sm">
          {TERMS.map((t) => (
            <div key={t.term} className="grid gap-x-4 sm:grid-cols-[9.5rem_1fr]">
              <dt className="font-medium">{t.term}</dt>
              <dd className="text-muted-foreground">{t.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Safety</h2>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
          Never point a telescope at or near the Sun without a certified solar
          filter over the front of the tube. An uncovered mirror can blind you
          in an instant and start fires, so keep it capped in daylight.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="mt-3 max-w-3xl space-y-1.5 text-sm">
          {TELESCOPE_SOURCES.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <details className="mt-4 max-w-3xl text-sm">
          <summary className="cursor-pointer font-medium">Picture credits</summary>
          <p className="mt-2 text-muted-foreground">
            Stars were removed from these pictures and their brightness rescaled.
          </p>
          <ul className="mt-2 space-y-1.5">
            {IMAGE_CREDITS.map((c) => (
              <li key={c.name} className="text-muted-foreground">
                {c.name}:{" "}
                <a href={c.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                  {c.credit}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {TELESCOPE_FAQS.map((faq) => (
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

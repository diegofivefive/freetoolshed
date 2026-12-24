// Words: what happens at each stage, the photo setups, and place notes. p = Plain, t = Technical.
"use strict";
var CONTENT = (function () {
  var STAGES = {
    before: { name: "Before it starts", p: "The Sun looks normal. The Moon is close beside it in the sky, but you can't see it because its dark side faces us.", t: "The penumbra has not reached you. The Moon is within about one solar diameter of the Sun, with its night side toward Earth.", look: "Set up now. Focus on the Sun's edge or a sunspot through your filter, then tape the focus ring." },
    first: { name: "First contact", p: "The Moon takes its first small bite out of the Sun. Without eclipse glasses you would not notice anything yet.", t: "C1: the edge of the penumbra passes over you and the Moon's limb touches the Sun's. Expect to detect the notch several seconds after the calculated time.", look: "Find the notch through eclipse glasses. Note the air temperature so you can compare it later." },
    partial: { name: "Partial phase", p: "The Moon slides across the Sun for more than an hour. Daylight hardly changes, because your eyes adjust as the light fades.", t: "Illumination falls with the uncovered area of the disc. Even at 75% covered the light has dropped by only two stops.", look: "Hold up a colander or look under a leafy tree. Every small gap projects its own crescent Sun on the ground." },
    deep: { name: "The light turns strange", p: "The light grows dim and silvery. Shadows look unusually sharp and the air may cool. Reds start to look dark while blue-greens stand out.", t: "The Sun is now a thin arc, so shadows sharpen in the direction across the arc. Vision moves from cones toward rods (the Purkinje shift), which darkens reds.", look: "Look at the edges of your own shadow, and at red and green clothing side by side." },
    last: { name: "The last two minutes", p: "Darkness comes in fast from one side of the sky: that is the Moon's shadow arriving. Faint ripples called shadow bands may race over pale ground.", t: "The umbra approaches at supersonic speed. Shadow bands are thought to come from turbulent air refracting light from the thin crescent. They are low in contrast and often fail to appear.", look: "Glance at a white sheet on the ground, then at the horizon the shadow is coming from." },
    diamond: { name: "Beads and the diamond ring", p: "The last sunlight breaks into beads as it shines through valleys on the Moon's edge. One final bead flares: the diamond ring.", t: "Baily's beads are bare photosphere seen through lunar valleys. The real pattern depends on the Moon's profile, which this simulator only approximates.", look: "Keep your glasses on until the last bead is gone." },
    second: { name: "Totality begins", p: "The Sun is covered. For a few seconds a thin pink arc glows along the edge, and the white corona appears around the black Moon.", t: "C2. The arc is the chromosphere, pink from hydrogen-alpha light. Seen through a diffraction grating at this moment, its spectrum flashes into bright lines.", look: "The pink arc on the side where the Sun just vanished. It lasts only seconds." },
    total: { name: "Totality", p: "The Sun's outer atmosphere, the corona, spreads out in pale streamers. Planets appear, and a sunset glow circles the whole horizon.", t: "The corona is about a million times fainter than the disc and spans more than ten stops from its inner edge to its outer streamers. The horizon glow is sunlit air beyond the shadow.", look: "Pink prominences at the edge, then the planets, then turn right around to see the glow on every side." },
    ending: { name: "Totality is about to end", p: "One edge brightens and turns pink. Sunlight will return on that side within seconds.", t: "The chromosphere is reappearing on the trailing limb. C3 follows. Allow a few seconds of error in the calculated time.", look: "Get ready to put your glasses and your filter back on." },
    third: { name: "The Sun returns", p: "A bead of sunlight bursts out: the second diamond ring. Daylight comes back within moments. Glasses on.", t: "C3. The sequence runs in reverse: chromosphere, beads, diamond ring. Shadow bands may return for a minute or so.", look: "Watch the shadow leave across the sky, on the side opposite to where it came from." },
    after: { name: "Partial phase, ending", p: "The Moon slowly uncovers the Sun. The light returns to normal, though the air is often coolest a while after the deepest point.", t: "The Sun's disc re-emerges in the reverse order. Air temperature usually reaches its minimum some minutes after mid-eclipse.", look: "Note the lowest temperature and when it happened." },
    fourth: { name: "It's over", p: "The Moon has left the Sun.", t: "C4: the penumbra has passed.", look: "Back up your photos before you pack." },
    partialMax: { name: "Deepest point here", p: "This is as covered as the Sun gets from this place. It never becomes safe to look without eclipse glasses.", t: "Maximum eclipse for this location. You are in the penumbra, where the Moon covers only part of the Sun.", look: "Compare crescents through a pinhole now and half an hour ago." },
    ring: { name: "The ring of fire", p: "The Moon is too far away to cover the whole Sun, so a bright ring stays visible. Keep your glasses on the whole time.", t: "Annularity: you are in the antumbra. The remaining photosphere is still thousands of times too bright to view safely, and it hides the corona.", look: "Pinholes now project rings instead of crescents." },
    ringEdge: { name: "The ring closes", p: "The horns of the crescent race around the Moon and join. Beads may flicker where they meet.", t: "The internal contact. Beads form where lunar peaks bridge the narrowing gap.", look: "Watch through a filter as the ends of the crescent meet." },
    down: { name: "Sun below the horizon", p: "At this moment the Sun is below the horizon from here, so this part can't be seen.", t: "The Sun's altitude is negative at this time, allowing for refraction.", look: "Pick another place, or move to a time when the Sun is up." }
  };

  // Ready-made setups. total: settings at a moment of totality. part: for places or eclipses without totality.
  var SETUPS = [
    { id: "phone", name: "Phone, no extras", gear: ["Phone on a small tripod or propped up", "Solar filter over the lens for the partial phases"], mount: "fixed",
      total: { when: "max", sensor: "phone", focal: 24, f: 1.8, iso: 200, t: 1 / 8, filter: "none", wide: true }, part: { when: "max", sensor: "phone", focal: 24, f: 1.8, iso: 50, t: 1 / 4000, filter: "none", wide: true },
      good: "The scene: dark sky, glowing horizon, people around you.", bad: "The Sun is a small dot. Zooming in on a phone rarely helps.", tip: "Start a video two minutes before totality and leave it running. The sound of the crowd is half of the memory.",
      partial: { good: "The scene: people in eclipse glasses, or crescents under a tree.", bad: "The Sun is a small burned-out dot, and the crescent doesn't show.", tip: "Turn around. Photograph the crescent Suns that leaves or a colander throw on the ground." } },
    { id: "wide", name: "Wide landscape", gear: ["Camera with a 14–24 mm lens", "Tripod", "Remote release or self-timer"], mount: "fixed",
      total: { when: "max", sensor: "ff", focal: 20, f: 2.8, iso: 400, t: 1 / 4, filter: "none", wide: true }, part: { when: "max", sensor: "ff", focal: 20, f: 8, iso: 100, t: 1 / 500, filter: "none", wide: true },
      good: "The shadow, the horizon glow, planets and your foreground together.", bad: "With the Sun high overhead, no normal lens holds both it and the ground.", tip: "Set the focus to infinity by hand beforehand. Autofocus hunts in the dark.",
      partial: { good: "The place and the light, as one part of a blend or a sequence.", bad: "The Sun burns out, and the sky looks like an ordinary day.", tip: "Leave the camera fixed. Take filtered Suns through the eclipse, then one unfiltered landscape once the Sun has left the frame." } },
    { id: "tele", name: "Telephoto on a tripod", gear: ["300–400 mm lens", "Front solar filter that comes off easily", "Sturdy tripod"], mount: "fixed",
      total: { when: "max", sensor: "ff", focal: 400, f: 8, iso: 400, t: 1 / 30, filter: "none" }, part: { when: "max", sensor: "ff", focal: 400, f: 8, iso: 100, t: 1 / 250, filter: "nd5" },
      good: "The corona with room for its streamers.", bad: "Without tracking, longer shutters smear. Raise ISO instead.", tip: "Recenter the Sun just before totality. It drifts across the frame by its own width every two minutes or so.",
      partial: { good: "The whole crescent with space around it, and any large sunspots.", bad: "Everything except the Sun is black through the filter.", tip: "Focus on a sunspot or the tip of the crescent, then tape the focus ring. The Sun drifts its own width every two minutes or so." } },
    { id: "long", name: "600 mm, tracked", gear: ["600 mm lens, or 400 mm with an extender", "Star tracker or equatorial mount", "Front solar filter"], mount: "track",
      total: { when: "max", sensor: "ff", focal: 600, f: 8, iso: 100, t: 1 / 4, filter: "none" }, part: { when: "max", sensor: "ff", focal: 600, f: 8, iso: 100, t: 1 / 250, filter: "nd5" },
      good: "Corona detail, and a steady bracket to merge later.", bad: "One frame can't hold both the inner and outer corona.", tip: "Bracket at fixed aperture and ISO, changing only the shutter.",
      partial: { good: "A larger crescent, steady enough for a time-lapse.", bad: "Low in the sky, moving air makes the edge boil.", tip: "Shoot short bursts and keep the sharpest frame." } },
    { id: "scope", name: "Telescope, beads and flames", gear: ["Telescope or lens of 1000 mm or more", "Equatorial mount", "Full-aperture front filter"], mount: "track",
      total: { when: "c2", sensor: "ff", focal: 1200, f: 8, iso: 100, t: 1 / 1000, filter: "none" }, part: { when: "max", sensor: "ff", focal: 1200, f: 8, iso: 100, t: 1 / 250, filter: "nd5" },
      good: "Beads, the pink chromosphere and prominences.", bad: "The window lasts only seconds, so there is no second try.", tip: "Shoot a fast burst from ten seconds before second contact.",
      partial: { good: "Sunspots beside the Moon's rough edge, near the tips of the crescent.", bad: "The whole Sun may not fit, and shaky air shows.", tip: "Look along the Moon's edge for mountains in profile." } },
    { id: "partials", name: "Partial phases, filtered", gear: ["200 mm or longer", "Front solar filter, on the whole time"], mount: "fixed",
      total: { when: "p", sensor: "ff", focal: 600, f: 8, iso: 100, t: 1 / 250, filter: "nd5" }, part: { when: "p", sensor: "ff", focal: 600, f: 8, iso: 100, t: 1 / 250, filter: "nd5" },
      good: "A crisp crescent. Practice this on any sunny day.", bad: "Everything except the Sun is black.", tip: "Take one frame every five minutes for a sequence." }
  ];

  var SOURCES = [
    ["Eclipse Predictions by Fred Espenak, EclipseWise.com", null],
    ["Solar Eclipse Exposure Guide, NASA/TP-2004-212762", "https://eclipse.gsfc.nasa.gov/SEpubs/20060329/tables/table_23.html"],
    ["Eclipse eye safety, NASA", "https://science.nasa.gov/eclipses/safety/"],
    ["How to shoot solar eclipse images, American Astronomical Society", "https://eclipse.aas.org/imaging-video/images-videos"]
  ];

  // Site notes from Jay Anderson's Eclipsophile, for 2027 only.
  var NOTES = {
    "Luxor, Egypt": "Average high on August 2 is 42°C (108°F), and the record is 46°C. Cameras may shut down near 45°C, so shade them and carry a damp white cloth. Dust is an occasional problem.",
    "Siwa Oasis, Egypt": "Almost no chance of cloud and relatively little dust. Afternoon highs along this part of the path reach the mid-40s °C.",
    "Tarifa, Spain": "The Sun was visible on about 74% of surveyed days. Strong easterly wind (the Levanter) is common, so weigh down your tripod.",
    "Cádiz, Spain": "The Sun was visible on about 88% of surveyed days.",
    "Tangier, Morocco": "Morning mist can linger. The center and east of the city are less likely to hold it.",
    "Sfax, Tunisia": "Lowest average cloud on the western part of the track, and among the cleanest air.",
    "Benghazi, Libya": "Rated very good for weather. Check travel advice first."
  };
  return { STAGES: STAGES, SETUPS: SETUPS, SOURCES: SOURCES, NOTES: NOTES };
})();

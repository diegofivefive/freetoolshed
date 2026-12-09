# Simulator ideas

Ideas for future simulators on the Simulators page, collected on December 8, 2026. The four live simulators (Starmind Night Sky, AI Agent Incident, Orbit, Periodic Table) stay as they are for now.

Each idea lists the hook (why now, or why it helps), what a visitor would play with, where the data comes from, and a rough size of the job. Facts tied to news need checking against primary sources before they go on a page, as the incident simulator's were.

Size: **S** = a few days, one self-contained page. **M** = about a week, needs real data prepared. **L** = several weeks, a 3D engine or large dataset.

---

## Top picks

### 1. The 2027 total solar eclipse — M
- **Hook:** August 2, 2027. About 6½ minutes of totality, the second-longest total eclipse of the century, crossing North Africa and southern Spain. People will search for it all of 2027.
- **Play with:** pick any place on a globe; watch the Moon's shadow sweep across Earth; see the sky from that spot (darkening, corona, planets coming out); scrub the time; compare with your own city ("you'll see 62% coverage").
- **Data:** NASA eclipse predictions (Besselian elements), which give the shadow path exactly.
- **Reuse:** Starmind's sky rendering and location picker; Orbit's Sun–Earth–Moon geometry.

### 2. El Niño and the record heat — M
- **Hook:** a peaking "super El Niño" is driving global temperatures to records (Nature, December 2026), with forecasts for 2027 worse.
- **Play with:** a cross-section of the Pacific: strengthen or weaken the trade winds and watch the warm pool slosh east, the thermocline tilt flatten, and rainfall shift from Indonesia to Peru; a world map of who gets drought or floods; the global temperature line responding months later.
- **Data:** NOAA ENSO indices (Niño 3.4), sea-surface temperature maps, global temperature records.

### 3. Power grid and data centers — M
- **Hook:** data center growth, the battery boom and US permitting reform are a running news story.
- **Play with:** balance a grid hour by hour over a day or a year: add solar, wind, gas, nuclear and batteries; data centers arrive and demand jumps; see prices, emissions and blackouts. Plays like a game, with a "can you keep the lights on?" challenge.
- **Data:** EIA hourly grid data (US regions), typical solar and wind profiles, published costs.

---

## Population and the replacement rate — M (see the notes at the end)
- **Hook:** some researchers say world fertility fell below replacement in 2026 for the first time; the UN's figure is still slightly above it (about 2.2 children per woman). The UN projects a peak near 10.3 billion in the mid-2080s; other studies say about 9 billion around 2056.
- **Play with:** set fertility, life expectancy and migration for the world or a country and watch the population pyramid change year by year to 2100 and beyond; compare countries side by side; see why a population keeps growing for decades after fertility drops below replacement (momentum).
- **Data:** UN World Population Prospects (by country, age and sex), free to download.

---

## Tied to the news (December 2026)

### Arctic warming faster than the rest of the planet — S
- **Hook:** the new Arctic Report Card.
- **Play with:** shrink the sea ice and watch dark ocean absorb more sunlight, which warms it, which melts more ice (the albedo feedback). A toggle to switch the feedback off shows how much it adds.

### Finding planets by bending light (microlensing) — S
- **Hook:** first images from NASA's Roman Space Telescope, whose survey will find planets this way.
- **Play with:** slide a star in front of a distant one and watch the brightness spike; add a planet and see the small extra blip it makes. Change the planet's mass and distance.

### Black holes found by wobble — S
- **Hook:** Gaia's map revealed hidden black holes and new planets.
- **Play with:** a star circling an unseen partner wobbles across the sky; set the partner's mass and the star's distance, then shrink the wobble to Gaia's precision to see what it can and can't detect.

### "Hidden" hearing loss — S
- **Hook:** NPR reports it may affect over a billion young people, partly from headphones.
- **Play with:** choose a volume and listening time and watch the day's "noise dose" fill up; an audio demo of how the damage makes speech in noise harder to follow.
- **Care:** health topic. Use published exposure limits (WHO, NIOSH), cite them, give no medical advice.

---

## Timeless science

### Physics and space
- **Rocket to orbit — M:** launch with different speeds and angles; see why orbit means "falling sideways fast enough", and why most of a rocket is fuel.
- **Tides — S:** the Moon and Sun pulling on the oceans; why two tides a day; spring and neap tides.
- **Waves and the double slit — S:** ripples in a tank, sound, light; interference patterns; what happens when you watch which slit.

### Earth science
- **Earthquake waves — M:** P and S waves through Earth's layers; the shadow zone; find a quake's location from three stations.
- **Carbon budget "bathtub" — S:** emissions flow in, oceans and land take some out; why the level keeps rising while emissions only slow down.

### Biology
- **Predator and prey — S:** rabbit and fox populations rising and crashing in cycles; add disease, hunting or a harsh winter.
- **Natural selection — S:** moths on light and dark tree bark; birds eat the ones they can see; watch the colors shift over generations.

### Energy
- **Nuclear chain reaction — M:** neutrons splitting atoms; control rods and coolant; why a reactor can't explode like a bomb (enrichment).

---

## Notes: population simulator

### Is it feasible?
Yes. Demographers project populations with the "cohort-component" method: take the population by age and sex, age everyone a year, remove deaths by age, add births from women's fertility by age, add migration. That loop is simple arithmetic, so a browser can run 200+ countries to 2100 in well under a second. The UN publishes the inputs it uses, so the simulator can start exactly on the UN's projection and let visitors change it.

The hard part is honesty about uncertainty: the UN's own range for 2100 runs from about 7 to 14 billion. The page should show ranges, not one confident line.

### Variables
- **Fertility (children per woman):** the main dial. Replacement is about 2.1 where few children die; more where many do. Also *when* women have children (later births slow growth even at the same total).
- **Life expectancy:** longer lives add older people and delay decline.
- **Child mortality:** sets what "replacement" actually is in each country.
- **Migration:** moves people between countries; zero for the world as a whole.
- **Sex ratio at birth:** e.g. India and China's skew toward boys means fewer future mothers.
- **Starting age structure:** a young population keeps growing for decades even below replacement (momentum); an old one shrinks even if fertility recovers.
- **Shocks (optional):** a pandemic, a war, a baby boom; a policy that lifts fertility by 0.2 (and how long it takes to matter).
- **Outputs to show:** total population, peak year and size, median age, the ratio of working-age people to people over 65, births versus deaths each year, and the years until a country halves.

### Visuals
- **Animated population pyramid** (the core view): bars for each age group, men left and women right, playing year by year. A wide base narrowing into a "coffin" shape tells the story without words.
- **Fertility slider with a ghost line:** drag it and the future line redraws instantly against the UN's projection, with its uncertainty band shaded.
- **World map** colored by fertility: above replacement (growing) and below (eventually shrinking), with a year scrubber from 1950 to 2100.
- **"Momentum" demo:** set fertility to exactly replacement and watch the population keep growing for 50 years anyway, then level off.
- **Side-by-side countries:** e.g. South Korea (about 0.7), Japan, the US, Nigeria (about 4.5); same controls, very different futures.
- **Workers per retiree** as a row of little figures that thins out over time; the economic side people feel most.
- **"Your life" line:** enter your birth year and see the world's population, median age and workers per retiree at each age you'll be.

### Regions, religion and race (asked December 8, 2026)
- **Regions:** yes. The UN data covers every country plus continents, sub-regions and income groups, so visitors can pick a region, adjust its fertility, lifespan and migration, and watch it on its own or as part of the world.
- **Religion:** possible, with its own data. Pew Research Center projects religious groups worldwide by country using fertility, age structure, switching religion and migration. Its November 2026 update (fertility 2020–25: Muslims about 3.1, Christians about 2.5) projects Muslims overtaking Christians around 2035, so it's in the news. Check Pew's terms for reusing its data, and show switching and convergence, not only births.
- **Race and ethnicity:** no worldwide data exists. Most countries don't record race, some forbid it, and the categories differ by country. Only a few countries publish projections (the US Census Bureau does, by race and Hispanic origin). A US-only view is possible, but categories shift with intermarriage and how people identify, so projections are weak.
- **Care:** group-by-group population projections are the material of "replacement" conspiracy claims. If religion or race views are included, show the drivers that actually explain fertility differences (income, education, age, cities versus villages), show that group fertility converges over generations, cite every number, and avoid "takeover" framing such as race charts.

### World heat map (asked December 8, 2026)
- **Map:** every country's borders, colored by the chosen measure, with a timeline from 1950 to 2100 and a play button. Borders from Natural Earth (public domain; about 100 KB at world scale). Disputed borders (Kashmir, Crimea, Western Sahara, Taiwan and others) need one stated convention; Natural Earth offers versions for this.
- **Layers to switch between:**
  - Growth or decline: percent per year, with a two-sided color scale (blues growing, reds shrinking, near-white flat), plus "years to double" or "years to halve".
  - Fertility versus replacement: above or below about 2.1, so the line between growing and eventually shrinking countries is visible.
  - Net migration: people per 1,000 gained or lost each year.
  - Life expectancy, median age, workers per retiree.
- **Migration arcs:** the UN's International Migrant Stock data gives where migrants were born and where they live now, by country pair, every five years, so the biggest routes can be drawn as arcs (e.g. Mexico → US, India → Gulf states, Syria → Turkey and Germany). That's where people live now, not yearly moves; label it so.
- **Hover a country:** its numbers and a small population pyramid. **Click:** it becomes the country being simulated, and changes to its sliders recolor the map.
- **Flat or globe:** a flat map is easiest to read and compare; a spinning globe is the more striking opening view. Both can be drawn from the same data (d3-geo, canvas), so start on the globe and offer a flat-map toggle.

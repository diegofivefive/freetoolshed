# Build plan: World Population Simulator

Draft for review, December 8, 2026. Nothing is built yet. The decisions that need your call are at the end.

Working title: **"World Population Simulator: Growth, Decline and the Replacement Rate"**
Page: `/simulators/world-population` (ad-free, full width, like the other four)

---

## 1. The one question it answers

**"Where is the world's population heading, and why?"**

Everything on screen should help answer that. Anything that doesn't is cut or tucked behind "More". This is the guard against it getting convoluted.

## 2. How it stays simple with this much data

1. **One map color at a time.** The map shows one measure (for example growth or life expectancy), picked from a short list. Measures are never stacked on top of each other. Migration arcs are the only overlay, and they're off by default.
2. **Start on the answer, not the controls.** It opens on the UN's projection playing across the globe. The controls are there, but nothing needs touching to learn something.
3. **Three modes, each for one kind of visitor:**
   - **Story:** a short guided tour, 6 steps, click "Next". For people who want the point.
   - **Explore:** the map, timeline and a country panel with what-if switches. For people who want to poke.
   - **Compare:** two to four countries side by side with the same controls.
4. **Every change is shown against the UN line.** When you move a slider, the UN's projection stays as a faint "ghost" line with its shaded uncertainty band, so you always see what you changed and how far it is from the experts' range.
5. **At most five main controls are visible.** Rarer ones live in a "More variables" drawer.
6. **Plain words everywhere.** "Children per woman", not "TFR". Each control has a one-line "what this means" tip.
7. **One button undoes everything:** "Reset to UN projection".

## 3. Screen layout (Explore mode)

```
┌───────────────────────────────────────────────────────────────┐
│ [Story] [Explore] [Compare]       Map shows: [Growth ▾]  [Globe/Flat] │
├──────────────────────────────────────────┬────────────────────┤
│                                          │  JAPAN             │
│            GLOBE / MAP                   │  124 M  ▼ -0.5%/yr │
│   countries colored by the chosen        │  halves in ~95 yrs │
│   measure; hover = numbers,              │  ┌──────────────┐  │
│   click = select country or region       │  │  population  │  │
│                                          │  │   pyramid    │  │
│   (optional migration arcs)              │  └──────────────┘  │
│                                          │  Children/woman 1.2│
│                                          │  [====|------]     │
│                                          │  Life expectancy   │
│                                          │  Migration [on]    │
│  legend: shrinking ◀──── ────▶ growing   │  More variables ▸  │
├──────────────────────────────────────────┴────────────────────┤
│ ▶ 1950 ─────────────────●──────────────────────────── 2100    │
│   world: 8.2 B   peak 10.3 B in 2084 (UN)   your scenario: …  │
└───────────────────────────────────────────────────────────────┘
```

On phones it stacks: map on top, timeline, then the country panel as a sheet that slides up.

## 4. Map measures (pick one)

| Measure | Colors | What it shows |
|---|---|---|
| **Growth or decline** (default) | blue = growing, red = shrinking, pale = flat | percent per year; hover gives "doubles in X years" or "halves in X years" |
| **Children per woman** | split at replacement (about 2.1) | which countries will eventually shrink without migration |
| **Net migration** | green = gaining people, purple = losing | per 1,000 residents per year |
| **Life expectancy** | one-color scale | years at birth |
| **Median age** | one-color scale | how old the country is |
| **Workers per retiree** | one-color scale | people aged 15–64 for each person 65+ |

Overlay (off by default): **migration arcs.** The biggest routes, from where people were born to where they live now, thicker for more people. Labelled as "where migrants live today", because the data shows where people live, not yearly moves.

## 5. Variables you can switch on and off

Each one starts on the UN's assumption. The visitor can switch it off or change it, for the selected country, a whole region, or the world.

| Variable | Choices | Teaches |
|---|---|---|
| **Future fertility** | UN path / hold today's level / slider 0.5–6 / "instantly hit replacement" | the replacement rate; momentum |
| **Life expectancy gains** | UN path / frozen at today / slider | why ageing populations shrink later |
| **Migration** | on (UN) / off (closed borders) / slider | how much migration props up countries like Germany or Canada |
| **Momentum demo** | one button | set fertility to exactly replacement and watch growth go on for about 50 years |
| *More variables:* | | |
| Age at first child | UN / later by up to 5 years | later births slow growth at the same family size |
| Boys per 100 girls at birth | UN / natural (105) | fewer future mothers where boys are favored |
| One-off shock | pandemic, war, baby boom; pick a year and size | shocks echo for generations in the pyramid |

Regional changes apply to every country in the region (for example "Sub-Saharan Africa: fertility −0.5"), and the map recolors live.

## 6. Story mode (6 steps)

1. **8.2 billion and slowing.** The globe plays 1950 to today; growth peaked in the 1960s.
2. **The magic number: 2.1.** What replacement means, and why it's higher where more children die.
3. **Half the world is already below it.** The map flips to children per woman.
4. **Why it keeps growing anyway.** The momentum demo, with Nigeria and South Korea pyramids side by side.
5. **Peak and decline.** The UN says about 10.3 billion in the 2080s; some researchers say 9 billion by the 2050s. Both shown with their ranges, and why they differ.
6. **Now you try.** Hands the visitor Explore mode with a challenge, e.g. "Can you keep Japan above 100 million in 2100?"

## 7. Data (all free)

| Data | Source | Use | Terms |
|---|---|---|---|
| Population by age and sex, fertility, life expectancy, migration; 1950–2100; every country and region; low/medium/high variants | UN World Population Prospects 2024 (or 2026 if it's out) | the core | free with attribution (CC BY 3.0 IGO); confirm |
| Country borders | Natural Earth, 1:110m | the map | public domain |
| Migrants by country of birth and country where they live | UN International Migrant Stock 2024 | migration arcs | free with attribution; confirm |
| Religion by country (fertility, switching) | Pew Research Center, November 2026 update | optional Religion view (see decisions) | check Pew's reuse terms |

Size budget: the raw UN files are hundreds of megabytes. A prep script reduces them to what the page needs (5-year age groups, the yearly measures, and pyramids every 5 years), aiming for **under 2 MB compressed**, so it loads in a second or two without a start screen.

## 8. The engine

The standard demographers' method (cohort-component): each year, age everyone by one year, remove deaths by age, add births from fertility by mother's age, add net migration. It runs in the browser in milliseconds per country.

**Accuracy check:** with every switch left on the UN's assumption, the engine must reproduce the UN's own projection for each country to within about 1–2%. This becomes an automated test, so later changes can't quietly break it.

## 9. Build steps

| # | Step | Result | Time |
|---|---|---|---|
| 1 | **Data prep script:** download UN WPP, Natural Earth and Migrant Stock; trim and pack to compact files; record versions and sources | `scripts/population-data.mjs` and data files | 1–1.5 days |
| 2 | **Engine and accuracy tests:** cohort-component model; tests against the UN medium variant for a spread of countries | engine + vitest tests | 1–1.5 days |
| 3 | **Map:** globe and flat views (d3-geo on canvas), the measures, legend, timeline with play, hover and click | working map | 2 days |
| 4 | **Country panel:** pyramid, key numbers, the main switches, "More variables", region selection, ghost line and range | Explore mode | 1.5–2 days |
| 5 | **Story mode** (6 steps) and **Compare mode** | all three modes | 1.5 days |
| 6 | **Migration arcs** overlay | overlay | 0.5–1 day |
| 7 | **Page:** title, guide cards, FAQ, sources and methods, credits; added to the Simulators list, home page and sitemap | live-ready page | 0.5–1 day |
| 8 | **Testing:** desktop, tablet and phone in the browser; accuracy spot checks against the UN's published numbers; slow-connection load time | ready to ship | 0.5–1 day |

**Total: about 9–12 working days** for everything above. A first usable version (steps 1–4 and 7–8, Explore mode only) is about 6–7 days, and Story, Compare and arcs can follow.

Built the same way as the incident simulator: plain JavaScript files in `src/app/simulators/world-population/_sim/src/`, bundled by `scripts/build-sims.mjs` into one file, embedded on an ad-free page. d3-geo (small, about 50 KB) is the only library added.

## 10. Careful with

- **Uncertainty:** always show the UN's range, never only one line. The UN's 95% range for 2100 is about 9.0–11.4 billion (its low and high variants, 7.0–14.4 billion, are what-ifs of half a child fewer or more per woman, not a range).
- **Disputed borders** (Kashmir, Crimea, Western Sahara, Taiwan and others): use one stated convention and say so on the page.
- **Neutral wording:** "growing" and "shrinking", not "crisis" or "collapse". Show the effects (workers per retiree, median age) and let people draw conclusions.
- **Religion** (if included): show switching and convergence as well as births, and the real drivers of fertility differences (income, education, cities); cite every number; no "who's taking over" charts.
- **Race:** left out. No worldwide data exists; only a few countries record it, with categories that don't match.

## 11. Decisions for you

1. **Religion view:** include it in the first version, add it later as a fourth mode, or leave it out?
2. **Opening view:** spinning globe (more striking) or flat map (easier to compare)? Both will exist; this is just which one people see first.
3. **First release:** everything at once (about 9–12 days), or Explore mode first (about 6–7 days) with Story, Compare and migration arcs after?
4. **Name:** "World Population Simulator" or something else?

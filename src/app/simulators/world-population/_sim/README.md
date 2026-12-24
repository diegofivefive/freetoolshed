# World Population Simulator — simulator source

A standalone simulator, shown on the page in an iframe. See "Simulators Section"
in the repo's CLAUDE.md for how simulators are organized and built, and
`docs/population-simulator-plan.md` for the plan it was built from.

| Path | What it is |
| --- | --- |
| `src/index.html` | Layout and CSS; links the scripts below |
| `src/vendor-d3.js` | d3-array 3.2.5, internmap 2.0.3 and d3-geo 3.1.2 (ISC license), for map projections |
| `src/data-map.js` | Generated: country borders (`WPS_MAP`), Natural Earth 1:110m, matched to UN ISO3 codes |
| `src/data-population.js` | Generated: UN data for 237 countries and areas plus regions (`WPS_DATA`) |
| `src/data-religion.js` | Generated: Pew religion shares for 200 countries, 2020 and 2070 (`WPS_RELIGION`) |
| `src/data-ethnicity.js` | Generated: census groups, Latin America shares, diversity score, EPR groups, born-abroad share and official projections (`WPS_ETHNICITY`) |
| `src/engine.js` | Cohort-component projection, no DOM code (`POPENGINE.project`, `calibrate`, life tables, replacement level) |
| `src/model.js` | Places (world, regions, subregions, countries), per-place scenario settings, every number shown (`MODEL`) |
| `src/religion.js` | Religion view data: interpolation and regional totals (`RELIGION`) |
| `src/ethnicity.js` | Race and ethnicity tab: map measures, colors and regional summaries (`ETHNICITY`) |
| `src/theme.js` | Light or dark to match the site, and the canvas colors (`THEME`). The values are CSS variables in `index.html` |
| `src/fonts.css` | Besley and Geist, embedded (SIL Open Font License 1.1) |
| `src/map.js` | Canvas map, flat or globe; color classes, hover picking, zoom and pan (`MAP`) |
| `src/app.js` | Wires the map, timeline, place panel, what-if controls and the subject tabs |
| `scripts/prep-data.mjs` | Builds `data-population.js`, `data-map.js` and `validation/un-variants.json` from `raw-data/` (about 80 s) |
| `scripts/prep-religion.mjs` | Builds `data-religion.js` from Pew's Appendix B text |
| `scripts/prep-ethnicity.mjs` | Builds `data-ethnicity.js` from `raw-data/ethnicity/` and `raw-data/migrant-stock/` |
| `validation/un-variants.json` | Generated: the UN's what-if projections (zero migration, constant fertility, …) for 2050 and 2100, for the tests |
| `scripts/data-updates/` | Corrections the UN published after the 2024 files (Togo, January 2026); `prep-data.mjs` applies them |
| `model.test.ts` | Vitest tests: panel and map numbers against the UN's, settings inside settings, a shape or dot for every place |
| `engine.test.ts` | Vitest tests: life expectancy fit, the UN projection, calibration, the UN's what-if projections, scenario sanity |
| `ethnicity.test.ts` | Vitest tests: race and ethnicity data ranges, codes and the `ETHNICITY` helpers |

## Data

`raw-data/` is gitignored (about 420 MB). To rebuild the data files, download into it:

- `wpp2024/` from https://population.un.org/wpp/downloads (CSV format):
  `WPP2024_Demographic_Indicators_Medium.csv.gz`, `WPP2024_Demographic_Indicators_OtherVariants.csv.gz`,
  `WPP2024_PopulationBySingleAgeSex_Medium_1950-2023.csv.gz`, `WPP2024_PopulationByAge5GroupSex_Medium.csv.gz`,
  `WPP2024_Fertility_by_Age5.csv.gz`, `WPP2024_Life_Table_Abridged_Medium_1950-2023.csv.gz`
- `naturalearth/ne_110m_admin_0_countries.geojson` from https://www.naturalearthdata.com/
- `pew/future-of-world-religions-2026.pdf` from Pew Research Center, then extract
  Appendix B to `pew/appendix-b.txt` (command in `scripts/prep-religion.mjs`)
- `ethnicity/` and `migrant-stock/` for the race and ethnicity tab: sources, files and
  licenses are listed in `docs/ethnicity-data-check.md` and at the top of
  `scripts/prep-ethnicity.mjs`

Then, from the repo root:

```
node src/app/simulators/world-population/_sim/scripts/prep-data.mjs
node src/app/simulators/world-population/_sim/scripts/prep-religion.mjs
node src/app/simulators/world-population/_sim/scripts/prep-ethnicity.mjs
pnpm build:sims
```

## How the engine works

Each year from mid-2023: everyone ages a year; deaths by single year of age come
from the country's own 2023 death rates blended toward Japan's (the lowest), with
the blend solved per year to match the UN's life expectancy; births come from
children per woman and the 2023 age pattern of fertility (shifted with the UN's
mean age at childbearing), split by the sex ratio at birth; net migration uses a
fixed yearly flow by age and sex taken from the UN's own 2030 pyramid for
countries where migration is large, and a standard migrant age profile
elsewhere.

What the engine misses on the UN's path is worked out per year, age group and sex
from the UN's projected pyramids (`unPath`), and added to every scenario
(`correction`, `calibrate`), so the UN path is reproduced exactly. Nearly all of it
is the ages of future migrants, so it's scaled with the scenario's migration and is
zero with closed borders. Don't go back to multiplying by UN total ÷ engine total:
that put the Gulf states' closed-border results 19–41% too high.

World and region figures on the UN's path are the UN's own; a scenario adds the
change in the countries' average (`summary` in `model.js`).

Open `src/index.html` directly in a browser while editing, then run
`pnpm build:sims` to update `public/embeds/world-population.html`.

Wording: neutral ("growing", "shrinking"). Religion: show switching and migration
as well as births, cite Pew, no "replacement" or "takeover" framing. Race and
ethnicity: show each country's own categories in its own words, never merge them
onto one global scale, flag census-question changes, no "majority-minority"
headlines. Ethnic Power Relations is CC BY-NC-SA 4.0: credit ETH Zurich and share
values derived from it under the same license; revisit if the site's ads ever
earn outside revenue.

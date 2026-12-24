# 48-State Motorcycle Loop — route map embed

Standalone page built to `public/embeds/usa-48-state-motorcycle-loop.html` by
`pnpm build:sims`. It loads nothing from the network.

- `src/index.html`, `src/style.css`, `src/app.js` — the map (drag, wheel and
  pinch zoom), the day list and the signature road list.
- `src/places.js` — big cities for the "nearest" list, and rough winter closing dates
  for the season note.
- The chosen starting town is shared with the page's downloads through localStorage;
  the page's side is `src/lib/usa-48-loop/`, which also renumbers the GPX files.
- `src/data.js` — generated; the lower-48 outline and each day's route are
  pre-projected (d3-geo `geoAlbersUsa`, 1000×620 viewBox) so the page needs no
  map library. Day records carry towns, miles, moving hours, signature roads
  and main road names; there are no calendar dates.
- `scripts/pack-route.mjs` — regenerates `data.js` from the route build's
  `plan.json`, `route.json` and us-atlas `states-10m.json`
  (`npm i d3-geo topojson-client us-atlas`, then run it next to those files). The
  route itself was built with the motorcycle-route-planner skill's scripts.
  Run `pack-detail.mjs` after it.
- `scripts/pack-detail.mjs` — redraws each day's line in `data.js` from the published
  daily tracks (GPX) so it holds up when zoomed in, cuts each signature road out of its
  day's track, and adds state name positions. No dependencies:
  `node scripts/pack-detail.mjs`. It prints each road's length against its listed miles.

## Public version

The public loop starts and ends in El Dorado, KS, and crosses Nebraska on the Sandhills
Journey Scenic Byway (NE-2). No calendar dates are published.

## How the route was built

OpenStreetMap roads routed with Valhalla's `motorcycle` costing (public
FOSSGIS server): signature roads at `use_highways 0.2, use_curvature 0.8`,
connectors at `use_highways 0.35, use_curvature 0.6`, `use_trails 0`.
Waypoints use `search_filter.min_road_class = tertiary` so they can't snap onto
farm tracks. Every leg was scanned with `trace_attributes` for unpaved edges
and rerouted with `exclude_locations`; the loop was checked to stay inside the
US (the Michigan–Pennsylvania leg is forced along Ohio's Lake Erie shore).
Overnight towns come from Census 2010 place populations.

GPX downloads live in `public/downloads/adventures/usa-48-state-motorcycle-loop/`.

Data: © OpenStreetMap contributors (ODbL). State outlines: us-atlas (US Census
Bureau cartographic boundaries).

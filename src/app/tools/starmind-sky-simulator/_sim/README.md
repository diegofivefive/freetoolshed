# Starmind Night Sky Simulator — simulator source

A standalone WebGL 2 simulator, shown on the tool page in an iframe. See
"Standalone HTML Simulators" in the repo's CLAUDE.md for how simulators are
organized and built.

| Path | What it is |
| --- | --- |
| `src/index.html` | Markup and CSS; links `data.js` and `main.js` |
| `src/main.js` | All simulator code (astronomy, orbits, brightness, rendering, UI) |
| `src/data.js` | Packed star catalog, constellation lines and map outlines (generated) |
| `scripts/pack.py` | Rebuilds `src/data.js` from `raw-data/` |
| `raw-data/` | Downloaded catalogs (git-ignored) |

Open `src/index.html` directly in a browser while editing. Then run
`pnpm build:sims` to update `public/embeds/starmind-sky-simulator.html`.
That built file is also the standalone version: it runs offline on its own.

Rebuilding the packed data is only needed to change the catalogs (e.g. the
V ≤ 6.5 star limit):

```bash
python3 -I src/app/tools/starmind-sky-simulator/_sim/scripts/pack.py \
  src/app/tools/starmind-sky-simulator/_sim/raw-data \
  src/app/tools/starmind-sky-simulator/_sim/src/data.js
```

`raw-data/` holds the Yale Bright Star Catalog 5th ed. (`bsc5.dat`),
d3-celestial constellation lines (`const.json`) and Natural Earth outlines
(`*.geojson`). Download them again if it's missing.

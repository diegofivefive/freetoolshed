# Nuclear explosion simulator

Effects only. Never add how weapons are designed or built.

- `src/engine.js`: blast, heat, radiation, fallout and casualty formulas, with their published sources.
- `src/view.js`: the 3D model (three.js, bundled in `three.js`).
- `src/world.js`: place search and map loading. Twelve cities are files in `public/embeds/nuclear-data/cities`. Any other place is read live from Overture Maps (buildings, water, roads) and GHS-POP (population), both on Amazon S3. If those can't be reached, distances and effects still work.
- `src/app.js`: controls, panels, timeline, 1945 comparison and share links.
- `scripts/`: how the city files, the world map, the main roads, the towns and the list of places were made (Python).

Data in `public/embeds/nuclear-data`: `cities/` (12 prepared cities), `world.json` (coastlines, lakes, borders and state lines), `roads.json` (main roads), `places.txt` (places over 8,000 people) and `towns/` (218 files of 12 by 12 degrees, towns over 1,000 people, loaded only for the area in view).

Survival guidance comes only from official sources (FEMA, CDC, REMM, FDA, EPA, OSHA), is cited on the page, and must always say what each measure does not do. The dirty bomb shows published planning results only; never add anything about how a device would be made.

Overture keeps only its two newest releases, so `world.js` looks up the latest one each time.

Build with `node scripts/build-sims.mjs nuclear-explosion`. The data folder is not built; it's served as is.

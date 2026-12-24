# Solar eclipse simulator source

A standalone simulator, shown on the page in an iframe. See "Simulators Section"
in the repo's CLAUDE.md for how simulators are organized and built.

| Path | What it is |
| --- | --- |
| `src/index.html` | Page shell; links the styles and scripts below |
| `src/styles.css`, `src/fonts.css` | Look; Besley and Geist (both OFL) embedded so nothing loads from the network |
| `src/eclipses.js` | The eclipses on offer: Besselian elements, places, published check values (`ECLIPSES`) |
| `src/engine.js` | Contact times, coverage, path, planets; no DOM code (`ENGINE`) |
| `src/photo.js` | Exposure, framing and drift math (`PHOTO`) |
| `src/content.js` | All the words: stages (Plain and Technical), setups, sources, place notes (`CONTENT`) |
| `src/data.js` | Bright stars and coastlines (`DATA`) |
| `src/gl.js` | WebGL2 sky, Sun, Moon, corona and camera exposure (`GL`) |
| `src/sky.js` | Turns a place and time into a scene for `GL` (`SKY`) |
| `src/globe.js` | Map globe with the path or coverage lines, and wheel and pinch zoom (`GLOBE`) |
| `src/space.js` | Earth from space with the shadow, and the side view of the cone (`SPACE`) |
| `src/lab.js` | The seven experiments: words and demos (`LAB`) |
| `src/app.js` | Time, timeline, panels and the five views |
| `engine.test.ts` | Vitest tests against published values |

Rules that are easy to break:

- Clock times use TT-UTC = 69.184 s (`ENGINE.CLOCK_DT`), not the delta T forecast
  printed with the elements. The forecast is about 3.5 s off for these years.
- Don't take the Moon's position from the Starmind simulator. It is about 65 s
  and 80 km off for the 2027 eclipse.
- Credit and link "Eclipse Predictions by Fred Espenak, www.EclipseWise.com".
- The eye cue and the camera cue are separate: a camera filter comes off as the
  diamond ring appears, eclipse glasses only after the last bead has gone.
  Neither ever comes off for a partial or annular eclipse.
- The corona, prominences and beads are illustrative and must be labelled so.

- The wheel zooms the globe only after the mouse has moved over it, and goes back to
  the page at the zoom limit. One finger scrolls the page, two fingers zoom.
- A partial eclipse (`kind: "partial"`) has no path: `ENGINE.path` returns an empty list.

Open `src/index.html` directly in a browser while editing, then run
`pnpm build:sims` to update `public/embeds/solar-eclipse.html`.

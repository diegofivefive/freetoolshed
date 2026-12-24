# Newtonian telescope designer source

A standalone simulator, shown on the page in an iframe. See "Simulators Section"
in the repo's CLAUDE.md for how simulators are organized and built.

| Path | What it is |
| --- | --- |
| `src/index.html` | Page shell; links the styles and scripts below |
| `src/styles.css`, `src/fonts.css` | Look; Besley and Geist (both OFL) embedded so nothing loads from the network |
| `src/engine.js` | Optics, focus, visibility, cameras, balance, mirror making; no DOM code (`ENGINE`) |
| `src/data.js` | Eyepieces, cameras, Barlows, correctors, focusers, starting designs, targets (`DATA`) |
| `src/textures.js` | Moon and planet pictures (`TEXTURES`) |
| `src/fields.js` | Deep-sky pictures and star positions (`FIELDS`) |
| `src/view.js` | Eyepiece view, camera view and star shapes, on canvas (`VIEW`) |
| `src/drawing.js` | Cutaway, person-to-scale drawing and charts, as SVG (`DRAW`) |
| `src/app.js` | State, controls, checks and the five tabs |
| `engine.test.ts` | Vitest tests of the engine and the data |

Units: millimeters everywhere in the engine; angles in radians unless a name says
otherwise. Inches exist only in the display code.

## Sky pictures (`fields.js`)

Each picture is square, north up, east left, `half` arcminutes from center to edge.
It was lined up with Gaia stars or a survey plate, had its stars removed, and was
rescaled so its total light matches the object's catalog magnitude. The color value
holds brightness on a stretched scale:

    y = (R + G + B) / 3 / 255
    brightness = soft * sinh((y - floor) * asinh(max / soft))

with 1.0 equal to a surface of magnitude 22 per square arcsecond. Brightness inside
an object is therefore an estimate, not photometry. `stars` is a flat list of x (east)
and y (north) in hundredths of an arcminute, then magnitude and B-V color times 100.

Objects with no picture (M13, M45, Double Cluster, M87) get a drawn glow from
`sketch()` in `view.js`, with real stars on top. M13 also gets drawn faint stars.

## Rules that are easy to break

- Every picture credit in `FIELDS[id].credit` must stay visible in the app. The
  licenses require it.
- Focuser types are typical sizes, not measurements of named products. Don't rename
  them to brands without the maker's drawings.
- Eyepiece field stops come from makers where published. The rest are worked out from
  the apparent field and are approximate.
- On phones the site makes the frame as tall as the page inside it, so
  `position: fixed` ends up off screen. `onScreen()` in `app.js` finds what is visible.
- Share links hold the whole design in `#design=`. Keep reading old links when adding
  a setting: missing settings take their value from `BASE`.

The "Dark frames" switch in Camera view adds a typical fixed pattern and hot pixels when it
is off (`pat` in view.js). It is an illustration: the amount is scaled from read noise, not
measured for any camera. It grows with the number of shots, because stacking does not
average it out, and is dragged into streaks by however far the target drifts.

## Checking the numbers

`audit/` holds the checks from the December 2026 audit. Each recalculates the results
from its own formulas, without using the page's code, and lists what differs.

    node audit/fixed.js src
    node audit/data/check.js src
    node audit/data/snapshot.js src
    node audit/optics/check.js src --strict
    node audit/eyecam/check.js src      (its page part needs playwright)

Run all five after changing `engine.js`, `data.js` or the sums in `app.js`. A failure
means either the change is wrong or the check's expected value has to change with it:
decide which from a source, not from what the page now shows.

`snapshot.js` lists every built-in figure that changed. It is there for figures with no
published source, where a slip can't be found any other way. After a deliberate change,
run it once with `--accept`.

Whether an object can be seen comes from a published model (Crumey 2014) and a guess at
the size and brightness of its brightest part. The Horsehead's was set from observers'
reports. The 0.75x reducer has no focus shift because its maker says it is parfocal.

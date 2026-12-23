# The AI Agent Hugging Face Incident — simulator source

A standalone simulator, shown on the page in an iframe. See "Simulators Section"
in the repo's CLAUDE.md for how simulators are organized and built, and
`../PLAN.md` for the staged plan, content limits and sources.

| Path | What it is |
| --- | --- |
| `src/index.html` | Page shell; links the styles and scripts below |
| `src/styles.css`, `src/fonts.css` | Look of the simulator; Besley and Geist (both OFL) embedded so nothing loads from the network |
| `src/facts.js` | Source-tagged fact sheet (reported / expert-cited / assumption) |
| `src/scenarios.js` | Scenario presets |
| `src/engine.js` | Scenario engine and assumption ranges, no DOM code (`ENGINE.run`, `runMany`, `stateAt`) |
| `src/story.js` | All the words: ten chapters, choices, legend, each in Plain and Technical (`STORY`) |
| `src/gl.js` | WebGL2 renderer: wood, stone, steel and brass, shadows, lamps, routes, lights (`GL`) |
| `src/model.js` | The scale model: places, routes between them, camera shots, where each defense stands (`MODEL`) |
| `src/swarm.js` | Moves the agents; one light is one agent (`SWARM`) |
| `src/app.js` | Clock, camera, labels, counters, timeline, story panel, modes and levels (`SIM`) |
| `src/whatif.js` | What if: scenarios, switches, 100 runs, Technical estimates and comparison |
| `src/evidence.js` | Evidence: documented vs illustrative, cited timeline, numbers, conflicts, sources |
| `engine.test.ts` | Vitest tests: the as-reported run must replay the reported timeline and totals; timeline order and step links; every cited source exists |

Links can open a view: `#mode=story|whatif|evidence`, `level=tech`, `ch=<0-9>`,
`scenario=<preset id>`, `sec=<replay seconds>`, joined with `&`.

Counts on the model are literal (14 leaked keys, 11 of 24 worker machines held,
136 stored keys, 2 clusters at 22:43). Anything drawn that the sources don't
state belongs in `STORY.legend.illustrative`.

Open `src/index.html` directly in a browser while editing, then run
`pnpm build:sims` to update `public/embeds/ai-agent-hugging-face-incident.html`.

Content limit: attacker steps are plain labels only. No techniques, commands,
exploit details or evasion methods.

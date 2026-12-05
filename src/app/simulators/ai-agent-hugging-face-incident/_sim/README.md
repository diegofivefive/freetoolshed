# The AI Agent Hugging Face Incident — simulator source

A standalone simulator, shown on the page in an iframe. See "Simulators Section"
in the repo's CLAUDE.md for how simulators are organized and built, and
`../PLAN.md` for the staged plan, content limits and sources.

| Path | What it is |
| --- | --- |
| `src/index.html` | Layout and CSS; links the scripts below |
| `src/facts.js` | Source-tagged fact sheet (reported / expert-cited / assumption) |
| `src/scenarios.js` | Scenario presets |
| `src/engine.js` | Scenario engine and assumption ranges, no DOM code (`ENGINE.run`, `runMany`, `stateAt`) |
| `src/opsmap.js` | Operations map on a canvas: layouts by aspect ratio, agent swarm, system states, counters, camera (`OPSMAP`) |
| `src/heartbeat.js` | Timeline behind the playback slider (message traffic, attackers, event ticks) and chapter buttons |
| `src/story.js` | Story mode: Story/Explore switch, eight sourced chapters that pause at their ends, the "What would have stopped this?" ending (`SIM.story`). Starts in Explore when the link has `scenario=`, `t=` or `mode=` |
| `src/ui.js` | Wires the map, message bubbles, moment banners, event log, playback, General/Detailed switch. Test hooks: `#scenario=<preset id>&t=<hours since May 7>`; `window.SIM` |
| `src/controls.js` | Scenario picker, agent and defense controls, run mode, Detailed-view estimate editor |
| `src/results.js` | Results tab: this run vs what happened, and 100 random runs vs the as-reported settings |
| `src/facts-panel.js` | Facts tab: real timeline (tied to playback and the current run), key numbers, source conflicts, label key, sources |
| `engine.test.ts` | Vitest tests: the as-reported run must replay the reported timeline and totals; timeline order and step links; every cited source exists |

Open `src/index.html` directly in a browser while editing, then run
`pnpm build:sims` to update `public/embeds/ai-agent-hugging-face-incident.html`.

Content limit: attacker steps are plain labels only. No techniques, commands,
exploit details or evasion methods.

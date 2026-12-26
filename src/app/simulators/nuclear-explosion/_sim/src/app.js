(function () {
"use strict";
const E = Engine, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], clamp = E.clamp;
const WEAPONS = [ // published estimates of explosive power
  [0, "Dirty bomb (no nuclear explosion)", "An ordinary explosive that scatters radioactive material. It hurts people with the blast and leaves contamination, but there is no nuclear explosion."],
  [1, "Backpack device, SADM (1 kt)", "The top setting of a 1960s US device that one person could carry. It was never used. Still hundreds of times the Oklahoma City bomb.", 0, { ground: true }],
  [10, "Improvised device (10 kt)", "The size US emergency planners use for a terrorist bomb. They assume it goes off on the ground.", 0, { ground: true }],
  [15, "Hiroshima, 1945 (15 kt)", "Exploded about 580 m above the city.", 580],
  [21, "Nagasaki, 1945 (21 kt)", "Exploded about 500 m above the city.", 503],
  [90, "US submarine warhead, W76-1 (90 kt)", "The most common warhead on US submarines."],
  [300, "US land missile, W87 (300 kt)", "Carried by Minuteman III missiles."],
  [455, "US submarine warhead, W88 (455 kt)", "The largest warhead on US submarines."],
  [800, "Russian land missile, SS-25 (800 kt)", "One warhead per missile. Newer types are replacing it."],
  [1200, "US gravity bomb, B83 (1.2 Mt)", "The largest US bomb in recent service."],
  [5000, "Chinese land missile, DF-5A (5 Mt)", "Upper end of published estimates."],
  [50000, "Tsar Bomba, tested 1961 (50 Mt)", "The largest explosion ever set off, over an Arctic island. Too big and heavy to be a practical weapon. The rebounding blast pushed the fireball up before it could touch the ground, and only about 3% of the energy came from fission, so it left little fallout for its size.", 4000, { clear: true, fission: 0.03 }],
  [100000, "Tsar Bomba's full design (100 Mt)", "Never built at full size. The test was deliberately halved to cut fallout. Nothing this large has been tested, so every distance here is an extrapolation."] ];
const K = Math.log(172800 / 0.25 + 1), tOf = (s) => 0.25 * (Math.exp(K * s) - 1), sOf = (t) => Math.log(t / 0.25 + 1) / K;
const CITIES = [["nyc", "New York", "United States", 40.7484, -73.9857], ["ldn", "London", "United Kingdom", 51.5074, -0.1278], ["was", "Washington", "United States", 38.8895, -77.0353], ["lax", "Los Angeles", "United States", 34.0522, -118.2437], ["chi", "Chicago", "United States", 41.8819, -87.6278], ["par", "Paris", "France", 48.8566, 2.3522], ["mow", "Moscow", "Russia", 55.752, 37.6175], ["bei", "Beijing", "China", 39.9042, 116.4074], ["tyo", "Tokyo", "Japan", 35.6812, 139.7671], ["del", "Delhi", "India", 28.6315, 77.2167], ["hir", "Hiroshima", "Japan", 34.39468, 132.45462], ["nag", "Nagasaki", "Japan", 32.77372, 129.86325]].map(([id, name, sub, lat, lon]) => ({ id, name, sub, lat, lon }));
const S = { kt: 90, ground: false, gx: 0, gy: 0, yx: 2.6, yy: -2.4, mode: "watch", unit: "mi", tap: "you", t: 0, playing: false, speed: "auto", wind: 24, dir: 65, rain: 0, cover: 1, go: 10, stay: 24, days: 14, strength: 300, cam: "follow" };
let view, fall, bomb, dirty = false, wpn0 = 5, people, city = CITIES[0], grid = null, towns = [], wide = null, spot = "", load = { text: "", note: "", noPeople: false }, dirtyPanel = true, wpn = 5;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), airburst = () => WEAPONS[wpn] && WEAPONS[wpn][3] || E.airHeight(S.kt);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- formatting ---- */
const sig = (x, n = 2) => { if (!x) return 0; const p = 10 ** (n - 1 - Math.floor(Math.log10(Math.abs(x)))); return Math.round(x * p) / p; };
const dist = (m) => { const v = S.unit === "mi" ? m / 1609.344 : m / 1000, u = S.unit === "mi" ? " mi" : " km"; if (v < 0.19) return S.unit === "mi" ? Math.round(sig(m / 0.3048)).toLocaleString() + " ft" : Math.round(sig(m)) + " m"; return (v < 10 ? v.toFixed(1) : Math.round(v)) + u; };
const speed = (ms) => S.unit === "mi" ? Math.round(sig(ms * 2.23694)).toLocaleString() + " mph" : Math.round(sig(ms * 3.6)).toLocaleString() + " km/h";
const press = (p) => S.unit === "mi" ? (p < 10 ? p.toFixed(1).replace(".0", "") : Math.round(sig(p))) + " psi" : Math.round(sig(p * 6.895)) + " kPa";
const secs = (t) => t < 10 ? t.toFixed(1) + " seconds" : t < 90 ? Math.round(t) + " seconds" : (t / 60).toFixed(t < 600 ? 1 : 0) + " minutes";
const hours = (h) => h < 1 ? Math.round(h * 60) + " minutes" : h < 10 ? h.toFixed(1) + " hours" : Math.round(h) + " hours";
const size = (kt) => kt <= 0 ? "no nuclear explosion" : kt >= 1000 ? sig(kt / 1000, 2) + (sig(kt / 1000, 2) === 1 ? " megaton" : " megatons") : sig(kt, kt < 100 ? 2 : 3) + (sig(kt, 2) === 1 ? " kiloton" : " kilotons");
const count = (n) => n < 0.5 ? "0" : n < 100 ? "under 100" : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " million" : Math.round(sig(n)).toLocaleString();
function clock(t) { if (t < 1) return t.toFixed(2) + " s"; if (t < 60) return t.toFixed(1) + " s"; if (t < 3600) return Math.floor(t / 60) + " min " + String(Math.floor(t % 60)).padStart(2, "0") + " s"; const h = t / 3600; return h < 24 ? Math.floor(h) + " h " + String(Math.floor(h * 60 % 60)).padStart(2, "0") + " min" : Math.floor(h) + " hours"; }

/* ---- model ---- */
const youDist = () => Math.hypot(S.yx - S.gx, S.yy - S.gy) * 1000;
const extra = () => WEAPONS[wpn] && WEAPONS[wpn][4] || {}, fission = () => extra().fission || (S.kt <= 25 ? 1 : 0.5);
function rebuild() {
  dirty = S.kt <= 0;
  bomb = { kt: Math.max(S.kt, 0.001), h: dirty || S.ground ? 0 : airburst(), vis: 20, dirty, clear: !S.ground && extra().clear };
  fall = dirty ? E.dirtyModel(S.strength, S.wind) : E.falloutModel(S.kt, fission(), S.wind, 0.23, S.rain); people = null;
  if (view) { view.setBomb(bomb, S.gx, S.gy); view.setFallout(fall, S.dir * Math.PI / 180); view.setRings(zones().filter((z) => !dirty || z.key === "blast").map((z) => ({ km: z.r / 1000, color: z.color, dash: z.dash }))); }
  dirtyPanel = true;
}
function zones() {
  const b = bomb, R = (f, l) => E.reach(f, l), p = (l) => R((x) => E.psiAt(b, x), l);
  if (dirty) return [
    { key: "blast", name: "Explosion damage", color: "#ff5a36", r: 120, text: "From the ordinary explosive, not from radiation. People nearby are killed or injured by the blast itself." },
    { key: "hot", name: "Contaminated area", color: "#d9835c", r: E.reach((x) => fall.rate1(x / 1000, 0), 0.01, 3e4), text: "Over 10 milliroentgen an hour. Responders close this off. Staying here for days adds up, so people are moved out." },
    { key: "trace", name: "Detectable dust", color: "#b0695f", r: E.reach((x) => fall.rate1(x / 1000, 0), 0.001, 6e4), text: "Measurable but low. The main cost here is cleaning, not illness." } ];
  return [
    { key: "fire", name: "Fireball", color: "#fff1d6", r: b.h > E.fireballMax(b) ? 0 : Math.sqrt(E.fireballMax(b) ** 2 - b.h ** 2), text: "Everything is vaporized or melted." },
    { key: "p20", name: "Almost total destruction", color: "#ff5a36", r: p(20), text: `${press(20)}: even heavy concrete buildings are wrecked. Nearly everyone dies.` },
    { key: "p5", name: "Most buildings collapse", color: "#ff9a4d", r: p(5), text: `${press(5)}: homes are flattened. About half the people at this distance die.` },
    { key: "p1", name: "Windows and light damage", color: "#e6cf9f", r: p(1), text: `${press(1)}: glass is blown inward. Most injuries here are cuts from windows.` },
    { key: "burn", name: "Third-degree burns", color: "#ff6fa0", dash: 1, r: R((x) => E.fluence(b, x), E.burn.third(b.kt)), text: "For bare skin facing the flash on a clear day. Shade or clothing helps." },
    { key: "rad", name: "Dangerous prompt radiation", color: "#8fc4ee", dash: 1, r: R((x) => E.promptDose(b, x), 500), text: "500 rad outdoors in the first minute. Often fatal without treatment." } ];
}
function countPeople() { // residents in 250 m squares out to 32 km, then in 1 km squares out to 128 km
  if (people) return people; if (!grid) return null; const zs = zones(), inz = zs.map(() => 0), LUT = [], step = 100, far = 2e5; let dead = 0, hurt = 0, lo = 0, hi = 0;
  if (dirty) { // people under the plume, not in a circle: each 250 m square is sampled at 36 points
    const a = S.dir * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a), lim = zs.map((z) => z.key === "hot" ? 0.01 : z.key === "trace" ? 0.001 : 1e9), top = zs[2].r / 1000 + 0.3;
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const n = grid[j * 256 + i], cx = (i - 127.5) * 0.25 - S.gx, cy = (j - 127.5) * 0.25 - S.gy; if (!n || Math.hypot(cx, cy) > top) continue; for (let q = 0; q < 36; q++) { const x = cx + (q % 6 - 2.5) / 24, y = cy + (Math.floor(q / 6) - 2.5) / 24, v = fall.rate1(x * sn + y * cs, x * cs - y * sn); lim.forEach((l, k) => { if (v >= l) inz[k] += n / 36; }); } }
    return people = { dead, hurt, lo, hi, inz }; }
  const cases = [[0.1, 1], [0.05, 1.3], [0.25, 0.78]]; for (let r = 0; r <= far; r += step) LUT.push(cases.map(([ex, m]) => E.harm(bomb, r + 1, ex, m)));
  const sweep = (g, km, ring) => { for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const n = g[j * 256 + i]; if (!n) continue; const cx = (i - 127.5) * km, cy = (j - 127.5) * km; if (ring && Math.max(Math.abs(cx), Math.abs(cy)) < 32 - km) continue; const x = cx - S.gx, y = cy - S.gy, r = Math.hypot(x, y) * 1000, h = LUT[Math.min(LUT.length - 1, Math.round(r / step))]; dead += n * h[0].dead; hurt += n * h[0].injured; lo += n * h[1].dead; hi += n * h[2].dead; zs.forEach((z, k) => { if (r <= z.r) inz[k] += n; }); } };
  sweep(grid, 0.25); if (wide && Math.max(zoneR("p1"), zoneR("burn")) > 2.6e4) sweep(wide, 1, true);
  return people = { dead, hurt, lo, hi, inz };
}
const zonesReachEdge = () => Math.max(Math.abs(S.gx), Math.abs(S.gy)) + Math.max(zoneR("p1"), zoneR("burn")) / 1000 > (wide ? 128 : 32);
function youFall() { if (dirty) { const a = S.dir * Math.PI / 180, dx = S.yx - S.gx, dy = S.yy - S.gy; return { r1: fall.rate1(dx * Math.sin(a) + dy * Math.cos(a), dx * Math.cos(a) - dy * Math.sin(a)), arrive: fall.arrive(Math.hypot(dx, dy)), local: true }; }
  const a = S.dir * Math.PI / 180, dx = S.yx - S.gx, dy = S.yy - S.gy, along = dx * Math.sin(a) + dy * Math.cos(a), across = dx * Math.cos(a) - dy * Math.sin(a), local = E.touchesGround(bomb); const r1 = local ? fall.rate1(along, across) : 0; return { r1, arrive: fall.arrive(along), local }; }

/* ---- panels ---- */
const HOW = () => `<details><summary>Where the numbers come from</summary>
<ul><li><b>Blast:</b> H. L. Brode's published fit for any burst height, 1987. Arrival times: Defense Nuclear Agency standard.</li>
<li><b>Heat and burns:</b> Glasstone and Dolan, <i>The Effects of Nuclear Weapons</i>, 1977, for clear air. Above 1 megaton, burn distances follow a published rule that is good to about 20 megatons.</li>
<li><b>Cloud height:</b> above 1 megaton, taken from recorded tests: Nectar and Bravo in 1954 and the Tsar Bomba in 1961.</li>
<li><b>Prompt radiation:</b> published scaling, matched to the Hiroshima and Nagasaki dose reconstruction.</li>
<li><b>Fallout:</b> the WSEG-10 model (1959), as documented by Hanifen, 1980. It assumes one steady wind, so real patterns are patchier. Rain follows the scavenging figures in Glasstone and Dolan. A dirty bomb uses a standard plume model instead, sized by published emergency planning.</li>
<li><b>People:</b> the European Commission's GHS-POP 2025 population map (where people live, so mostly nighttime), with casualty rates from the US Office of Technology Assessment, 1979.</li>
<li><b>Shelter, masks and medicines:</b> FEMA's planning guidance for a nuclear detonation (2022), Ready.gov, CDC, FDA, WHO, OSHA protection factors and the EPA's protective action guides.</li>
<li><b>City:</b> Overture Maps Foundation and OpenStreetMap contributors. Where a building's height isn't recorded, it's estimated from its size. Natural Earth for the wider map.</li></ul>
<p><b>Checks.</b> For 1 megaton on the ground at Detroit, the 1979 study estimated 220,000 deaths. This model gives 228,000. For Hiroshima, it gives ${Math.round(bandModel(PAST.hir, 0, 0.6)[0] * 100)}% killed within 0.6 miles and ${Math.round(bandModel(PAST.hir, 0.6, 1.6)[0] * 100)}% from 0.6 to 1.6 miles. The recorded figures were 86% and 27%. The 1945 tab has the full comparison.</p>
<p><b>Not included:</b> shielding by hills and buildings, fires that spread and merge, electromagnetic pulse, and deaths from fallout. Above about 10 megatons the published fits are stretched well past the explosions they were built from, so treat those distances as rough. Fallout fading as time to the power -1.2 holds for the first few months, not for years.</p></details>`;
function stageOf() { if (dirty) return S.t <= 0 ? -1 : S.t < 60 ? 0 : S.t < 1800 ? 1 : 3; const t = S.t, tm = E.tMax(S.kt); if (t <= 0) return -1; if (t < tm * 6) return 0; if (view && view.front < zones()[3].r / 1000) return 1; if (t < 900) return 2; return 3; }
function dirtyWatch() {
  const hot = zones()[1].r, yr = E.doseFlat(fall.rate1(0.15, 0), 8760);
  return `<h2>Dirty bomb in ${esc(city.name)}</h2><p class="lede">A dirty bomb is ordinary explosive packed with radioactive material. There is no nuclear explosion: no flash that burns people, no blast wave across the city, no mushroom cloud. You would see one ordinary explosion and smoke blowing away. The explosion itself does the killing, and the radioactive dust it scatters makes an area expensive and slow to clean up.</p>
  <ol class="steps"><li class="${S.t > 0 && S.t < 60 ? "on" : ""}"><b>The explosion<em>at once</em></b>A normal bomb blast. People within about ${dist(120)} are killed or hurt by it, and nearby windows break. Nobody can tell radiation is involved yet.</li>
  <li class="${S.t >= 60 && S.t < 1800 ? "on" : ""}"><b>The dust spreads<em>minutes</em></b>The wind carries a thin plume downwind. You mostly can't see it, so the colors on the map mark where it goes. The thickest part passes in about 10 to 15 minutes. Get inside, close the windows, and stay until you are told otherwise.</li>
  <li class="${S.t >= 1800 ? "on" : ""}"><b>Weeks to years<em>cleanup</em></b>Radiation levels stay roughly steady, because the materials used last for years, not hours. An area reaching about ${dist(hot)} downwind would need control, and parts of it would stay closed for months or longer.</li></ol>
  <p class="note">For comparison, the only official US planning study of this kind expected about 180 deaths at a site, all from the explosion, and roughly 36 city blocks contaminated.</p>
  <label class="field"><span>How much dust it spreads <output id="strengthOut">${strengthName()}</output></span><input type="range" data-in="strength" min="30" max="3000" step="30" value="${S.strength}"></label>
  <p class="note">Standing in the worst spot outdoors for a whole year would give about ${count(Math.round(yr))} rem, which is why people are moved out rather than left there. This simulator does not model how such a device would be made, and the sizes here come from published emergency planning, not from any recipe.</p>${HOW()}`;
}
const strengthName = () => S.strength < 200 ? "Small" : S.strength < 1200 ? "Medium" : "Large";
function watchPanel() {
  if (dirty) return dirtyWatch();
  const b = bomb, z = zones(), st = stageOf(), p5 = zoneR("p5"), p1 = zoneR("p1"), thr = zoneR("burn"), local = E.touchesGround(b), top = E.cloudTop(b.kt), w = WEAPONS[wpn];
  const li = (i, h, t, x) => `<li class="${st === i ? "on" : ""}"><b>${h}<em>${t}</em></b>${x}</li>`;
  return `<h2>${size(S.kt)[0].toUpperCase() + size(S.kt).slice(1)} over ${esc(city.name)}</h2>`.replace(" over ", S.ground ? " on the ground in " : " over ") +
  `<p class="lede">${w && w[0] === S.kt ? w[2] + " " : ""}${S.ground ? "It explodes at street level, which digs a crater and makes heavy fallout." : `It explodes ${dist(b.h)} up, so the blast spreads over a wider area.`} Press Start, or drag the timeline.</p>
  <ol class="steps">
  ${li(0, "Flash and heat", "0 to " + secs(E.tMax(S.kt) * 6), `The light arrives instantly. Most of the heat comes within a few seconds, enough to cause third-degree burns ${dist(thr)} away on a clear day.`)}
  ${li(1, "Blast wave", "to " + secs(E.arrival(b, p1)), `A wall of compressed air moves out faster than sound. It reaches ${dist(p5)} after ${secs(E.arrival(b, Math.max(p5, 50)))}, with winds of ${speed(E.windAt(b, p5))}. That is still strong enough to flatten homes.`)}
  ${li(2, "Cloud", "to about 10 minutes", `The fireball rises and pulls dust up behind it. The top reaches about ${dist(top)}.`)}
  ${li(3, "Fires and fallout", "hours to days", local ? "Fires burn in the wreckage. Soil sucked into the cloud comes back down as radioactive dust, carried by the wind." : "Fires burn in the wreckage. This burst is too high to suck up much soil, so there is little local fallout.")}
  </ol>${HOW()}`;
}
function damagePanel() {
  const z = zones(), c = countPeople();
  return `<h2>${dirty ? "What the dust covers" : "Who and what is in reach"}</h2>${dirty ? `<p class="lede">Almost everyone hurt is hurt by the explosive itself, so the toll depends on its size and on how many people are nearby, not on the radiation. The only official US planning study of such an attack expected about 180 deaths and 270 people needing treatment at each site, with up to 20,000 people carrying detectable dust.</p>` : c ? `<div class="big"><div><span>Killed</span><b>${count(c.dead)}</b><small>${count(c.lo)} to ${count(c.hi)}</small></div><div><span>Injured</span><b>${count(c.hurt)}</b><small>many with no hospital left</small></div></div>` : `<p class="lede">${load.noPeople ? "The population map couldn't be loaded, so there are no casualty estimates here. The distances below still hold." : "Loading the population map…"}</p>`}
  <p class="note">${dirty ? "Radiation sickness is not expected: the dust is spread far too thinly." : `Estimates for the first day, from blast, burns and prompt radiation, using where people live. ${zonesReachEdge() ? "The outer ring runs past the edge of the population map, so some injuries are missing. " : ""}Fires and fallout would add more.`}</p>
  <table class="zones">${z.map((q, i) => q.r > 30 ? `<tr><td><i class="${q.dash ? "dash" : ""}" style="border-color:${q.color}"></i><b>${q.name}</b><small>${q.text}</small></td><td>${dist(q.r)}${dirty && q.key !== "blast" ? "<small>downwind</small>" : ""}${c && !(dirty && q.key === "blast") ? `<small>${count(c.inz[i])} people</small>` : ""}</td></tr>` : q.key === "fire" ? `<tr><td><b>Fireball</b><small>It doesn't reach the ground at this height.</small></td><td></td></tr>` : "").join("")}</table>
  <p class="note">${dirty ? "The dust falls in a strip along the wind, not in a circle. Buildings break it up, so the real edges are patchier. Change the wind under Fallout." : "Distances are measured along the ground from the point below the explosion. Blast distances are good to about 20%, and radiation to about 200 m."}</p>${HOW()}`;
}
const rem = (d) => d < 1 ? "under 1 rem" : Math.round(sig(d)).toLocaleString() + " rem";
const stayDose = (f, hoursThere) => { const a = Math.max(f.arrive, dirty ? 0.02 : 0.25); return dirty ? E.doseFlat(f.r1, hoursThere) : E.doseBetween(f.r1, a, a + hoursThere); };
const COVER = [["Outside", 1], ["In a house", 3], ["Basement", 20], ["Deep inside a large building", 100]];
const compass = (d) => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(d / 45) % 8];
function falloutPanel() {
  const f = youFall(), local = f.local;
  const down = local ? E.reach((x) => fall.rate1(x / 1000, 0), 10, 2e6) : 0;
  if (dirty) return `<h2>Where the dust goes</h2><p class="lede">The wind carries the dust in a narrow plume. Unlike fallout from a nuclear explosion, it barely fades: these materials stay radioactive for years, so the map below is roughly what the area looks like for a long time.</p>
  ${windFields()}${youFallHtml(f)}
  <p class="note">A plume model for flat open ground. Buildings break the plume up, so the real pattern is patchier.</p>${HOW()}`;
  return `<h2>Radioactive dust</h2><p class="lede">${local ? `The cloud drops dust that gives off radiation. In the first hours and days, a strip reaching about ${dist(down)} downwind gets more than 10 roentgens an hour. Emergency planners treat that as dangerous.` : extra().clear ? "The 1961 test left little fallout for its size: the fireball never touched soil, and about 97% of the energy came from fusion. Switch to a ground burst to see the difference." : "A burst this high leaves little fallout nearby, because the fireball never touches soil. Hiroshima was like this. Switch to a ground burst to see the difference."}</p>
  ${local ? "" : `<button type="button" class="btn" data-act="ground">Explode it on the ground</button>`}
  ${windFields()}
  ${local ? `<h3>At your spot</h3><div id="youFall">${youFallHtml(f)}</div>
  <div class="seg two" role="group" aria-label="Where you shelter">${COVER.map((c) => `<button type="button" data-cover="${c[1]}" aria-pressed="${S.cover === c[1]}">${c[0]}</button>`).join("")}</div>
  <label class="field"><span>Time spent there <output id="stayOut">${hours(S.stay)}</output></span><input type="range" data-in="stay" min="1" max="336" value="${S.stay}"></label>
  <p class="note">Radiation from fallout fades fast. After 7 hours it's a tenth as strong as it was at one hour, and after 2 days a hundredth. That is why the first day indoors matters most.</p>` : ""}
  <p class="note">Assumes one steady wind and ${fission() === 1 ? "all" : fission() === 0.5 ? "half" : "about " + Math.round(fission() * 100) + "% of"} the energy comes from fission. Real fallout is patchier, and rain can create hot spots.</p>${HOW()}`;
}
function windFields() {
  const r = E.rainShare(S.kt);
  return `<label class="field"><span>Wind speed <output id="windOut">${speed(S.wind / 3.6)}</output></span><input type="range" data-in="wind" min="5" max="80" value="${S.wind}"></label>
  <label class="field"><span>Wind blowing toward <output id="dirOut">${compass(S.dir)}</output></span><input type="range" data-in="dir" min="0" max="359" value="${S.dir}"></label>
  ${dirty || !E.touchesGround(bomb) ? "" : `<div class="seg two" role="group" aria-label="Weather">${[["Dry", 0], ["Raining", 1]].map(([n, v]) => `<button type="button" data-rain="${v}" aria-pressed="${S.rain === v}">${n}</button>`).join("")}</div>
  ${S.rain ? `<p class="note">${r > 0.05 ? `Rain pulls ${Math.round(r * 100)}% of the cloud down early, in a smaller, much hotter patch, and leaves less for the long downwind trail.` : "This explosion sends its cloud far above the rain, so rain changes the pattern very little. Rain matters most for explosions under about 100 kilotons."} Real rain leaves patchy hot spots that no simple model can place.</p>` : ""}`}`;
}
function youFallHtml(f) {
  if (f.r1 < 0.05) return `<p class="lede">Your spot is outside the main fallout. Click the map downwind to move it.</p>`;
  const a = Math.max(f.arrive, dirty ? 0.02 : 0.25), d = stayDose(f, S.stay) / S.cover, yr = (dirty ? E.doseFlat(f.r1, 8760) : E.doseBetween(f.r1, a, 8760)) / S.cover;
  const say = d < 50 ? "Below the level that makes people ill soon after." : d < 200 ? "Some people feel sick within days. Long-term cancer risk goes up." : d < 600 ? "Severe radiation sickness. Many die without treatment." : "Usually fatal.";
  return `<div class="big"><div><span>Dust arrives after about</span><b>${hours(f.arrive)}</b></div><div><span>Dose while there</span><b>${rem(d)}</b></div></div><p class="note" style="color:var(--text)">${say}</p>
  <p class="note">Staying a whole year at this spot would give about ${rem(yr)}. US guidance moves people out of an area where the first year would give more than 2 rem, so this spot ${yr > 2 ? "would be evacuated for a long time" : "would probably not need long-term evacuation"}.</p>`;
}
function dirtyYou() {
  const r = youDist(), f = youFall(), mr = f.r1 * 1000, on = (a, z) => S.t > 0 && S.t >= a && S.t < z ? "on" : "", arr = f.arrive * 3600, yr = E.doseFlat(f.r1, 8760);
  const hit = mr >= 10 ? "Heavily dusted. Responders would close this area." : mr >= 1 ? "Measurable dust, well below the level that makes anyone ill." : mr >= 0.05 ? "Traces only, found with instruments." : "Outside the plume with this wind.";
  return `<h2>${dist(r)} from the explosion</h2><p class="lede">${r <= 120 ? "This close, the explosion itself is the danger." : r <= 500 ? "You hear a loud bang and may be cut by breaking glass. Responders tell everyone this close to stay indoors at first." : "You hear a bang, or nothing. The explosion can't hurt you here."}</p>
  <ol class="steps"><li class="${on(0, 60)}"><b>The explosion<em>at once</em></b>${r <= 120 ? "Blast and flying debris can kill or injure." : "No burns, no radiation from the explosion itself and no wall of wind. This isn't a nuclear explosion."}</li>
  <li class="${on(60, 1800)}"><b>The dust<em>${mr >= 0.05 ? "after " + (arr < 90 ? "about a minute" : hours(f.arrive)) : "minutes"}</em></b>${hit}${mr >= 0.05 ? ` (${mr < 1 ? "under 1" : Math.round(sig(mr)).toLocaleString()} mR per hour)` : ""}</li>
  <li class="${on(1800, 1e9)}"><b>Afterward<em>days to years</em></b>${yr > 2 ? "Get inside, take off your outer clothes and wash. You would be told to leave, and the area would stay closed until it is cleaned." : "Stay inside until you're told it's safe. Long-term evacuation is unlikely here."}</li></ol>
  <button type="button" class="btn" data-act="look">Watch from here</button><p class="note">Click the map to move your spot.</p>${HOW()}`;
}
function youPanel() {
  if (dirty) return dirtyYou();
  const r = youDist(), b = bomb, p = E.psiAt(b, r), q = E.fluence(b, r), ta = E.arrival(b, r), d = E.promptDose(b, r), w = E.windAt(b, r), f = youFall(), t = S.t, on = (a, z) => t > 0 && t >= a && t < z ? "on" : "";
  const B = E.burn, heat = q >= B.third(b.kt) ? "Third-degree burns on bare skin in direct view. Dry leaves, paper and dark curtains catch fire." : q >= B.second(b.kt) ? "Blistering second-degree burns on bare skin in direct view." : q >= B.first(b.kt) ? "Like a bad sunburn on bare skin in direct view." : "You feel warmth, but it doesn't burn. Looking at it can still dazzle or blind you for a while.";
  const blast = p >= 20 ? "Even heavy concrete buildings are wrecked." : p >= 10 ? "Most large buildings collapse or are badly damaged." : p >= 5 ? "Houses are flattened. Larger buildings lose walls and floors." : p >= 3 ? "Houses are badly damaged, and many collapse." : p >= 1 ? "Windows shatter inward and doors and roofs are damaged. Stay away from glass." : p >= 0.3 ? "Many windows break." : "You hear a long, deep boom.";
  const rad = d >= 1000 ? "Usually fatal, even if you survive the rest." : d >= 200 ? "Severe radiation sickness is likely outdoors." : d >= 50 ? "Mild sickness is possible outdoors." : "Too little to notice.";
  return `<h2>${dist(r)} from the explosion</h2><p class="lede">${ta > 5 && p > 0.3 ? `If you see the flash, you have about <b>${secs(ta)}</b> before the blast arrives. Drop, cover your head, and stay away from windows.` : p > 0.3 ? "There's almost no time between the flash and the blast." : "You're outside the damage area."}</p>
  <ol class="steps"><li class="${on(0, E.tMax(b.kt) * 6)}"><b>Flash and heat<em>at once</em></b>${heat} (${q < 10 ? q.toFixed(1) : Math.round(sig(q)).toLocaleString()} cal/cm²)</li>
  <li class="${d >= 50 ? on(0, 60) : ""}"><b>Prompt radiation<em>first minute</em></b>${rad} (${d < 1 ? "under 1" : Math.round(sig(d)).toLocaleString()} rad)</li>
  <li class="${on(ta, ta + 20)}"><b>Blast wave<em>after ${secs(ta)}</em></b>${blast} (${press(p)}, wind ${speed(w)})</li>
  <li class="${on(ta + 20, 1e9)}"><b>Afterward<em>hours to days</em></b>${f.local && f.r1 > 1 ? `Fallout begins after about ${hours(f.arrive)}. Get inside a solid building and stay for at least a day.` : f.local ? "Your spot is outside the main fallout with this wind, but wind can shift. Get inside until you're told it's safe." : "Little fallout is expected here. Get inside anyway until you're told it's safe."}</li></ol>
  <button type="button" class="btn" data-act="look">Watch from here</button>
  <p class="note">Click the map to move your spot. Being behind a solid wall or below ground lowers all of these a lot.</p>${HOW()}`;
}
function renderPanel() { const p = $("#panel"), open = p.querySelector("details")?.open, y = p.scrollTop, act = document.activeElement?.dataset?.in; if (act && p.contains(document.activeElement)) return; p.innerHTML = { watch: watchPanel, damage: damagePanel, fallout: falloutPanel, you: youPanel, past: pastPanel, survive: survivePanel }[S.mode](); if (open) p.querySelector("details").open = true; p.scrollTop = y; dirtyPanel = false; }
let lastStage;
const ringsOn = () => S.mode === "damage" || S.mode === "past";

/* ---- 1945: the model against what was recorded (Glasstone and Dolan, 1977, table 12.09) ---- */
const PAST = { // band edges in miles, then people there, killed, injured
  hir: { name: "Hiroshima", date: "August 6, 1945", kt: 15, h: 580, wpn: 3, bands: [[0, 0.6, 31200, 26700, 3000], [0.6, 1.6, 144800, 39600, 53000], [1.6, 3.1, 80300, 1700, 20000]] },
  nag: { name: "Nagasaki", date: "August 9, 1945", kt: 21, h: 503, wpn: 4, bands: [[0, 0.6, 30900, 27300, 1900], [0.6, 1.6, 27700, 9500, 8100], [1.6, 3.1, 115200, 1300, 11000]] } };
function bandModel(p, a, z) { const b = { kt: p.kt, h: p.h, vis: 20 }; let w = 0, d = 0, i = 0; for (let k = 0; k < 40; k++) { const r = (a + (z - a) * (k + 0.5) / 40) * 1609.344, h = E.harm(b, r); w += r; d += h.dead * r; i += h.injured * r; } return [d / w, i / w]; }
function pastPanel() {
  const pc = (x) => Math.round(x * 100) + "%", mi = (x) => S.unit === "mi" ? x : (x * 1.609).toFixed(1);
  const bar = (n, d, i) => `<div class="cmp"><span>${n}</span><div><i style="width:${d * 100}%"></i><i class="hurt" style="width:${i * 100}%"></i></div><b>${pc(d)}<em> / ${pc(i)}</em></b></div>`;
  return `<h2>Checked against 1945</h2><p class="lede">Nuclear weapons have been used on cities twice. These bars compare what was recorded with what this simulator predicts for the same bomb, at the same height.</p>
  <p class="key"><i></i>Killed <i class="hurt"></i>Injured</p>
  ${Object.entries(PAST).map(([id, p]) => `<h3>${p.name}, ${p.date}</h3><p class="note" style="margin-top:0">${p.kt} kilotons, ${dist(p.h)} up. ${p.bands.reduce((s, b) => s + b[3], 0).toLocaleString()} recorded deaths.</p>
    ${p.bands.map(([a, z, n, d, i]) => { const m = bandModel(p, a, z); return `<div class="band"><p>${mi(a)} to ${mi(z)} ${S.unit}, ${n.toLocaleString()} people</p>${bar("Recorded", d / n, i / n)}${bar("Simulator", m[0], m[1])}</div>`; }).join("")}
    <button type="button" class="btn" data-past="${id}">Show this bomb over ${p.name} today</button>`).join("")}
  <p class="note">The simulator assumes modern building types and people spread evenly in each band. In 1945 most homes were wooden, many people were outdoors, and hills shielded parts of Nagasaki. A firestorm burned much of Hiroshima, which the simulator doesn't model.</p>
  <p class="note">The records themselves are uncertain. These come from <i>The Effects of Nuclear Weapons</i>, 1977. Other counts, which include people who died later in 1945, run to about 140,000 for Hiroshima and 70,000 for Nagasaki.</p>${HOW()}`;
}
function marks() { const k = S.mode === "watch" || dirty ? stageOf() : S.mode === "you" && !dirty ? [E.tMax(S.kt) * 6, 60, E.arrival(bomb, youDist()), E.arrival(bomb, youDist()) + 20].filter((x) => S.t >= x).length + (S.t > 0 ? 10 : 0) : 0; if (k !== lastStage) { lastStage = k; dirtyPanel = true; } }

/* ---- labels over the model ---- */
const lab = new Map();
function label(id, cls, html, x, y, h, color) {
  let el = lab.get(id); if (!el) { el = document.createElement("div"); $("#labels").append(el); lab.set(id, el); } el.seen = true; el.className = cls; if (el.h !== html) { el.innerHTML = html; el.h = html; } el.style.color = color || "";
  const p = view.project(x, y, h); el.hidden = !p.ok; if (p.ok) { el.style.left = p.x * 100 + "%"; el.style.top = p.y * 100 + "%"; } return p;
}
function drawLabels() {
  lab.forEach((e) => e.seen = false); const D = view.cam.position.distanceTo(view.ctl.target), used = [];
  if (S.cam !== "look") { const p = label("you", "pin", spot ? esc(spot) : "You", S.yx, S.yy, 0, "#9fd0f5"); if (p.ok) used.push(p); }
  const own = D > 22 && S.cam !== "look" ? label("home", "town large under", esc(city.name), 0, 0, 0) : null; if (own && own.ok) used.push({ x: own.x, y: own.y + 0.03 }); // sits below its point, clear of the "You" marker
  const corner = (p) => p.x > 0.62 && p.y > 0.8; // the camera buttons sit there
  if (S.t <= 0 && D < 60) { const p = label("gz", "pin", S.ground || dirty ? "Explosion" : "Below the explosion", S.gx, S.gy, 0, "#ff9a6b"); if (p.ok) used.push(p); }
  if (ringsOn()) { const a = Math.atan2(view.cam.position.x - view.ctl.target.x, -(view.cam.position.z - view.ctl.target.z)); zones().forEach((z, i) => { if (z.r < 30) return; for (let k = 0; k < 10; k++) { if (dirty && i && k) break; const an = dirty && i ? Math.PI / 2 - S.dir * Math.PI / 180 : -Math.PI * 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.42 + i * 0.12, x = S.gx + Math.cos(an) * z.r / 1000, y = S.gy + Math.sin(an) * z.r / 1000, p = view.project(x, y); if (!p.ok || corner(p) || p.x < (innerWidth < 860 ? .23 : .1) || p.x > (innerWidth < 860 ? .77 : .9) || p.y < .1 || p.y > (innerWidth < 860 ? .76 : .93) || p.y < .2 && p.x < .4 || used.some((u) => Math.abs(u.x - p.x) < 0.25 && Math.abs(u.y - p.y) < 0.045)) continue; used.push(p); label("z" + i, "ring", z.name, x, y, 0, z.color); break; } }); }
  if (D > 22) { // bigger places first; smaller ones appear as you zoom in
    const phone = innerWidth < 860, dx = phone ? 0.24 : 0.12, least = D < 70 ? 0 : D < 140 ? 2500 : D < 260 ? 8000 : D < 600 ? 40000 : D < 1200 ? 150000 : 500000; let n = 0;
    const seen = new Set([city.name]);
    for (const [name, x, y, k] of towns) { if (k < least || n > (phone ? 16 : 44)) break; if (seen.has(name)) continue; if (Math.hypot(x, y) > D * 1.6) continue; const p = view.project(x, y); if (!p.ok || corner(p) || p.y < .16 || p.x < .04 || p.x > .96 || used.some((u) => Math.abs(u.x - p.x) < dx && Math.abs(u.y - p.y) < 0.05)) continue; used.push(p); seen.add(name); n++; label("t" + name + Math.round(x), "town" + (k >= 100000 ? " large" : ""), esc(name), x, y, 0); } }
  lab.forEach((e, k) => { if (!e.seen) { e.remove(); lab.delete(k); } });
}
let legendWas; function legend() { const l = $("#legend"), on = (S.mode === "fallout" || dirty && (S.t > 15 || S.mode === "survive")) && (dirty || E.touchesGround(bomb)); const key = on + "," + dirty; if (key === legendWas) return; legendWas = key; l.hidden = !on; if (on) l.innerHTML = dirty ? `<b>Outdoor radiation</b><i style="background:#ffeeca"></i>Over 1 R per hour<br><i style="background:#f3b96f"></i>100 to 1,000 mR<br><i style="background:#c8744f"></i>10 to 100 mR, closed<br><i style="background:#8d5048"></i>1 to 10 mR` : `<b>Outdoor radiation now</b><i style="background:#ffeeca"></i>Over 1,000 R per hour<br><i style="background:#f3b96f"></i>100 to 1,000<br><i style="background:#c8744f"></i>10 to 100, dangerous<br><i style="background:#8d5048"></i>1 to 10<br><i style="background:none;border-top:2px solid #bfe0ff;height:3px;vertical-align:3px"></i>10 R per hour at 1 hour`; }

/* ---- camera ---- */
let camGoal = null, camK = 0.06;
function aim(tx, th, ty, d, el, az) { return { t: new THREE.Vector3(tx, th, -ty), p: new THREE.Vector3(tx + Math.sin(az) * Math.cos(el) * d, th + Math.sin(el) * d, -ty + Math.cos(az) * Math.cos(el) * d) }; }
const zoneR = (k) => { const q = zones().find((z) => z.key === k); return q ? q.r : 0; };
function goal() {
  const asp = Math.min(1, view.cam.aspect * 0.9), outer = Math.max(zoneR("p1"), zoneR("burn"), zoneR("hot"), zoneR("trace")), hard = Math.max(zoneR("p5"), zoneR("blast"), zoneR("hot") * 0.3);
  if (S.cam === "look") { const h = Math.max(view.roof(S.yx, S.yy, 0.16) + 25, 45) / 1000, dx = S.gx - S.yx, dy = S.gy - S.yy, l = Math.hypot(dx, dy) || 1; return { p: new THREE.Vector3(S.yx, h, -S.yy), t: new THREE.Vector3(S.yx + dx / l * 0.5, h + 0.09, -(S.yy + dy / l * 0.5)) }; }
  if (S.cam === "region") { const far = Math.max(150, youDist() / 1000 * 1.5); return aim(S.gx + (S.yx - S.gx) * 0.5 * (far > 151), 0, S.gy + (S.yy - S.gy) * 0.5 * (far > 151), far * 1.7 / asp, 1.54, 0); }
  if ((S.mode === "fallout" || dirty && ringsOn()) && E.touchesGround(bomb)) { const L = clamp(E.reach((x) => fall.rate1(x / 1000, 0), dirty ? 0.01 : 10, dirty ? 3e4 : 2e6) / 1000, dirty ? 1.5 : 25, 900), a = S.dir * Math.PI / 180, top = S.cam === "top"; return aim(S.gx + Math.sin(a) * L * 0.42, 0, S.gy + Math.cos(a) * L * 0.42, L * 1.65 / asp, top ? 1.54 : 1.05, 0); }
  if (ringsOn() || S.cam === "top") { const R = outer / 1000; return aim(S.gx, 0, S.gy, R * 2.9 / asp, S.cam === "top" ? 1.54 : 1.1, 0); }
  if (dirty) { // close in on the explosion, then back off to show where the dust goes
    const a = S.dir * Math.PI / 180, L = clamp(zoneR("hot") / 1000, 0.8, 4), k = clamp((S.t - 12) / 240, 0, 1), g = k * k * (3 - 2 * k), m = L * 0.5 * g; return aim(S.gx + Math.sin(a) * m, 0.05 * (1 - g), S.gy + Math.cos(a) * m, (0.95 + (L * 2.1 - 0.95) * g) / asp, 0.42 + 0.45 * g, 0.55); }
  const r5 = Math.max(hard / 1000, 0.6), H = bomb.h / 1000, k = clamp((S.t - 1.5) / 38, 0, 1), base = Math.max(2.6, r5 * 1.7 + H), wide = Math.max(outer / 1000 * 1.35, view.cloudTop * 2.15 || 0, base);
  const g = k * k * (3 - 2 * k), d = (base + (wide - base) * g) / asp; return aim(S.gx, H * 0.35 + (Math.max(view.cloudTop || 0, H) * 0.42 - H * 0.35) * g, S.gy, d, 0.36 - 0.08 * g, 0.55);
}
function moveCam(snap) { if (S.cam === "free") return; const g = goal(); if (snap) { view.ctl.target.copy(g.t); view.cam.position.copy(g.p); } else { view.ctl.target.lerp(g.t, camK); view.cam.position.lerp(g.p, camK); } if (g.p.distanceTo(view.cam.position) > g.p.distanceTo(g.t) * 0.002) view.dirty = true; view.ctl.minDistance = S.cam === "look" ? 0.05 : 0.4; view.ctl.maxPolarAngle = S.cam === "look" ? 2.4 : 1.545; const fov = S.cam === "look" ? 62 : 42; if (view.cam.fov !== fov) view.cam.fov = fov; }
function shake() { if (S.cam !== "look" || calm || dirty || !S.playing) return; const a = S.t - E.arrival(bomb, youDist()); if (a < 0 || a > 2) return; const k = Math.min(1, E.psiAt(bomb, youDist()) / 6) * (1 - a / 2) ** 2 * 0.012; view.cam.position.x += (Math.random() - 0.5) * k; view.cam.position.y += (Math.random() - 0.5) * k; view.dirty = true; }
function setCam(c, snap) { S.cam = c; $("#vFollow").setAttribute("aria-pressed", c === "follow"); $("#vTop").setAttribute("aria-pressed", c === "top"); $("#vRegion").setAttribute("aria-pressed", c === "region"); $("#vYou").setAttribute("aria-pressed", c === "look"); view.dirty = true; if (snap) moveCam(true); }

/* ---- time ---- */
function setT(t) { S.t = clamp(t, 0, 172800); $("#scrub").value = Math.round(sOf(S.t) * 10000); $("#scrub").setAttribute("aria-valuetext", clock(S.t)); showT(); }
function showT() {
  const f = S.mode === "fallout" || S.mode === "survive" && dirty; if (view) view.setTime(S.t, { rings: ringsOn(), fallout: dirty ? (f || ringsOn() ? 1 : 0.75 * clamp((S.t - 15) / 30, 0, 1)) : f && E.touchesGround(bomb), noFire: f || ringsOn(), noCloud: f && S.t > 600 || ringsOn() || S.cam === "top" || S.cam === "region", calm });
  $("#clockTime").textContent = S.t <= 0 ? "Before" : clock(S.t);
  const F = view ? view.front : 0; $("#clockSub").textContent = dirty ? (S.t <= 0 ? "Press Start to set it off" : S.t < 60 ? "An ordinary explosion, with radioactive dust in it" : S.t < 1800 ? "The dust drifts downwind" : "The dust has settled. It stays for years") : S.t <= 0 ? "Press Start to set it off" : F > 0 && S.t < 240 && E.psiAt(bomb, F * 1000) > 0.1 ? `Blast wave is ${dist(F * 1000)} out: ${press(E.psiAt(bomb, F * 1000))}` : F <= 0 ? "Blast wave hasn't reached the ground yet" : S.t < 240 ? "The cloud is still climbing" : S.t < 1800 ? "The cloud levels off and drifts" : S.mode === "fallout" && E.touchesGround(bomb) ? "Fallout spreads with the wind" : "Fires burn in the wreckage";
  marks(); legend();
}
function playUi() { $("#play").textContent = S.playing ? "Pause" : S.t <= 0 || S.t >= 172800 ? "Start" : "Resume"; }
let last = 0, slowN = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); if (now - last > 45 && S.playing) { if (++slowN > 14) { view.slow(); slowN = 0; } } else if (slowN > 0) slowN -= 0.5; last = now;
  if (S.playing) { const end = S.mode === "fallout" ? 172800 : 1200; const t = S.speed === "auto" ? tOf(sOf(S.t) + dt * 0.0165) : S.t + dt * +S.speed; if (t >= end && S.t < end) { setT(end); S.playing = false; playUi(); } else if (t >= 172800) { setT(172800); S.playing = false; playUi(); } else setT(t); }
  if (dirtyPanel) renderPanel(); if (view.ctl.update()) view.dirty = true; moveCam(false); shake(); if (view.dirty) { view.render(); drawLabels(); }
}

/* ---- Survive: what helps, by how much, and what it does not do ----
   Shelter factors and timings: FEMA Planning Guidance for Response to a Nuclear Detonation (3rd edition, 2022)
   and Ready.gov. Decontamination: CDC. Medicines: FDA, CDC and WHO. Mask figures: OSHA assigned protection factors. */
const SHELTER = [["Outdoors, or in a car", 1], ["Wooden house, ground floor", 2.5], ["Brick or concrete house", 6], ["Middle of a large building", 20], ["Basement of a large building", 100]];
function survivePanel() {
  const f = youFall(), r = youDist(), ta = E.arrive ? 0 : 0, blast = E.arrival(bomb, r), local = f.local || dirty;
  const out = stayDose(f, 48), inside = stayDose(f, 48) / S.cover, wait = dirty ? 0 : Math.max(0, (f.arrive - S.go / 60) * 60);
  const late = local ? stayDose(f, 48) / S.cover - (dirty ? E.doseFlat(f.r1, S.go / 60) : E.doseBetween(f.r1, Math.max(f.arrive, 0.25), Math.max(f.arrive, 0.25) + S.go / 60)) * (1 - 1 / S.cover) : 0;
  const first = local ? (dirty ? E.doseFlat(f.r1, S.go / 60) : E.doseBetween(f.r1, Math.max(f.arrive, 0.25), Math.max(f.arrive, 0.25) + S.go / 60)) + stayDose(f, 48 - S.go / 60) / S.cover - stayDose(f, S.go / 60) / S.cover : 0;
  const card = (t, body) => `<h3>${t}</h3>${body}`;
  return `<h2>What would help, and by how much</h2>
  <p class="lede">${dirty ? "After a dirty bomb the radiation risk is low and the right move is simple: get inside, stay there, and wait to be told more." : "Nothing here is a substitute for official instructions. It shows what each measure does, and what it does not do, using this scenario at your spot."}</p>
  <div class="order"><ol><li><b>Get inside</b> the nearest solid building. Do not stop to collect things or to drive somewhere better unless it is very close.</li>
  <li><b>Go down or in</b>, to a basement or the middle of the building, away from windows and the roof.</li>
  ${dirty ? "<li><b>Stay until you're told</b> it is safe or told to leave. This dust doesn't fade within a day, so officials may move people out after checking.</li>" : "<li><b>Stay 24 hours</b> at least, unless officials tell you to move. Fallout radiation drops fast.</li>"}</ol>
  <p class="src">US federal advice, Ready.gov and FEMA.</p></div>
  ${local ? `${card("Where you shelter", `<p class="note">Walls and earth block the radiation coming off dust on the ground. These are typical reductions used by US planners.</p>
    <div class="seg" role="group" aria-label="Where you shelter">${SHELTER.map(([n, v]) => `<button type="button" data-cover="${v}" aria-pressed="${S.cover === v}">${n}<em>÷${v}</em></button>`).join("")}</div>
    <div class="big"><div><span>Two days outdoors</span><b>${rem(out)}</b></div><div><span>Two days where you chose</span><b>${rem(inside)}</b></div></div>`)}
  ${card("When you get inside", `<label class="field"><span>You take cover after <output id="goOut">${S.go < 60 ? S.go + " minutes" : hours(S.go / 60)}</output></span><input type="range" data-in="go" min="1" max="360" value="${S.go}"></label>
    <p class="note">${wait > 1 ? `At your spot the dust arrives about ${secs(wait * 60) === "0 seconds" ? "soon" : hours(f.arrive)} after the explosion, so taking cover within that time costs you almost nothing.` : "The dust is already arriving at your spot, so every minute outside counts."} Two days starting outdoors and then moving in: about ${rem(first)}.</p>
    ${dirty ? "" : `<p class="src">If better shelter is 5 minutes away, go now. If it is 15 minutes away, published work suggests leaving a poor shelter after about 30 minutes, not before.</p>`}`)}` : `<p class="note">This burst leaves little fallout at your spot, so sheltering here is mainly about blast and fire. The measures below still matter if the wind shifts.</p>`}
  ${card("Masks and covering your face", `<p class="note">Breathing dust is a small part of the danger compared with the radiation shining from dust on the ground, which no mask stops. A mask still helps keep dust out of you, and off your face.</p>
    <table class="zones"><tr><td><b>Dry cloth over nose and mouth</b><small>Better than nothing while you move inside. Do not wet it: with some materials that makes it worse.</small></td><td>Rough</td></tr>
    <tr><td><b>Dust mask or N95</b><small>Filters fine dust. Rated to cut what you breathe in by about ten times when it fits well.</small></td><td>÷10</td></tr>
    <tr><td><b>Half mask with P100 filters</b><small>Reusable rubber mask. Same rating, but a better seal and it keeps working when wet.</small></td><td>÷10</td></tr>
    <tr><td><b>Full face mask</b><small>Also protects the eyes. Needs a proper fit to reach its rating.</small></td><td>÷50</td></tr></table>
    <p class="src">Ratings are OSHA assigned protection factors, for a fitted mask. None of them reduce gamma radiation at all.</p>`)}
  ${card("Clothing", `<p class="note">A Tyvek suit, rain gear or even a long coat and hat stops dust landing on your skin and hair, which makes cleaning up far easier. None of it shields you from gamma radiation, so it does not lower the doses above.</p>
    <p class="note"><b>Taking off your outer layer of clothing removes up to 90% of the radioactive material.</b> Bag it, put it far from people, then wash with soap and plenty of water. Do not scrub or use conditioner, which holds dust in hair.</p><p class="src">CDC self-decontamination guidance.</p>`)}
  ${card("Medicines", `${dirty ? `<p class="note">Potassium iodide is unlikely to help after a dirty bomb, because radioactive iodine is unlikely to be in one.</p>` : ""}<table class="zones">
    <tr><td><b>Potassium iodide (KI)</b><small>Fills the thyroid with ordinary iodine so it cannot take up radioactive iodine. It protects the thyroid only, and nothing else in the body. One dose lasts 24 hours and works best within 24 hours before, or a few hours after, exposure. Adults 130 mg; 12 to 18 years 65 mg; 3 to 12 years 65 mg; 1 month to 3 years 32 mg; under 1 month 16 mg. Take it only when officials say to, whatever your age; over 40 the thyroid risk is lowest, so US guidance is to take it only if the exposure is large enough to threaten the thyroid. Table salt and iodine supplements are not a substitute.</small></td><td>Thyroid</td></tr>
    <tr><td><b>Prussian blue</b><small>Prescription only. Traps radioactive cesium and thallium in the gut, cutting the time cesium stays in the body from about 110 days to about 30. The artist's pigment of the same name is not a medicine.</small></td><td>By prescription</td></tr>
    <tr><td><b>DTPA</b><small>Given by a doctor. Helps the body clear plutonium, americium and curium. Works best in the first day.</small></td><td>By doctor</td></tr>
    <tr><td><b>Marrow-recovery drugs</b><small>Hospital treatment after a high dose, such as filgrastim. Not something to keep at home.</small></td><td>In hospital</td></tr></table>
    <p class="src">FDA, CDC and WHO. No medicine protects you from radiation shining at you from outside. Distance, shielding and time do that.</p>`)}
  ${card("At home", `<ul class="kit"><li><b>Water</b> in sealed bottles. Boiling does not remove radioactive material, though tap water is fine for washing, and for drinking if there is nothing else.</li>
    <li><b>Food</b> in cans, jars or boxes, and anything already in the fridge or freezer. Wipe containers with a damp cloth before opening. Do not eat from the garden until officials say it is safe.</li>
    <li><b>A battery or wind-up radio</b>, because phone networks may be down and instructions change by the hour.</li>
    <li><b>Prescription medicines</b> for at least a week, plus a first aid kit and a torch.</li>
    <li><b>Plastic sheeting and tape</b> for broken windows, and bags for contaminated clothes.</li>
    <li><b>A clean change of clothes</b> per person, kept inside.</li></ul><p class="src">Ready.gov and CDC.</p>`)}
  ${card("Afterwards", `<p class="note">${dirty ? "This dust hardly fades on its own. It has to be washed off, scraped up or fenced off, which can take months." : "Fallout fades quickly: a tenth of its strength after 7 hours, a hundredth after 2 days. That is why the first day indoors matters most and why rescuers can come in later."} ${local ? `Where you are, a whole year outdoors would give about ${rem(dirty ? E.doseFlat(f.r1, 8760) : E.doseBetween(f.r1, Math.max(f.arrive, 0.25), 8760))}.` : ""}</p>
    <p class="note">US guidance moves people out of areas where the first year would give more than 2 rem, and later years more than 0.5 rem. A dose of 10 rem raises a person's lifetime cancer risk by roughly half a percent to one percent; most of the people in that area will not get cancer from it.</p><p class="src">EPA Protective Action Guides.</p>`)}
  ${HOW()}`;
}

/* ---- choosing a place ---- */
function status(t, note) { load.text = t; if (note !== undefined) load.note = note; const e = $("#loading"); e.hidden = !(load.text || load.note); e.className = "loading" + (load.text ? " busy" : ""); e.textContent = load.text || load.note; }
async function go(c, keep) {
  city = c; grid = wide = null; towns = []; people = null; load.noPeople = false; if (!keep) { S.gx = S.gy = 0; S.yx = 2.6; S.yy = -2.4; } $("#city").value = c.name; $("#view").setAttribute("aria-label", `3D model of ${c.name}. Drag to turn it, scroll or pinch to zoom, click to place your spot.`);
  view.clear(); changed(); if (S.cam !== "look") setCam("follow", true); status(`Loading ${c.name}…`, "");
  setSpot(""); const seen = { near: "buildings", buildings: "more buildings" }; let r;
  try { r = await World.load(c, (k, v) => { if (k === "wide") { wide = v; people = null; } else if (k === "people") { grid = v; people = null; dirtyPanel = true; } else if (k === "places") towns = v; else if (k === "buildings") view.setBuildings(v); else view.setGround({ near: "uNear", far: "uFar", mid: "uMid", region: "uReg" }[k], v); view.dirty = true; if (seen[k]) status(`Loading ${c.name}: ${seen[k]}…`); }); }
  catch (e) { console.warn(e); if (city === c) { load.noPeople = !grid; dirtyPanel = true; status("", `The map of ${c.name} couldn't be loaded. Distances and effects still work.`); } return; }
  if (!r || city !== c) return; load.noPeople = !grid; dirtyPanel = true; const miss = (r.errors || []).filter((x) => x !== "people");
  status("", miss.length ? `Part of the map couldn't be loaded (${miss.join(", ")}). Distances still work.` : r.heights < 0.25 && !c.id ? "Few building heights are recorded here, so most are estimated." : ""); if (!miss.length) setTimeout(() => { if (city === c && !load.text) status("", ""); }, 9000);
}
function setSpot(name) { spot = name; $("#spot").value = name; if (view) view.dirty = true; }
function combo(inp, box, { start, find, pick, shown, fallback }) { // a text box with a list of places under it
  let list = [], at = -1, run = 0; const pre = box.id + "-";
  const close = () => { run++; box.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); at = -1; }, mark = () => { [...box.querySelectorAll("[role=option]")].forEach((o, i) => { o.setAttribute("aria-selected", i === at); if (i === at) { o.scrollIntoView({ block: "nearest" }); inp.setAttribute("aria-activedescendant", o.id); } }); };
  const choose = (c) => { close(); inp.blur(); pick(c); };
  const show = ([l, head]) => { list = l; at = -1; box.innerHTML = `<p>${head}</p>` + l.map((c, i) => `<div role="option" id="${pre}${i}" data-i="${i}" aria-selected="false"><b>${esc(c.name)}</b><small>${esc(c.sub || "")}</small></div>`).join(""); box.hidden = false; inp.setAttribute("aria-expanded", "true"); };
  const look = async () => { const q = inp.value.trim(), me = ++run; if (!q) return show(start()); try { const r = await find(q); if (me !== run) return; show(r); if (r[0].length) { at = 0; mark(); } } catch { if (me === run) show(fallback(q)); } };
  inp.onfocus = () => { inp.value = ""; look(); World.loadPlaces().catch(() => {}); }; inp.oninput = look; inp.onblur = () => { close(); inp.value = shown(); };
  inp.onkeydown = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.length) { at = (at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + list.length) % list.length; mark(); } } else if (e.key === "Enter" && list[Math.max(at, 0)] && (inp.value || at >= 0)) choose(list[Math.max(at, 0)]); else if (e.key === "Escape") inp.blur(); };
  box.onmousedown = (e) => e.preventDefault(); box.onclick = (e) => { const o = e.target.closest("[data-i]"); if (o) choose(list[+o.dataset.i]); };
}
function picker() {
  combo($("#city"), $("#cities"), { start: () => [CITIES, "Type any town or city, or pick one"], pick: go, shown: () => city.name, fallback: (q) => [CITIES.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), "The full list of places couldn't be loaded"],
    find: async (q) => { const r = await World.search(q); r.forEach((c) => { const k = CITIES.find((p) => p.name === c.name && Math.hypot(p.lat - c.lat, p.lon - c.lon) < 0.3); if (k) Object.assign(c, k, { sub: c.sub }); }); return [r, r.length ? "Places" : "No match. You can also type a latitude and longitude, like 40.71, -74.01."]; } });
  combo($("#spot"), $("#spots"), { start: () => [[], "Type your town, or click the map"], shown: () => spot, fallback: () => [[], "The list of towns couldn't be loaded. Click the map instead."],
    find: async (q) => { const r = await World.findTown(city, q); return [r.map((p) => ({ ...p, sub: dist(p.r * 1000) + " away" + (p.sub ? ", " + p.sub.split(", ")[0] : "") })), r.length ? "Nearest first" : "Not found within 950 miles. Click the map instead."]; },
    pick: (p) => { S.yx = p.x; S.yy = p.y; setSpot(p.name); dirtyPanel = true; if (S.cam !== "look") setCam(p.r > 25 ? "region" : "follow"); showT(); } });
}

/* ---- share links: the scenario sits in the page address ---- */
const home = (() => { try { if (parent !== window && parent.location.search !== undefined) return parent.location; } catch {} return location; })();
const n3 = (x) => +x.toFixed(3);
function shareUrl() { const q = new URLSearchParams(); if (city.id) q.set("city", city.id); else q.set("at", city.lat.toFixed(4) + "," + city.lon.toFixed(4)); q.set("kt", S.kt); if (dirty) q.set("spread", S.strength); q.set("burst", S.ground ? "ground" : "air"); if (S.gx || S.gy) q.set("center", n3(S.gx) + "," + n3(S.gy)); q.set("spot", n3(S.yx) + "," + n3(S.yy)); q.set("view", S.mode); if (S.mode === "fallout" || S.ground) q.set("wind", S.wind + "," + S.dir); if (S.unit !== "mi") q.set("unit", S.unit); return home.origin + (home.pathname.includes("/embeds/") ? "/simulators/nuclear-explosion" : home.pathname) + "?" + q.toString().replace(/%2C/g, ","); }
function shareUi() { if (!/^https?:$/.test(home.protocol) || /claudeusercontent|claude\.ai/.test(home.host)) { $("#share").hidden = true; return; }
  $("#share").onclick = async () => { const u = shareUrl(), b = $("#share"), f = $("#shareBox"); try { await navigator.clipboard.writeText(u); b.textContent = "Link copied"; setTimeout(() => b.textContent = "Copy link", 2500); } catch { f.hidden = false; f.querySelector("input").value = u; f.querySelector("input").select(); } }; $("#shareBox button").onclick = () => { $("#shareBox").hidden = true; }; }
async function fromLink() { // returns the place to open, after applying the rest of the link
  const q = new URLSearchParams(home.search), num = (k, lim) => { const v = (q.get(k) || "").split(",").map(Number); return q.get(k) && v.length === 2 && v.every((x, i) => Number.isFinite(x) && Math.abs(x) <= lim[i]) ? v : null; };
  const kt = +q.get("kt"); if (q.get("kt") !== null && kt >= 0 && kt <= 100000) { S.kt = kt; wpn = WEAPONS.findIndex((w) => w[0] === kt); } const sp = +q.get("spread"); if (sp >= 30 && sp <= 3000) S.strength = sp;
  if (q.get("burst")) S.ground = q.get("burst") === "ground"; if (q.get("unit") === "km") S.unit = "km";
  const c = num("center", [25, 25]), y = num("spot", [1550, 1550]), w = num("wind", [80, 359]); if (c) [S.gx, S.gy] = c; if (y) [S.yx, S.yy] = y; if (w && w[0] >= 5 && w[1] >= 0) [S.wind, S.dir] = w; if (["damage", "fallout", "survive", "you", "past"].includes(q.get("view"))) S.mode = q.get("view");
  const at = num("at", [75, 180]); if (at) return World.nameAt(at[0], at[1]).catch(() => ({ name: at.join(", "), lat: at[0], lon: at[1] })); return CITIES.find((k) => k.id === q.get("city")) || CITIES[0];
}

/* ---- wiring ---- */
function press1(sel, key, val) { $$(sel).forEach((b) => b.setAttribute("aria-pressed", b.dataset[key] === val)); }
function setMode(m) { S.mode = m; press1("[data-mode]", "mode", m); if (m === "survive" && S.t < 60) setT(3600);
  if ((m === "damage" || m === "past") && S.t < 60) setT(300); if (m === "fallout" && S.t < 7200) setT(6 * 3600); if (S.cam !== "region" && (S.cam !== "look" || m !== "you")) setCam("follow"); $("#panel").scrollTop = 0; dirtyPanel = true; legend(); showT(); playUi(); }
const ktOf = (v) => 1 * 100000 ** (v / 1000), vOf = (k) => Math.log(Math.max(k, 1)) / Math.log(100000) * 1000;
function sizeUi() {
  $("#kt").disabled = dirty; $$("[data-burst]").forEach((b) => b.disabled = dirty); $("#app").classList.toggle("isDirty", dirty); $("#kt").value = vOf(S.kt); $("#ktOut").textContent = size(S.kt); $("#weapon").value = wpn; press1("[data-burst]", "burst", S.ground ? "ground" : "air"); }
function changed() { rebuild(); sizeUi(); legend(); showT(); }
function boot() {
  $("#weapon").innerHTML = WEAPONS.map((w, i) => `<option value="${i}">${w[1]}</option>`).join("") + `<option value="-1">Your own size</option>`;
  $("#ticks").innerHTML = [[1, "1 s"], [10, "10 s", 1], [60, "1 min"], [600, "10 min", 1], [3600, "1 h", 1], [172800, "2 days"]].map(([t, n, x]) => `<span class="${x ? "extra" : ""}" style="left:${sOf(t) * 100}%">${n}</span>`).join("");
  try { view = makeView($("#view")); } catch (e) { console.error(e); $("#noGl").hidden = false; rebuild(); renderPanel(); return; }
  rebuild(); sizeUi(); press1("[data-unit]", "unit", S.unit); press1("[data-tap]", "tap", S.tap); setT(0); playUi();
  const fit = () => { const r = $("#stage").getBoundingClientRect(); view.resize(Math.max(50, r.width), Math.max(50, r.height)); }; new ResizeObserver(fit).observe($("#stage")); fit(); setCam("follow", true);
  $$("[data-mode]").forEach((b) => b.onclick = () => setMode(b.dataset.mode));
  $$("[data-unit]").forEach((b) => b.onclick = () => { S.unit = b.dataset.unit; press1("[data-unit]", "unit", S.unit); dirtyPanel = true; showT(); });
  $$("[data-tap]").forEach((b) => b.onclick = () => { S.tap = b.dataset.tap; press1("[data-tap]", "tap", S.tap); });
  $$("[data-burst]").forEach((b) => b.onclick = () => { S.ground = b.dataset.burst === "ground"; changed(); });
  picker(); shareUi();
  $("#weapon").onchange = (e) => { wpn = +e.target.value; if (wpn >= 0) { S.kt = WEAPONS[wpn][0]; if (S.kt > 0) S.ground = !!extra().ground; if (S.kt <= 0 || dirty) { S.t = 0; S.playing = false; playUi(); } } if (S.kt <= 0 && S.mode === "past") setMode("watch"); changed(); dirtyPanel = true; };
  $("#kt").oninput = (e) => { S.kt = sig(ktOf(+e.target.value), 2); wpn = -1; changed(); };
  $("#scrub").oninput = (e) => { S.playing = false; setT(tOf(e.target.value / 10000)); playUi(); };
  $("#speed").onchange = (e) => { S.speed = e.target.value; };
  $("#play").onclick = () => { S.playing = !S.playing; if (S.playing && S.t >= 172800) setT(0); if (S.playing && S.t <= 0 && S.mode !== "you") setCam("follow"); playUi(); };
  $("#vFollow").onclick = () => setCam("follow"); $("#vTop").onclick = () => { setCam("top"); showT(); }; $("#vRegion").onclick = () => { setCam("region"); showT(); }; $("#vYou").onclick = () => { setCam("look", true); showT(); };
  $("#panel").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.act === "ground") { S.ground = true; changed(); setCam("follow"); } if (b.dataset.past) { const h = PAST[b.dataset.past]; wpn = h.wpn; S.kt = h.kt; S.ground = false; go(CITIES.find((c) => c.id === b.dataset.past)); setMode("damage"); } if (b.dataset.act === "look") { setCam("look", true); setT(0); S.playing = true; playUi(); } if (b.dataset.cover) { S.cover = +b.dataset.cover; dirtyPanel = true; } if (b.dataset.rain) { S.rain = +b.dataset.rain; changed(); } else if (b.dataset.rain === "0") { S.rain = 0; changed(); } });
  $("#panel").addEventListener("input", (e) => { const k = e.target.dataset.in; if (!k) return; S[k] = +e.target.value; if (k !== "stay" && k !== "go") changed(); else dirtyPanel = true; const o = { wind: () => speed(S.wind / 3.6), dir: () => compass(S.dir), stay: () => hours(S.stay), go: () => S.go < 60 ? S.go + " minutes" : hours(S.go / 60), strength: () => strengthName() }[k]; $("#" + k + "Out").textContent = o(); const y = $("#youFall"); if (y) y.innerHTML = youFallHtml(youFall()); });
  $("#panel").addEventListener("change", (e) => { if (e.target.dataset.in) { e.target.blur(); dirtyPanel = true; } });
  let down; const cv = $("#view"); cv.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY, performance.now()]; });
  view.ctl.addEventListener("start", () => { down && (down.cam = S.cam); }); cv.addEventListener("pointermove", (e) => { if (down && e.buttons && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 && S.cam !== "look") setCam("free"); }); cv.addEventListener("wheel", () => { if (S.cam !== "look") setCam("free"); }, { passive: true });
  cv.addEventListener("pointerup", (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 600) return; if (S.cam === "look") return; const r = cv.getBoundingClientRect(), p = view.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (!p) return; if (S.tap === "you" ? Math.hypot(p.x, p.y) > 1550 : Math.max(Math.abs(p.x), Math.abs(p.y)) > 25) return; if (S.tap === "you") { S.yx = p.x; S.yy = p.y; setSpot(""); dirtyPanel = true; view.dirty = true; } else { S.gx = p.x; S.gy = p.y; changed(); } });
  const ready = fromLink().then((c) => { sizeUi(); press1("[data-unit]", "unit", S.unit); setMode(S.mode); return go(c, true); });
  window.SIM = { ready, go, shareUrl, fromLink, CITIES, get city() { return city; }, get load() { return load; }, get grid() { return grid; }, S, view, setT, setMode, setCam, changed, moveCam, countPeople, renderPanel, drawLabels }; if (!/[?&]still/.test(location.search)) requestAnimationFrame(frame); else renderPanel();
}
boot();
})();

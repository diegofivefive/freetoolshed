(function () {
"use strict";
const E = Engine, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], clamp = E.clamp;
const WEAPONS = [ // published estimates of explosive power
  [10, "Small improvised device (10 kt)", "The size US emergency planners use for a terrorist bomb."],
  [15, "Hiroshima, 1945 (15 kt)", "Exploded about 580 m above the city."],
  [21, "Nagasaki, 1945 (21 kt)", "Exploded about 500 m above the city."],
  [90, "US submarine warhead, W76-1 (90 kt)", "The most common warhead on US submarines."],
  [300, "US land missile, W87 (300 kt)", "Carried by Minuteman III missiles."],
  [455, "US submarine warhead, W88 (455 kt)", "The largest warhead on US submarines."],
  [800, "Russian land missile, SS-25 (800 kt)", "One warhead per missile. Newer types are replacing it."],
  [1200, "US gravity bomb, B83 (1.2 Mt)", "The largest US bomb in recent service."],
  [5000, "Chinese land missile, DF-5A (5 Mt)", "Upper end of published estimates."] ];
const K = Math.log(172800 / 0.25 + 1), tOf = (s) => 0.25 * (Math.exp(K * s) - 1), sOf = (t) => Math.log(t / 0.25 + 1) / K;
const CITIES = [["nyc", "New York", "United States", 40.7484, -73.9857], ["ldn", "London", "United Kingdom", 51.5074, -0.1278], ["was", "Washington", "United States", 38.8895, -77.0353], ["lax", "Los Angeles", "United States", 34.0522, -118.2437], ["chi", "Chicago", "United States", 41.8819, -87.6278], ["par", "Paris", "France", 48.8566, 2.3522], ["mow", "Moscow", "Russia", 55.752, 37.6175], ["bei", "Beijing", "China", 39.9042, 116.4074], ["tyo", "Tokyo", "Japan", 35.6812, 139.7671], ["del", "Delhi", "India", 28.6315, 77.2167], ["hir", "Hiroshima", "Japan", 34.39468, 132.45462], ["nag", "Nagasaki", "Japan", 32.77372, 129.86325]].map(([id, name, sub, lat, lon]) => ({ id, name, sub, lat, lon }));
const S = { kt: 90, ground: false, gx: 0, gy: 0, yx: 2.6, yy: -2.4, mode: "watch", unit: "mi", tap: "you", t: 0, playing: false, speed: "auto", wind: 24, dir: 65, cover: 1, stay: 24, cam: "follow" };
let view, fall, bomb, people, city = CITIES[0], grid = null, towns = [], load = { text: "", note: "", noPeople: false }, dirtyPanel = true, wpn = 3;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), airburst = () => wpn === 1 ? 580 : wpn === 2 ? 503 : E.airHeight(S.kt);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- formatting ---- */
const sig = (x, n = 2) => { if (!x) return 0; const p = 10 ** (n - 1 - Math.floor(Math.log10(Math.abs(x)))); return Math.round(x * p) / p; };
const dist = (m) => { const v = S.unit === "mi" ? m / 1609.344 : m / 1000, u = S.unit === "mi" ? " mi" : " km"; if (v < 0.19) return S.unit === "mi" ? Math.round(sig(m / 0.3048)).toLocaleString() + " ft" : Math.round(sig(m)) + " m"; return (v < 10 ? v.toFixed(1) : Math.round(v)) + u; };
const speed = (ms) => S.unit === "mi" ? Math.round(sig(ms * 2.23694)).toLocaleString() + " mph" : Math.round(sig(ms * 3.6)).toLocaleString() + " km/h";
const press = (p) => S.unit === "mi" ? (p < 10 ? p.toFixed(1).replace(".0", "") : Math.round(sig(p))) + " psi" : Math.round(sig(p * 6.895)) + " kPa";
const secs = (t) => t < 10 ? t.toFixed(1) + " seconds" : t < 90 ? Math.round(t) + " seconds" : (t / 60).toFixed(t < 600 ? 1 : 0) + " minutes";
const hours = (h) => h < 1 ? Math.round(h * 60) + " minutes" : h < 10 ? h.toFixed(1) + " hours" : Math.round(h) + " hours";
const size = (kt) => kt >= 1000 ? sig(kt / 1000, 2) + " megatons" : sig(kt, kt < 100 ? 2 : 3) + " kilotons";
const count = (n) => n < 0.5 ? "0" : n < 100 ? "under 100" : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " million" : Math.round(sig(n)).toLocaleString();
function clock(t) { if (t < 1) return t.toFixed(2) + " s"; if (t < 60) return t.toFixed(1) + " s"; if (t < 3600) return Math.floor(t / 60) + " min " + String(Math.floor(t % 60)).padStart(2, "0") + " s"; const h = t / 3600; return h < 24 ? Math.floor(h) + " h " + String(Math.floor(h * 60 % 60)).padStart(2, "0") + " min" : Math.floor(h) + " hours"; }

/* ---- model ---- */
const youDist = () => Math.hypot(S.yx - S.gx, S.yy - S.gy) * 1000;
const fission = () => S.kt <= 25 ? 1 : 0.5;
function rebuild() {
  bomb = { kt: S.kt, h: S.ground ? 0 : airburst(), vis: 20 };
  fall = E.falloutModel(S.kt, fission(), S.wind); people = null;
  if (view) { view.setBomb(bomb, S.gx, S.gy); view.setFallout(fall, S.dir * Math.PI / 180); view.setRings(zones().map((z) => ({ km: z.r / 1000, color: z.color, dash: z.dash }))); }
  dirtyPanel = true;
}
function zones() {
  const b = bomb, R = (f, l) => E.reach(f, l), p = (l) => R((x) => E.psiAt(b, x), l);
  return [
    { key: "fire", name: "Fireball", color: "#fff1d6", r: b.h > E.fireballMax(b) ? 0 : Math.sqrt(E.fireballMax(b) ** 2 - b.h ** 2), text: "Everything is vaporized or melted." },
    { key: "p20", name: "Almost total destruction", color: "#ff5a36", r: p(20), text: `${press(20)}: even heavy concrete buildings are wrecked. Nearly everyone dies.` },
    { key: "p5", name: "Most buildings collapse", color: "#ff9a4d", r: p(5), text: `${press(5)}: homes are flattened. About half the people at this distance die.` },
    { key: "p1", name: "Windows and light damage", color: "#e6cf9f", r: p(1), text: `${press(1)}: glass is blown inward. Most injuries here are cuts from windows.` },
    { key: "burn", name: "Third-degree burns", color: "#ff6fa0", dash: 1, r: R((x) => E.fluence(b, x), E.burn.third(b.kt)), text: "For bare skin facing the flash on a clear day. Shade or clothing helps." },
    { key: "rad", name: "Dangerous prompt radiation", color: "#8fc4ee", dash: 1, r: R((x) => E.promptDose(b, x), 500), text: "500 rad outdoors in the first minute. Often fatal without treatment." } ];
}
function countPeople() { // sum over 250 m squares of residents
  if (people) return people; if (!grid) return null; const g = grid, zs = zones(), inz = zs.map(() => 0), LUT = [], step = 100, far = 60000; let dead = 0, hurt = 0, lo = 0, hi = 0;
  const cases = [[0.1, 1], [0.05, 1.3], [0.25, 0.78]]; for (let r = 0; r <= far; r += step) LUT.push(cases.map(([ex, m]) => E.harm(bomb, r + 1, ex, m)));
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const n = g[j * 256 + i]; if (!n) continue; const x = (i - 127.5) * 0.25 - S.gx, y = (j - 127.5) * 0.25 - S.gy, r = Math.hypot(x, y) * 1000, h = LUT[Math.min(LUT.length - 1, Math.round(r / step))]; dead += n * h[0].dead; hurt += n * h[0].injured; lo += n * h[1].dead; hi += n * h[2].dead; zs.forEach((z, k) => { if (r <= z.r) inz[k] += n; }); }
  return people = { dead, hurt, lo, hi, inz };
}
const zonesReachEdge = () => zones().some((z) => z.key === "p1" && Math.max(Math.abs(S.gx), Math.abs(S.gy)) + z.r / 1000 > 32);
function youFall() { const a = S.dir * Math.PI / 180, dx = S.yx - S.gx, dy = S.yy - S.gy, along = dx * Math.sin(a) + dy * Math.cos(a), across = dx * Math.cos(a) - dy * Math.sin(a), local = E.touchesGround(bomb); const r1 = local ? fall.rate1(along, across) : 0; return { r1, arrive: fall.arrive(along), local }; }

/* ---- panels ---- */
const HOW = () => `<details><summary>Where the numbers come from</summary>
<ul><li><b>Blast:</b> H. L. Brode's published fit for any burst height, 1987. Arrival times: Defense Nuclear Agency standard.</li>
<li><b>Heat and burns:</b> Glasstone and Dolan, <i>The Effects of Nuclear Weapons</i>, 1977, for clear air.</li>
<li><b>Prompt radiation:</b> published scaling, matched to the Hiroshima and Nagasaki dose reconstruction.</li>
<li><b>Fallout:</b> the WSEG-10 model (1959), as documented by Hanifen, 1980. It assumes one steady wind, so real patterns are patchier.</li>
<li><b>People:</b> the European Commission's GHS-POP 2025 population map (where people live, so mostly nighttime), with casualty rates from the US Office of Technology Assessment, 1979.</li>
<li><b>City:</b> Overture Maps Foundation and OpenStreetMap contributors. Where a building's height isn't recorded, it's estimated from its size. Natural Earth for the wider map.</li></ul>
<p><b>Checks.</b> For 1 megaton on the ground at Detroit, the 1979 study estimated 220,000 deaths. This model gives 228,000. For Hiroshima, it gives ${Math.round(bandModel(PAST.hir, 0, 0.6)[0] * 100)}% killed within 0.6 miles and ${Math.round(bandModel(PAST.hir, 0.6, 1.6)[0] * 100)}% from 0.6 to 1.6 miles. The recorded figures were 86% and 27%. The 1945 tab has the full comparison.</p>
<p><b>Not included:</b> shielding by hills and buildings, fires that spread and merge, electromagnetic pulse, and deaths from fallout.</p></details>`;
function stageOf() { const t = S.t, tm = E.tMax(S.kt); if (t <= 0) return -1; if (t < tm * 6) return 0; if (view && view.front < zones()[3].r / 1000) return 1; if (t < 900) return 2; return 3; }
function watchPanel() {
  const b = bomb, z = zones(), st = stageOf(), p5 = z[2].r, p1 = z[3].r, thr = z[4].r, local = E.touchesGround(b), top = E.cloudTop(b.kt), w = WEAPONS[wpn];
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
  return `<h2>Who and what is in reach</h2>${c ? `<div class="big"><div><span>Killed</span><b>${count(c.dead)}</b><small>${count(c.lo)} to ${count(c.hi)}</small></div><div><span>Injured</span><b>${count(c.hurt)}</b><small>many with no hospital left</small></div></div>` : `<p class="lede">${load.noPeople ? "The population map couldn't be loaded, so there are no casualty estimates here. The distances below still hold." : "Loading the population map…"}</p>`}
  <p class="note">Estimates for the first day, from blast, burns and prompt radiation, using where people live. ${zonesReachEdge() ? "The outer ring runs past the edge of the population map, so some injuries are missing. " : ""}Fires and fallout would add more.</p>
  <table class="zones">${z.map((q, i) => q.r > 30 ? `<tr><td><i class="${q.dash ? "dash" : ""}" style="border-color:${q.color}"></i><b>${q.name}</b><small>${q.text}</small></td><td>${dist(q.r)}${c ? `<small>${count(c.inz[i])} people</small>` : ""}</td></tr>` : q.key === "fire" ? `<tr><td><b>Fireball</b><small>It doesn't reach the ground at this height.</small></td><td></td></tr>` : "").join("")}</table>
  <p class="note">Distances are measured along the ground from the point below the explosion. Blast distances are good to about 20%, and radiation to about 200 m.</p>${HOW()}`;
}
const COVER = [["Outside", 1], ["In a house", 3], ["Basement", 20], ["Deep inside a large building", 100]];
const compass = (d) => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(d / 45) % 8];
function falloutPanel() {
  const f = youFall(), local = f.local;
  const down = local ? E.reach((x) => fall.rate1(x / 1000, 0), 10, 9e5) : 0;
  return `<h2>Radioactive dust</h2><p class="lede">${local ? `The cloud drops dust that gives off radiation. In the first hours and days, a strip reaching about ${dist(down)} downwind gets more than 10 roentgens an hour. Emergency planners treat that as dangerous.` : "A burst this high leaves little fallout nearby, because the fireball never touches soil. Hiroshima was like this. Switch to a ground burst to see the difference."}</p>
  ${local ? "" : `<button type="button" class="btn" data-act="ground">Explode it on the ground</button>`}
  <label class="field"><span>Wind speed <output id="windOut">${speed(S.wind / 3.6)}</output></span><input type="range" data-in="wind" min="5" max="80" value="${S.wind}"></label>
  <label class="field"><span>Wind blowing toward <output id="dirOut">${compass(S.dir)}</output></span><input type="range" data-in="dir" min="0" max="359" value="${S.dir}"></label>
  ${local ? `<h3>At your spot</h3><div id="youFall">${youFallHtml(f)}</div>
  <div class="seg two" role="group" aria-label="Where you shelter">${COVER.map((c) => `<button type="button" data-cover="${c[1]}" aria-pressed="${S.cover === c[1]}">${c[0]}</button>`).join("")}</div>
  <label class="field"><span>Time spent there <output id="stayOut">${hours(S.stay)}</output></span><input type="range" data-in="stay" min="1" max="72" value="${S.stay}"></label>
  <p class="note">Radiation from fallout fades fast. After 7 hours it's a tenth as strong as it was at one hour, and after 2 days a hundredth. That is why the first day indoors matters most.</p>` : ""}
  <p class="note">Assumes one steady wind and ${fission() === 1 ? "all" : "half"} the energy from fission. Real fallout is patchier, and rain can create hot spots.</p>${HOW()}`;
}
function youFallHtml(f) {
  if (f.r1 < 0.05) return `<p class="lede">Your spot is outside the main fallout. Click the map downwind to move it.</p>`;
  const d = E.doseBetween(f.r1, Math.max(f.arrive, 0.25), Math.max(f.arrive, 0.25) + S.stay) / S.cover;
  const say = d < 50 ? "Below the level that makes people ill soon after." : d < 200 ? "Some people feel sick within days. Long-term cancer risk goes up." : d < 600 ? "Severe radiation sickness. Many die without treatment." : "Usually fatal.";
  return `<div class="big"><div><span>Dust arrives after about</span><b>${hours(f.arrive)}</b></div><div><span>Dose while there</span><b>${d < 1 ? "under 1" : Math.round(sig(d)).toLocaleString()} rem</b></div></div><p class="note" style="color:var(--text)">${say}</p>`;
}
function youPanel() {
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
function renderPanel() { const p = $("#panel"), open = p.querySelector("details")?.open, y = p.scrollTop, act = document.activeElement?.dataset?.in; if (act && p.contains(document.activeElement)) return; p.innerHTML = { watch: watchPanel, damage: damagePanel, fallout: falloutPanel, you: youPanel, past: pastPanel }[S.mode](); if (open) p.querySelector("details").open = true; p.scrollTop = y; dirtyPanel = false; }
let lastStage;
const ringsOn = () => S.mode === "damage" || S.mode === "past";

/* ---- 1945: the model against what was recorded (Glasstone and Dolan, 1977, table 12.09) ---- */
const PAST = { // band edges in miles, then people there, killed, injured
  hir: { name: "Hiroshima", date: "August 6, 1945", kt: 15, h: 580, wpn: 1, bands: [[0, 0.6, 31200, 26700, 3000], [0.6, 1.6, 144800, 39600, 53000], [1.6, 3.1, 80300, 1700, 20000]] },
  nag: { name: "Nagasaki", date: "August 9, 1945", kt: 21, h: 503, wpn: 2, bands: [[0, 0.6, 30900, 27300, 1900], [0.6, 1.6, 27700, 9500, 8100], [1.6, 3.1, 115200, 1300, 11000]] } };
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
function marks() { const k = S.mode === "watch" ? stageOf() : S.mode === "you" ? [E.tMax(S.kt) * 6, 60, E.arrival(bomb, youDist()), E.arrival(bomb, youDist()) + 20].filter((x) => S.t >= x).length + (S.t > 0 ? 10 : 0) : 0; if (k !== lastStage) { lastStage = k; dirtyPanel = true; } }

/* ---- labels over the model ---- */
const lab = new Map();
function label(id, cls, html, x, y, h, color) {
  let el = lab.get(id); if (!el) { el = document.createElement("div"); $("#labels").append(el); lab.set(id, el); } el.seen = true; el.className = cls; if (el.h !== html) { el.innerHTML = html; el.h = html; } el.style.color = color || "";
  const p = view.project(x, y, h); el.hidden = !p.ok; if (p.ok) { el.style.left = p.x * 100 + "%"; el.style.top = p.y * 100 + "%"; } return p;
}
function drawLabels() {
  lab.forEach((e) => e.seen = false); const D = view.cam.position.distanceTo(view.ctl.target), used = [];
  if (S.cam !== "look") label("you", "pin", "You", S.yx, S.yy, 0, "#9fd0f5"); 
  if (S.t <= 0) label("gz", "pin", S.ground ? "Explosion" : "Below the explosion", S.gx, S.gy, 0, "#ff9a6b");
  if (ringsOn()) { const a = Math.atan2(view.cam.position.x - view.ctl.target.x, -(view.cam.position.z - view.ctl.target.z)); zones().forEach((z, i) => { if (z.r < 30) return; for (let k = 0; k < 10; k++) { const an = -Math.PI * 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.42 + i * 0.12, x = S.gx + Math.cos(an) * z.r / 1000, y = S.gy + Math.sin(an) * z.r / 1000, p = view.project(x, y); if (!p.ok || p.x < (innerWidth < 860 ? .23 : .1) || p.x > (innerWidth < 860 ? .77 : .9) || p.y < .1 || p.y > (innerWidth < 860 ? .76 : .93) || p.y < .2 && p.x < .4 || used.some((u) => Math.abs(u.x - p.x) < 0.25 && Math.abs(u.y - p.y) < 0.045)) continue; used.push(p); label("z" + i, "ring", z.name, x, y, 0, z.color); break; } }); }
  if (D > 55 || S.mode === "fallout" && D > 40) { for (const [n, x, y] of [[city.name, 0, 0], ...towns]) { if (Math.hypot(x, y) > D * 1.3 || (Math.hypot(x, y) < 18 && x)) continue; const p = view.project(x, y); if (!p.ok || p.y < .16 || used.some((u) => Math.abs(u.x - p.x) < 0.13 && Math.abs(u.y - p.y) < 0.05)) continue; used.push(p); label("t" + n, "town", esc(n), x, y, 0); } }
  lab.forEach((e, k) => { if (!e.seen) { e.remove(); lab.delete(k); } });
}
function legend() { const l = $("#legend"), on = S.mode === "fallout" && E.touchesGround(bomb); l.hidden = !on; if (on) l.innerHTML = `<b>Outdoor radiation now</b><i style="background:#ffeeca"></i>Over 1,000 R per hour<br><i style="background:#f3b96f"></i>100 to 1,000<br><i style="background:#c8744f"></i>10 to 100, dangerous<br><i style="background:#8d5048"></i>1 to 10<br><i style="background:none;border-top:2px solid #bfe0ff;height:3px;vertical-align:3px"></i>10 R per hour at 1 hour`; }

/* ---- camera ---- */
let camGoal = null, camK = 0.06;
function aim(tx, th, ty, d, el, az) { return { t: new THREE.Vector3(tx, th, -ty), p: new THREE.Vector3(tx + Math.sin(az) * Math.cos(el) * d, th + Math.sin(el) * d, -ty + Math.cos(az) * Math.cos(el) * d) }; }
function goal() {
  const asp = Math.min(1, view.cam.aspect * 0.9), z = zones();
  if (S.cam === "look") { const h = Math.max(view.roof(S.yx, S.yy, 0.16) + 25, 45) / 1000, dx = S.gx - S.yx, dy = S.gy - S.yy, l = Math.hypot(dx, dy) || 1; return { p: new THREE.Vector3(S.yx, h, -S.yy), t: new THREE.Vector3(S.yx + dx / l * 0.5, h + 0.09, -(S.yy + dy / l * 0.5)) }; }
  if (S.mode === "fallout" && E.touchesGround(bomb)) { const L = clamp(E.reach((x) => fall.rate1(x / 1000, 0), 10, 9e5) / 1000, 25, 520), a = S.dir * Math.PI / 180, top = S.cam === "top"; return aim(S.gx + Math.sin(a) * L * 0.42, 0, S.gy + Math.cos(a) * L * 0.42, L * 1.65 / asp, top ? 1.54 : 1.05, 0); }
  if (ringsOn() || S.cam === "top") { const R = Math.max(z[3].r, z[4].r) / 1000; return aim(S.gx, 0, S.gy, R * 2.9 / asp, S.cam === "top" ? 1.54 : 1.1, 0); }
  const r5 = Math.max(z[2].r / 1000, 0.6), H = bomb.h / 1000, k = clamp((S.t - 1.5) / 38, 0, 1), base = Math.max(2.6, r5 * 1.7 + H), wide = Math.max(z[3].r / 1000 * 1.35, view.cloudTop * 2.15 || 0, base);
  const g = k * k * (3 - 2 * k), d = (base + (wide - base) * g) / asp; return aim(S.gx, H * 0.35 + (Math.max(view.cloudTop || 0, H) * 0.42 - H * 0.35) * g, S.gy, d, 0.36 - 0.08 * g, 0.55);
}
function moveCam(snap) { if (S.cam === "free") return; const g = goal(); if (snap) { view.ctl.target.copy(g.t); view.cam.position.copy(g.p); } else { view.ctl.target.lerp(g.t, camK); view.cam.position.lerp(g.p, camK); } if (g.p.distanceTo(view.cam.position) > g.p.distanceTo(g.t) * 0.002) view.dirty = true; view.ctl.minDistance = S.cam === "look" ? 0.05 : 0.4; view.ctl.maxPolarAngle = S.cam === "look" ? 2.4 : 1.545; const fov = S.cam === "look" ? 62 : 42; if (view.cam.fov !== fov) view.cam.fov = fov; }
function shake() { if (S.cam !== "look" || calm || !S.playing) return; const a = S.t - E.arrival(bomb, youDist()); if (a < 0 || a > 2) return; const k = Math.min(1, E.psiAt(bomb, youDist()) / 6) * (1 - a / 2) ** 2 * 0.012; view.cam.position.x += (Math.random() - 0.5) * k; view.cam.position.y += (Math.random() - 0.5) * k; view.dirty = true; }
function setCam(c, snap) { S.cam = c; $("#vFollow").setAttribute("aria-pressed", c === "follow"); $("#vTop").setAttribute("aria-pressed", c === "top"); $("#vYou").setAttribute("aria-pressed", c === "look"); view.dirty = true; if (snap) moveCam(true); }

/* ---- time ---- */
function setT(t) { S.t = clamp(t, 0, 172800); $("#scrub").value = Math.round(sOf(S.t) * 10000); $("#scrub").setAttribute("aria-valuetext", clock(S.t)); showT(); }
function showT() {
  const f = S.mode === "fallout"; if (view) view.setTime(S.t, { rings: ringsOn(), fallout: f && E.touchesGround(bomb), noFire: f || ringsOn(), noCloud: f && S.t > 600 || ringsOn() || S.cam === "top", calm });
  $("#clockTime").textContent = S.t <= 0 ? "Before" : clock(S.t);
  const F = view ? view.front : 0; $("#clockSub").textContent = S.t <= 0 ? "Press Start to set it off" : F > 0 && S.t < 240 && E.psiAt(bomb, F * 1000) > 0.1 ? `Blast wave is ${dist(F * 1000)} out: ${press(E.psiAt(bomb, F * 1000))}` : F <= 0 ? "Blast wave hasn't reached the ground yet" : S.t < 240 ? "The cloud is still climbing" : S.t < 1800 ? "The cloud levels off and drifts" : S.mode === "fallout" && E.touchesGround(bomb) ? "Fallout spreads with the wind" : "Fires burn in the wreckage";
  marks();
}
function playUi() { $("#play").textContent = S.playing ? "Pause" : S.t <= 0 || S.t >= 172800 ? "Start" : "Resume"; }
let last = 0, slowN = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); if (now - last > 45 && S.playing) { if (++slowN > 14) { view.slow(); slowN = 0; } } else if (slowN > 0) slowN -= 0.5; last = now;
  if (S.playing) { const end = S.mode === "fallout" ? 172800 : 1200; const t = S.speed === "auto" ? tOf(sOf(S.t) + dt * 0.0165) : S.t + dt * +S.speed; if (t >= end && S.t < end) { setT(end); S.playing = false; playUi(); } else if (t >= 172800) { setT(172800); S.playing = false; playUi(); } else setT(t); }
  if (dirtyPanel) renderPanel(); if (view.ctl.update()) view.dirty = true; moveCam(false); shake(); if (view.dirty) { view.render(); drawLabels(); }
}

/* ---- choosing a place ---- */
function status(t, note) { load.text = t; if (note !== undefined) load.note = note; const e = $("#loading"); e.hidden = !(load.text || load.note); e.className = "loading" + (load.text ? " busy" : ""); e.textContent = load.text || load.note; }
async function go(c, keep) {
  city = c; grid = null; towns = []; people = null; load.noPeople = false; if (!keep) { S.gx = S.gy = 0; S.yx = 2.6; S.yy = -2.4; } $("#city").value = c.name; $("#view").setAttribute("aria-label", `3D model of ${c.name}. Drag to turn it, scroll or pinch to zoom, click to place your spot.`);
  view.clear(); changed(); if (S.cam !== "look") setCam("follow", true); status(`Loading ${c.name}…`, "");
  const seen = { near: "buildings", buildings: "more buildings" }; let r;
  try { r = await World.load(c, (k, v) => { if (k === "people") { grid = v; people = null; dirtyPanel = true; } else if (k === "places") towns = v; else if (k === "buildings") view.setBuildings(v); else view.setGround({ near: "uNear", far: "uFar", region: "uReg" }[k], v); view.dirty = true; if (seen[k]) status(`Loading ${c.name}: ${seen[k]}…`); }); }
  catch (e) { console.warn(e); if (city === c) { load.noPeople = !grid; dirtyPanel = true; status("", `The map of ${c.name} couldn't be loaded. Distances and effects still work.`); } return; }
  if (!r || city !== c) return; load.noPeople = !grid; dirtyPanel = true; const miss = (r.errors || []).filter((x) => x !== "people");
  status("", miss.length ? `Part of the map couldn't be loaded (${miss.join(", ")}). Distances still work.` : r.heights < 0.25 && !c.id ? "Few building heights are recorded here, so most are estimated." : ""); if (!miss.length) setTimeout(() => { if (city === c && !load.text) status("", ""); }, 9000);
}
function picker() {
  const inp = $("#city"), box = $("#cities"); let list = [], at = -1, run = 0;
  const close = () => { run++; box.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); at = -1; }, mark = () => { [...box.querySelectorAll("[role=option]")].forEach((o, i) => { o.setAttribute("aria-selected", i === at); if (i === at) { o.scrollIntoView({ block: "nearest" }); inp.setAttribute("aria-activedescendant", o.id); } }); };
  const choose = (c) => { close(); inp.blur(); go(c); };
  const show = (l, head) => { list = l; at = -1; box.innerHTML = `<p>${head}</p>` + l.map((c, i) => `<div role="option" id="opt${i}" data-i="${i}" aria-selected="false"><b>${esc(c.name)}</b><small>${esc(c.sub || "")}</small></div>`).join(""); box.hidden = false; inp.setAttribute("aria-expanded", "true"); };
  const look = async () => { const q = inp.value.trim(), me = ++run; if (!q) return show(CITIES, "Type any town or city, or pick one"); try { const r = await World.search(q); if (me !== run) return; r.forEach((c) => { const k = CITIES.find((p) => p.name === c.name && Math.hypot(p.lat - c.lat, p.lon - c.lon) < 0.3); if (k) Object.assign(c, k, { sub: c.sub }); }); show(r, r.length ? "Places" : "No match. You can also type a latitude and longitude, like 40.71, -74.01."); if (r.length) { at = 0; mark(); } } catch { if (me === run) show(CITIES.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), "The full list of places couldn't be loaded"); } };
  inp.onfocus = () => { inp.value = ""; look(); World.loadPlaces().catch(() => {}); }; inp.oninput = look; inp.onblur = () => { close(); inp.value = city.name; };
  inp.onkeydown = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (list.length) { at = (at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + list.length) % list.length; mark(); } } else if (e.key === "Enter" && list[Math.max(at, 0)] && inp.value) choose(list[Math.max(at, 0)]); else if (e.key === "Enter" && at >= 0) choose(list[at]); else if (e.key === "Escape") inp.blur(); };
  box.onpointerdown = (e) => { if (e.pointerType === "mouse") e.preventDefault(); }; box.onmousedown = (e) => e.preventDefault(); box.onclick = (e) => { const o = e.target.closest("[data-i]"); if (o) choose(list[+o.dataset.i]); };
}

/* ---- share links: the scenario sits in the page address ---- */
const home = (() => { try { if (parent !== window && parent.location.search !== undefined) return parent.location; } catch {} return location; })();
const n3 = (x) => +x.toFixed(3);
function shareUrl() { const q = new URLSearchParams(); if (city.id) q.set("city", city.id); else q.set("at", city.lat.toFixed(4) + "," + city.lon.toFixed(4)); q.set("kt", S.kt); q.set("burst", S.ground ? "ground" : "air"); if (S.gx || S.gy) q.set("center", n3(S.gx) + "," + n3(S.gy)); q.set("spot", n3(S.yx) + "," + n3(S.yy)); q.set("view", S.mode); if (S.mode === "fallout" || S.ground) q.set("wind", S.wind + "," + S.dir); if (S.unit !== "mi") q.set("unit", S.unit); return home.origin + (home.pathname.includes("/embeds/") ? "/simulators/nuclear-explosion" : home.pathname) + "?" + q.toString().replace(/%2C/g, ","); }
function shareUi() { if (!/^https?:$/.test(home.protocol) || /claudeusercontent|claude\.ai/.test(home.host)) { $("#share").hidden = true; return; }
  $("#share").onclick = async () => { const u = shareUrl(), b = $("#share"), f = $("#shareBox"); try { await navigator.clipboard.writeText(u); b.textContent = "Link copied"; setTimeout(() => b.textContent = "Copy link", 2500); } catch { f.hidden = false; f.querySelector("input").value = u; f.querySelector("input").select(); } }; $("#shareBox button").onclick = () => { $("#shareBox").hidden = true; }; }
async function fromLink() { // returns the place to open, after applying the rest of the link
  const q = new URLSearchParams(home.search), num = (k, lim) => { const v = (q.get(k) || "").split(",").map(Number); return q.get(k) && v.length === 2 && v.every((x, i) => Number.isFinite(x) && Math.abs(x) <= lim[i]) ? v : null; };
  const kt = +q.get("kt"); if (kt >= 1 && kt <= 5000) { S.kt = kt; wpn = WEAPONS.findIndex((w) => w[0] === kt); } if (q.get("burst")) S.ground = q.get("burst") === "ground"; if (q.get("unit") === "km") S.unit = "km";
  const c = num("center", [25, 25]), y = num("spot", [550, 550]), w = num("wind", [80, 359]); if (c) [S.gx, S.gy] = c; if (y) [S.yx, S.yy] = y; if (w && w[0] >= 5 && w[1] >= 0) [S.wind, S.dir] = w; if (["damage", "fallout", "you", "past"].includes(q.get("view"))) S.mode = q.get("view");
  const at = num("at", [75, 180]); if (at) return World.nameAt(at[0], at[1]).catch(() => ({ name: at.join(", "), lat: at[0], lon: at[1] })); return CITIES.find((k) => k.id === q.get("city")) || CITIES[0];
}

/* ---- wiring ---- */
function press1(sel, key, val) { $$(sel).forEach((b) => b.setAttribute("aria-pressed", b.dataset[key] === val)); }
function setMode(m) { S.mode = m; press1("[data-mode]", "mode", m); if ((m === "damage" || m === "past") && S.t < 60) setT(300); if (m === "fallout" && S.t < 7200) setT(6 * 3600); if (S.cam !== "look" || m !== "you") setCam("follow"); $("#panel").scrollTop = 0; dirtyPanel = true; legend(); showT(); playUi(); }
const ktOf = (v) => 1 * 5000 ** (v / 1000), vOf = (k) => Math.log(k) / Math.log(5000) * 1000;
function sizeUi() { $("#kt").value = vOf(S.kt); $("#ktOut").textContent = size(S.kt); $("#weapon").value = wpn; press1("[data-burst]", "burst", S.ground ? "ground" : "air"); }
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
  $("#weapon").onchange = (e) => { wpn = +e.target.value; if (wpn >= 0) S.kt = WEAPONS[wpn][0]; changed(); };
  $("#kt").oninput = (e) => { S.kt = sig(ktOf(+e.target.value), 2); wpn = -1; changed(); };
  $("#scrub").oninput = (e) => { S.playing = false; setT(tOf(e.target.value / 10000)); playUi(); };
  $("#speed").onchange = (e) => { S.speed = e.target.value; };
  $("#play").onclick = () => { S.playing = !S.playing; if (S.playing && S.t >= 172800) setT(0); if (S.playing && S.t <= 0 && S.mode !== "you") setCam("follow"); playUi(); };
  $("#vFollow").onclick = () => setCam("follow"); $("#vTop").onclick = () => { setCam("top"); showT(); }; $("#vYou").onclick = () => { setCam("look", true); showT(); };
  $("#panel").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.act === "ground") { S.ground = true; changed(); setCam("follow"); } if (b.dataset.past) { const h = PAST[b.dataset.past]; wpn = h.wpn; S.kt = h.kt; S.ground = false; go(CITIES.find((c) => c.id === b.dataset.past)); setMode("damage"); } if (b.dataset.act === "look") { setCam("look", true); setT(0); S.playing = true; playUi(); } if (b.dataset.cover) { S.cover = +b.dataset.cover; dirtyPanel = true; } });
  $("#panel").addEventListener("input", (e) => { const k = e.target.dataset.in; if (!k) return; S[k] = +e.target.value; if (k !== "stay") changed(); const o = { wind: () => speed(S.wind / 3.6), dir: () => compass(S.dir), stay: () => hours(S.stay) }[k]; $("#" + k + "Out").textContent = o(); const y = $("#youFall"); if (y) y.innerHTML = youFallHtml(youFall()); });
  $("#panel").addEventListener("change", (e) => { if (e.target.dataset.in) { e.target.blur(); dirtyPanel = true; } });
  let down; const cv = $("#view"); cv.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY, performance.now()]; });
  view.ctl.addEventListener("start", () => { down && (down.cam = S.cam); }); cv.addEventListener("pointermove", (e) => { if (down && e.buttons && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 && S.cam !== "look") setCam("free"); }); cv.addEventListener("wheel", () => { if (S.cam !== "look") setCam("free"); }, { passive: true });
  cv.addEventListener("pointerup", (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 600) return; if (S.cam === "look") return; const r = cv.getBoundingClientRect(), p = view.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (!p) return; if (S.tap === "you" ? Math.hypot(p.x, p.y) > 550 : Math.max(Math.abs(p.x), Math.abs(p.y)) > 25) return; if (S.tap === "you") { S.yx = p.x; S.yy = p.y; dirtyPanel = true; view.dirty = true; } else { S.gx = p.x; S.gy = p.y; changed(); } });
  const ready = fromLink().then((c) => { sizeUi(); press1("[data-unit]", "unit", S.unit); setMode(S.mode); return go(c, true); });
  window.SIM = { ready, go, shareUrl, fromLink, CITIES, get city() { return city; }, get load() { return load; }, get grid() { return grid; }, S, view, setT, setMode, setCam, changed, moveCam, countPeople, renderPanel, drawLabels }; if (!/[?&]still/.test(location.search)) requestAnimationFrame(frame); else renderPanel();
}
boot();
})();

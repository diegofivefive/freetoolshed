// Packs the raw downloads in ../raw-data into the compact data files the
// simulator loads (../src/data-*.js), and the UN scenario totals the tests use
// (../validation/un-variants.json).
//
// Raw files (see ../README.md for where each comes from):
//   raw-data/wpp2024/WPP2024_Demographic_Indicators_Medium.csv.gz
//   raw-data/wpp2024/WPP2024_Demographic_Indicators_OtherVariants.csv.gz
//   raw-data/wpp2024/WPP2024_PopulationBySingleAgeSex_Medium_1950-2023.csv.gz
//   raw-data/wpp2024/WPP2024_PopulationByAge5GroupSex_Medium.csv.gz
//   raw-data/wpp2024/WPP2024_Fertility_by_Age5.csv.gz
//   raw-data/wpp2024/WPP2024_Life_Table_Abridged_Medium_1950-2023.csv.gz
//   raw-data/naturalearth/ne_110m_admin_0_countries.geojson
// and corrections the UN has published since, kept in ./data-updates/*.json.
//
// Usage: node src/app/simulators/world-population/_sim/scripts/prep-data.mjs

import { createReadStream, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const SIM = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RAW = join(SIM, "raw-data");
const WPP = join(RAW, "wpp2024");
const OUT = join(SIM, "src");

// The engine is a browser script; load it into a VM context to reuse its math.
const ctx = vm.createContext({});
vm.runInContext(readFileSync(join(OUT, "engine.js"), "utf8"), ctx);
const E = vm.runInContext("POPENGINE", ctx);

const FIRST = 1950, LAST = 2100, BASE = 2023;
const NYEARS = LAST - FIRST + 1;
const KEEP_TYPES = new Set(["Country/Area", "World", "Geographic region", "Subregion"]);

// ---- CSV helpers -----------------------------------------------------------

function parseLine(line) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Streams a gzipped CSV; `keep(line)` is a cheap pre-filter on the raw text. */
async function readCsv(file, onRow, keep = () => true) {
  const rl = createInterface({ input: createReadStream(join(WPP, file)).pipe(createGunzip()), crlfDelay: Infinity });
  let header = null;
  for await (let line of rl) {
    if (!header) { header = parseLine(line.replace(/^﻿/, "")); continue; }
    if (!keep(line)) continue;
    const f = parseLine(line);
    const row = {};
    for (let i = 0; i < header.length; i++) row[header[i]] = f[i];
    onRow(row);
  }
}

const num = (v) => (v === "" || v == null ? null : Number(v));
const round = (v, d) => (v == null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
const series = () => new Array(NYEARS).fill(null);

// ---- 1. Indicators, 1950–2100 (medium variant) -----------------------------

const locs = new Map(); // LocID -> location
const IND = {
  pop: ["TPopulation1July", 1],
  growth: ["PopGrowthRate", 2],
  tfr: ["TFR", 2],
  nrr: ["NRR", 3],
  mac: ["MAC", 1],
  srb: ["SRB", 1],
  e0: ["LEx", 1],
  e0m: ["LExMale", 1],
  e0f: ["LExFemale", 1],
  mig: ["NetMigrations", 1],
  migRate: ["CNMR", 1],
  median: ["MedianAgePop", 1],
  births: ["Births", 1],
};

console.log("indicators…");
await readCsv("WPP2024_Demographic_Indicators_Medium.csv.gz", (r) => {
  if (!KEEP_TYPES.has(r.LocTypeName)) return;
  const id = Number(r.LocID);
  let L = locs.get(id);
  if (!L) {
    L = { id, name: r.Location, iso: r.ISO3_code || null, type: r.LocTypeName, parent: num(r.ParentID) };
    for (const k of Object.keys(IND)) L[k] = series();
    locs.set(id, L);
  }
  const i = Number(r.Time) - FIRST;
  if (i < 0 || i >= NYEARS) return;
  for (const [k, [col, d]] of Object.entries(IND)) L[k][i] = round(num(r[col]), d);
});
console.log(`  ${locs.size} locations`);

// ---- 2. Other variants: 95% range for the band; scenarios for the tests ------

const BAND = { "Lower 95 PI": "lo95", "Upper 95 PI": "hi95" };
const CHECK = ["Zero migration", "Constant fertility", "Constant mortality", "Instant replacement", "Momentum", "Low", "High"];
const variants = {}; // iso -> variant -> {2050, 2100}
console.log("variants…");
await readCsv(
  "WPP2024_Demographic_Indicators_OtherVariants.csv.gz",
  (r) => {
    const L = locs.get(Number(r.LocID));
    if (!L) return;
    const t = Number(r.Time);
    const key = BAND[r.Variant];
    if (key) {
      if (!L[key]) L[key] = new Array(LAST - BASE).fill(null);
      if (t > BASE) L[key][t - BASE - 1] = round(num(r.TPopulation1July), 1);
    }
    if (CHECK.includes(r.Variant) && (t === 2050 || t === 2100) && (L.iso || L.type === "World")) {
      const k = L.iso || "WLD";
      variants[k] ??= {};
      variants[k][r.Variant] ??= {};
      variants[k][r.Variant][t] = num(r.TPopulation1July);
    }
  },
  (line) => /,(Lower 95 PI|Upper 95 PI|Zero migration|Constant fertility|Constant mortality|Instant replacement|Momentum|Low|High),/.test(line),
);

// ---- 3. Mid-2023 population by single year of age (countries) --------------

console.log("2023 pyramids…");
const base = new Map(); // LocID -> {m, f}
await readCsv(
  "WPP2024_PopulationBySingleAgeSex_Medium_1950-2023.csv.gz",
  (r) => {
    const id = Number(r.LocID);
    const L = locs.get(id);
    if (!L || L.type !== "Country/Area") return;
    let b = base.get(id);
    if (!b) { b = { m: new Array(101).fill(0), f: new Array(101).fill(0) }; base.set(id, b); }
    const a = Math.min(100, Number(r.AgeGrpStart));
    b.m[a] += num(r.PopMale);
    b.f[a] += num(r.PopFemale);
  },
  (line) => line.includes(",2023,2023,"),
);

// ---- 4. Population by 5-year age group: every 5 years 1950–2020 (history) and
// every 10 years 2030–2100 (the UN's projection, which the engine is fitted to) --

console.log("history pyramids…");
const HIST_YEARS = [];
for (let y = 1950; y <= 2020; y += 5) HIST_YEARS.push(y);
const FUT_YEARS = [];
for (let y = 2030; y <= LAST; y += 10) FUT_YEARS.push(y);
const fut = new Map(); // LocID -> {m: [[21]...], f}: the UN's projected pyramids
const hist = new Map(); // LocID -> {m: [[21]...], f}
await readCsv(
  "WPP2024_PopulationByAge5GroupSex_Medium.csv.gz",
  (r) => {
    const id = Number(r.LocID);
    const L = locs.get(id);
    if (!L) return;
    const fi = FUT_YEARS.indexOf(Number(r.Time));
    if (fi >= 0) {
      if (L.type !== "Country/Area") return;
      let u = fut.get(id);
      if (!u) {
        u = { m: FUT_YEARS.map(() => new Array(21).fill(0)), f: FUT_YEARS.map(() => new Array(21).fill(0)) };
        fut.set(id, u);
      }
      const g = Math.min(20, Number(r.AgeGrpStart) / 5);
      u.m[fi][g] += num(r.PopMale);
      u.f[fi][g] += num(r.PopFemale);
      return;
    }
    const yi = HIST_YEARS.indexOf(Number(r.Time));
    if (yi < 0) return;
    let h = hist.get(id);
    if (!h) {
      h = { m: HIST_YEARS.map(() => new Array(21).fill(0)), f: HIST_YEARS.map(() => new Array(21).fill(0)) };
      hist.set(id, h);
    }
    const g = Math.min(20, Number(r.AgeGrpStart) / 5);
    h.m[yi][g] += num(r.PopMale);
    h.f[yi][g] += num(r.PopFemale);
  },
  (line) => /,(19[5-9][05]|20[0-2][05]|20[3-9]0|2100),/.test(line),
);

// ---- 5. 2023 death rates by age (abridged life table) -----------------------

console.log("life tables…");
const mx = new Map(); // LocID -> {m: [22], f: [22]}
await readCsv(
  "WPP2024_Life_Table_Abridged_Medium_1950-2023.csv.gz",
  (r) => {
    const id = Number(r.LocID);
    if (!locs.has(id)) return;
    const sex = r.SexID === "1" ? "m" : r.SexID === "2" ? "f" : null;
    if (!sex) return;
    let t = mx.get(id);
    if (!t) { t = { m: [], f: [] }; mx.set(id, t); }
    const gi = E.GROUP_START.indexOf(Number(r.AgeGrpStart));
    if (gi >= 0) t[sex][gi] = num(r.mx);
  },
  (line) => line.includes(",2023,2023.5,"),
);

// ---- 6. 2023 births by mother's age (share of children per woman) -----------

console.log("fertility by age…");
const pasfr = new Map(); // LocID -> [9] (%)
await readCsv(
  "WPP2024_Fertility_by_Age5.csv.gz",
  (r) => {
    const id = Number(r.LocID);
    if (!locs.has(id)) return;
    let p = pasfr.get(id);
    if (!p) { p = new Array(9).fill(0); pasfr.set(id, p); }
    const gi = (Number(r.AgeGrpStart) - 10) / 5;
    if (gi >= 0 && gi < 9) p[gi] = num(r.PASFR);
  },
  (line) => line.includes(",2023,2023.5,"),
);

// ---- 6b. Corrections the UN published after the 2024 files -------------------

// The 95% range isn't revised with them, so it's left out for those countries.
for (const file of readdirSync(join(SIM, "scripts/data-updates")).filter((f) => f.endsWith(".json"))) {
  const u = JSON.parse(readFileSync(join(SIM, "scripts/data-updates", file), "utf8"));
  const L = [...locs.values()].find((x) => x.iso === u.iso);
  for (const [k, [col, d]] of Object.entries(IND)) {
    if (u.indicators[col]) L[k] = u.indicators[col].map((v) => round(v, d));
  }
  L.lo95 = L.hi95 = undefined;
  base.set(L.id, { m: u.singleAge2023[0], f: u.singleAge2023[1] });
  const years = (list) => ({ m: list.map((y) => u.fiveYear[y][0]), f: list.map((y) => u.fiveYear[y][1]) });
  hist.set(L.id, years(HIST_YEARS));
  fut.set(L.id, years(FUT_YEARS));
  console.log(`  applied ${file} (${L.name})`);
}

// ---- 7. Assemble countries; solve the mortality blend for each year ---------

const byId = (id) => locs.get(id);
function regionOf(L) {
  let sub = null, reg = null, p = byId(L.parent);
  while (p) {
    if (p.type === "Subregion" && !sub) sub = p.id;
    if (p.type === "Geographic region") { reg = p.id; break; }
    p = byId(p.parent);
  }
  // Northern America has no subregions; its countries' parent (918) is an SDG
  // grouping that isn't loaded, so place them in the region directly.
  if (!reg && L.parent === 918) reg = 905;
  return { sub, reg };
}

// "Best practice" death rates: Japan's 2023 rates, the lowest of any large country.
const JPN = [...locs.values()].find((L) => L.iso === "JPN");
const best = { m: mx.get(JPN.id).m, f: mx.get(JPN.id).f };

const r5 = (a, d) => a.map((v) => round(v, d));
const countries = [];
let worst = { err: 0 };
for (const L of locs.values()) {
  if (L.type !== "Country/Area") continue;
  const b = base.get(L.id), t = mx.get(L.id), p = pasfr.get(L.id);
  if (!b || !t || !p || t.m.length !== 22) { console.warn("  skipping", L.name); continue; }
  const { sub, reg } = regionOf(L);
  const ownM = E.singleYearRates(t.m), ownF = E.singleYearRates(t.f);
  const bestM = E.singleYearRates(best.m), bestF = E.singleYearRates(best.f);
  const w = { m: [], f: [] };
  for (let y = BASE + 1; y <= LAST; y++) {
    const i = y - FIRST;
    w.m.push(round(E.solveW(ownM, bestM, L.e0m[i]), 4));
    w.f.push(round(E.solveW(ownF, bestF, L.e0f[i]), 4));
    const check = E.lifeTable(E.blendRates(ownF, bestF, w.f[w.f.length - 1])).e0;
    const err = Math.abs(check - L.e0f[i]);
    if (err > worst.err) worst = { err, name: L.name, y };
  }
  const w0 = { m: round(E.solveW(ownM, bestM, L.e0m[BASE - FIRST]), 4), f: round(E.solveW(ownF, bestF, L.e0f[BASE - FIRST]), 4) };
  const h = hist.get(L.id);
  countries.push({
    iso: L.iso, id: L.id, name: L.name, sub, reg,
    pop: L.pop, growth: L.growth, tfr: L.tfr, nrr: L.nrr, mac: L.mac, srb: L.srb,
    e0: L.e0, e0m: L.e0m, e0f: L.e0f, mig: L.mig, migRate: L.migRate, median: L.median,
    births: L.births,
    lo95: L.lo95, hi95: L.hi95,
    base: { m: r5(b.m, 3), f: r5(b.f, 3) },
    hist: h ? { m: h.m.map((a) => r5(a, 2)), f: h.f.map((a) => r5(a, 2)) } : null,
    fut: { m: fut.get(L.id).m.map((a) => r5(a, 2)), f: fut.get(L.id).f.map((a) => r5(a, 2)) },
    mx: { m: t.m.map((v) => Number(v.toPrecision(4))), f: t.f.map((v) => Number(v.toPrecision(4))) },
    pasfr: r5(p, 2),
    w, w0,
  });
}
// Migrants' yearly flow by age and sex for countries with a lot of migration:
// the UN's 2030 pyramid minus the engine's 2030 pyramid with no migration is
// the UN's migration 2024–2030 by age and sex (plus small model differences);
// a seventh of it is the yearly flow. Used where migration is large, either in
// net (2% of the population over 2024–2030) or in turnover (people arriving at
// some ages and leaving at others, 3%).
let profiled = [];
for (const c of countries) {
  const L = locs.get(c.id);
  let cum = 0;
  for (let y = 2024; y <= 2030; y++) cum += L.mig[y - FIRST];
  const pop0 = L.pop[BASE - FIRST];
  const u = { m: fut.get(c.id).m[0], f: fut.get(c.id).f[0] }; // 2030
  const run = E.project(c, best, { migration: 0 });
  const k = 2030 - BASE;
  const res = { m: new Array(21).fill(0), f: new Array(21).fill(0) };
  for (let x = 0; x < 101; x++) {
    const g = Math.min(20, Math.floor(x / 5));
    res.m[g] -= run.m[k][x];
    res.f[g] -= run.f[k][x];
  }
  let net = 0, gross = 0;
  for (let g = 0; g < 21; g++) {
    res.m[g] += u.m[g]; res.f[g] += u.f[g];
    net += res.m[g] + res.f[g];
    gross += Math.abs(res.m[g]) + Math.abs(res.f[g]);
  }
  if (Math.abs(cum) < 0.02 * pop0 && gross < 0.03 * pop0) continue;
  c.migFlow = { m: res.m.map((v) => round(v / 7, 3)), f: res.f.map((v) => round(v / 7, 3)) };
  c.migFlowNet = round(net / 7, 3);
  delete c._prep;
  profiled.push(c.iso);
}
console.log(`  own migration flow for ${profiled.length} countries: ${profiled.join(" ")}`);
console.log(`  ${countries.length} countries; worst life expectancy fit ${worst.err.toFixed(3)} yrs (${worst.name} ${worst.y})`);

// World and regions: their own UN series (totals of countries are computed in the page).
const aggregates = [...locs.values()]
  .filter((L) => L.type !== "Country/Area")
  .map((L) => ({
    id: L.id, name: L.name, type: L.type, parent: L.parent,
    pop: L.pop, growth: L.growth, tfr: L.tfr, nrr: L.nrr, e0: L.e0, migRate: L.migRate, median: L.median,
    births: L.births, lo95: L.lo95, hi95: L.hi95,
    hist: hist.get(L.id) ? { m: hist.get(L.id).m.map((a) => r5(a, 1)), f: hist.get(L.id).f.map((a) => r5(a, 1)) } : null,
  }));

for (const c of countries) delete c._prep; // engine cache, not data
const data = {
  source: "United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024. Medium variant; 95% range from the probabilistic projections.",
  first: FIRST, last: LAST, base: BASE, histYears: HIST_YEARS, futYears: FUT_YEARS,
  best: { m: best.m.map((v) => Number(v.toPrecision(4))), f: best.f.map((v) => Number(v.toPrecision(4))) },
  countries, aggregates,
};
const js = "// Generated by _sim/scripts/prep-data.mjs from UN World Population Prospects 2024. Do not edit.\nvar WPS_DATA = " + JSON.stringify(data) + ";\n";
writeFileSync(join(OUT, "data-population.js"), js);
console.log(`wrote data-population.js (${(js.length / 1024).toFixed(0)} KB)`);

mkdirSync(join(SIM, "validation"), { recursive: true });
writeFileSync(join(SIM, "validation/un-variants.json"), JSON.stringify(variants));
console.log(`wrote validation/un-variants.json (${Object.keys(variants).length} places)`);

// ---- 8. Country borders (Natural Earth 1:110m) ------------------------------

const geo = JSON.parse(readFileSync(join(RAW, "naturalearth/ne_110m_admin_0_countries.geojson"), "utf8"));
const known = new Set(countries.map((c) => c.iso));
const roundCoords = (c) => (typeof c[0] === "number" ? [round(c[0], 2), round(c[1], 2)] : c.map(roundCoords));
// Areas Natural Earth draws separately but the UN counts within a country.
const ALIAS = { KOS: "XKX", SOL: "SOM", CYN: "CYP" };
const features = [];
const unmatched = [];
for (const f of geo.features) {
  const P = f.properties;
  const iso = [P.ISO_A3, P.ISO_A3_EH, P.ADM0_A3, P.SOV_A3, ALIAS[P.ADM0_A3]].find((v) => v && v !== "-99" && known.has(v)) || null;
  if (!iso) unmatched.push(P.NAME);
  features.push({ type: "Feature", properties: { iso, name: P.NAME }, geometry: { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) } });
}
const mapJs = "// Generated by _sim/scripts/prep-data.mjs from Natural Earth 1:110m admin-0 countries (public domain). Do not edit.\nvar WPS_MAP = " + JSON.stringify({ type: "FeatureCollection", features }) + ";\n";
writeFileSync(join(OUT, "data-map.js"), mapJs);
console.log(`wrote data-map.js (${(mapJs.length / 1024).toFixed(0)} KB); no UN match for: ${unmatched.join(", ") || "none"}`);

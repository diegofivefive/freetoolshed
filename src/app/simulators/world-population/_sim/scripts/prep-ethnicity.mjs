// Builds src/data-ethnicity.js for the Race and ethnicity tab from:
//   raw-data/ethnicity/undyb/undyb-ethnic.csv   UN Demographic Yearbook, "Population by national and/or
//       ethnic group, sex and urban/rural residence" (UNdata, tableCode 26). Download (the regular
//       UNdata download button is broken; the legacy path works), then unzip:
//       https://data.un.org/legacy/Handlers/DownloadHandler.ashx?DataFilter=tableCode:26&DataMartId=POP&Format=csv&c=2,3,6,8,10,12,14,15,16&s=_countryEnglishNameOrderBy:asc,refYear:desc,areaCode:asc
//   raw-data/ethnicity/idb/{afro,indig}.json     IDB Social Indicators (CC BY 4.0), census shares:
//       https://data.iadb.org/api/3/action/datastore_search?resource_id=<id>&limit=32000
//       afro 1d45dd5e-6ad5-4531-8187-a214f7ffd3cd, indig b781ee10-09e8-43d3-8eb2-2ad2b9f819c9
//   raw-data/ethnicity/hief.csv                  Historical Index of Ethnic Fractionalization (CC0),
//       https://dataverse.harvard.edu/api/access/datafile/3476857?format=original
//   raw-data/ethnicity/epr-2021.csv              Ethnic Power Relations Core 2021 (CC BY-NC-SA 4.0),
//       https://icr.ethz.ch/data/epr/core/EPR-2021.csv
//   raw-data/migrant-stock/ims2024-share-both-sexes.csv   UN International Migrant Stock 2024, Table 3
//       (migrants as % of population), saved from undesa_pd_2024_ims_stock_by_sex_and_destination.xlsx
//       as CSV: code,name,datatype,1990,...,2024 (both sexes).
//   raw-data/ethnicity/proj/us-np2023_d1_{mid,hi,low,zero}.csv  US Census Bureau 2023 National Population
//       Projections (main series and the high, low and zero immigration scenarios),
//       https://www2.census.gov/programs-surveys/popproj/datasets/2023/2023-popproj/np2023_d1_<s>.csv
//   raw-data/ethnicity/proj/us-est2019-july.csv, us-est2024-july.csv  US Census Bureau population estimates by
//       age, sex, race and Hispanic origin: the July rows of every nc-est2019-alldata-r-file*.csv
//       (popest/datasets/2010-2019/national/asrh/) and nc-est2024-alldata-r-file*.csv (2020-2024), with the header.
//   raw-data/ethnicity/proj/ca-{ref,scen,age}.json  Statistics Canada table 17-10-0146-01 via WDS
//       getDataFromCubePidCoordAndLatestNPeriods (latestN 30), coordinates geo.generation.group.age.sex.scenario.0.0.0.0:
//       ref 1.1.<group 1-14>.1.1.1; scen 1.1.<group 1-14>.1.1.<scenario 2,3,6,7>;
//       age 1.1.<group 1,3-14>.<age 2,5,8,9,12,13,15,16,17>.<sex 2,3>.1.
//   raw-data/ethnicity/proj/nz-poppr-eth-014.csv  Stats NZ national ethnic population projections,
//       2023(base)-2048, median (CC BY 4.0), via figure.nz "download source dataset".
// Run from the repo root: node src/app/simulators/world-population/_sim/scripts/prep-ethnicity.mjs
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SIM = path.resolve("src/app/simulators/world-population/_sim");
const RAW = path.join(SIM, "raw-data");

const ctx = vm.createContext({});
vm.runInContext(readFileSync(path.join(SIM, "src/data-population.js"), "utf8"), ctx);
const countries = vm.runInContext("WPS_DATA.countries", ctx);
const isos = new Set(countries.map((c) => c.iso));
const byName = new Map(countries.map((c) => [c.name, c.iso]));
const byId = new Map(countries.map((c) => [c.id, c.iso]));
const regOf = new Map(countries.map((c) => [c.iso, c.reg]));

// ---- Helpers ----------------------------------------------------------------

function parseCSV(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(f); f = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(f); rows.push(row); row = []; f = "";
    } else f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift();
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}
const csv = (p) => parseCSV(readFileSync(path.join(RAW, p), "utf8").replace(/^﻿/, ""));
const r1 = (v) => Math.round(v * 10) / 10;

// Names in HIEF and EPR that differ from the UN's.
const ALIAS = {
  "United States of America": "USA", "United States": "USA", "United Kingdom": "GBR", "Russia": "RUS",
  "Russia (Soviet Union)": "RUS", "South Korea": "KOR", "Korea, Republic of": "KOR", "North Korea": "PRK",
  "Korea, People's Republic of": "PRK", "Democratic Republic of the Congo": "COD", "Congo, DRC": "COD",
  "DR Congo": "COD", "Congo, Democratic Republic of (Zaire)": "COD", "Congo": "COG", "Republic of the Congo": "COG",
  "Ivory Coast": "CIV", "Cote d'Ivoire": "CIV", "Côte d'Ivoire": "CIV", "Iran": "IRN", "Iran (Persia)": "IRN",
  "Syria": "SYR", "Vietnam": "VNM", "Vietnam, Democratic Republic of": "VNM", "Laos": "LAO", "Bolivia": "BOL",
  "Venezuela": "VEN", "Tanzania": "TZA", "Tanzania (Tanganyika)": "TZA", "Moldova": "MDA", "Macedonia": "MKD",
  "Macedonia (FYROM/North Macedonia)": "MKD", "North Macedonia": "MKD", "Czech Republic": "CZE", "Kyrgyz Republic": "KGZ",
  "Burma": "MMR", "Myanmar (Burma)": "MMR", "Cambodia (Kampuchea)": "KHM", "Sri Lanka (Ceylon)": "LKA",
  "Zimbabwe (Rhodesia)": "ZWE", "Rumania": "ROU", "Turkey": "TUR", "Turkey (Ottoman Empire)": "TUR",
  "Yemen (Arab Republic of Yemen)": "YEM", "Bosnia-Herzegovina": "BIH", "Bosnia and Herzegovina": "BIH",
  "Serbia": "SRB", "Swaziland": "SWZ", "Swaziland (Eswatini)": "SWZ", "Cape Verde": "CPV", "East Timor": "TLS",
  "Timor-Leste": "TLS", "Gambia": "GMB", "The Gambia": "GMB", "Bahamas": "BHS", "Brunei": "BRN",
  "Belarus (Byelorussia)": "BLR", "Madagascar (Malagasy)": "MDG", "German Federal Republic": "DEU",
  "Germany": "DEU", "Italy/Sardinia": "ITA", "Taiwan": "TWN", "Surinam": "SUR", "Guinea Bissau": "GNB",
  "Burkina Faso (Upper Volta)": "BFA", "Kosovo": "XKX", "Ireland": "IRL", "China": "CHN",
  "Yemen": "YEM", "Slovakia": "SVK", "Kyrgyzstan": "KGZ", "Cambodia": "KHM", "Myanmar": "MMR", "Moldova, Republic of": "MDA",
  "Micronesia": "FSM", "Sao Tome and Principe": "STP", "Palestine": "PSE",
  "United Kingdom of Great Britain and Northern Ireland": "GBR", "Micronesia (Federated States of)": "FSM",
  "Democratic Republic of Congo": "COD", "Democratic People's Republic of Korea": "PRK", "Cote D'Ivoire": "CIV",
};
const toIso = (name, miss) => {
  const iso = ALIAS[name] || byName.get(name);
  if (iso && isos.has(iso)) return iso;
  if (miss) miss.add(name);
  return null;
};

// ---- 1. UN census tables ----------------------------------------------------

// What each country's census question is about. Default: ethnicity.
const CONCEPT = {
  USA: "race", BRA: "race", ZAF: "race", CUB: "race", MOZ: "race", BMU: "race", ZMB: "race",
  AUS: "ancestry", CAN: "ancestry",
  ABW: "citizenship", BHR: "citizenship", BEL: "citizenship", EGY: "citizenship", PYF: "citizenship",
  IRN: "citizenship", KWT: "citizenship", MCO: "citizenship", PAK: "citizenship", PSE: "citizenship",
  TGO: "citizenship", IMN: "citizenship", FLK: "citizenship", GIB: "citizenship", THA: "citizenship",
  ARG: "indigenous", BGD: "indigenous", CHL: "indigenous", COL: "indigenous", CRI: "indigenous",
  VEN: "indigenous", POL: "indigenous", BOL: "indigenous",
};
// Tables with coding problems we can't fix from the data itself.
const DROP = new Set(["VUT", "MCO", "PRI"]);
// Countries where people can give more than one answer, so groups add up to more than 100%.
const MULTI = new Set(["NZL", "HUN"]);
// Censuses where some people are counted in more than one group (for example two nationalities
// allowed since 2011 in Czechia and Poland), so shares add up to a little more than 100%.
const OVERLAP = new Set(["CZE", "POL", "TON"]);
// Tables that list a parent category as well as its parts.
const PARENT_ROWS = { TON: new Set(["Pacific Islander"]) };
// The UN table translates some official terms; use the country's own.
const RENAME = {
  BRA: { "Mulatto": "Pardo (mixed race)", "Asians": "Asian (amarela)" },
  CUB: { "Mulatto": "Mixed (mestizo or mulato)" },
};
const UNSTATED = /^(unknown|not stated|not specified|undeclared|refused to respond|not included\/specified|not included|not reported|no response)$/i;
const OTHER = /^(other|others)$/i;

const unRows = csv("ethnicity/undyb/undyb-ethnic.csv").filter((r) => /^\d{4}$/.test(r.Year) && r.Area === "Total" && r.Sex === "Both Sexes");
const census = {};
const missUN = new Set();
const tables = {};
for (const r of unRows) {
  const iso = toIso(r["Country or Area"], missUN);
  if (!iso || DROP.has(iso)) continue;
  let g = r["National and/or ethnic group"].replace(/\s+/g, " ").replace(/ - Persons$/, "").replace(/\/ /g, "/").replace(/\s+(nfd|ndf)$/i, "").trim();
  if (RENAME[iso] && RENAME[iso][g]) g = RENAME[iso][g];
  if (PARENT_ROWS[iso] && PARENT_ROWS[iso].has(g)) continue;
  const v = Number(r.Value);
  if (!isFinite(v)) continue;
  const t = ((tables[iso] ??= {})[r.Year] ??= { total: 0, groups: new Map() });
  // Some countries have two tables for a year (de facto and de jure): keep the first one's rows.
  if (g === "Total") t.total ||= v;
  else if (!t.groups.has(g)) t.groups.set(g, v);
}
for (const [iso, byYear] of Object.entries(tables)) {
  const concept = CONCEPT[iso] || "ethnicity";
  const years = Object.keys(byYear).map(Number).sort((a, b) => a - b).filter((y) => byYear[y].groups.size >= 1);
  if (!years.length) continue;
  const last = byYear[years[years.length - 1]];
  const totalOf = (t) => t.total || [...t.groups.values()].reduce((a, b) => a + b, 0);
  // Pick the groups to show: the largest named groups in the latest census (up to 7), the rest
  // folded into "All other groups" and "Not stated".
  const named = [...last.groups.entries()].filter(([g]) => !UNSTATED.test(g) && !OTHER.test(g)).sort((a, b) => b[1] - a[1]);
  const keep = named.slice(0, 7).map(([g]) => g);
  const multi = concept === "ancestry" || MULTI.has(iso); // people can give more than one answer
  const values = {};
  for (const y of years) {
    const t = byYear[y], tot = totalOf(t);
    if (!tot) continue;
    // A table that only lists some people (for example only foreigners) isn't a breakdown of everyone.
    if (!multi && [...t.groups.values()].reduce((a, b) => a + b, 0) < 0.9 * tot) continue;
    const row = keep.map((g) => (t.groups.has(g) ? r1((100 * t.groups.get(g)) / tot) : null));
    if (!multi) {
      let other = 0, unstated = 0;
      for (const [g, v] of t.groups) {
        if (keep.includes(g)) continue;
        if (UNSTATED.test(g)) unstated += v; else other += v;
      }
      row.push(r1((100 * other) / tot), r1((100 * unstated) / tot));
    }
    values[y] = row;
  }
  // An older census whose group labels don't match the latest one would show almost everyone
  // as "All other groups": leave it out rather than draw a misleading change.
  if (!multi) {
    const lastOther = values[years[years.length - 1]][keep.length];
    for (const y of Object.keys(values)) if (values[y][keep.length] > Math.max(50, lastOther + 40)) delete values[y];
  }
  const ys = Object.keys(values).map(Number).sort((a, b) => a - b);
  if (!ys.length) continue;
  const groups = multi ? keep : [...keep, "All other groups", "Not stated"];
  census[iso] = multi ? { concept, multi: true, years: ys, groups, values } :
    OVERLAP.has(iso) ? { concept, overlap: true, years: ys, groups, values } : { concept, years: ys, groups, values };
}

// ---- 2. Latin America: Afro-descendant and Indigenous shares (IDB) -----------

const latam = {};
for (const [key, file] of [["afro", "afro"], ["indig", "indig"]]) {
  const recs = JSON.parse(readFileSync(path.join(RAW, `ethnicity/idb/${file}.json`), "utf8")).result.records;
  for (const r of recs) {
    if (r.idgeo !== "country" || r.sex !== "Total" || r.area !== "Total" || r.age !== "Total" || r.quintile !== "Total" || r.education_level !== "Total") continue;
    if (!isos.has(r.isoalpha3)) continue;
    ((latam[r.isoalpha3] ??= {})[key] ??= {})[r.year] = r1(r.value * 100);
  }
}

// ---- 3. Diversity score (HIEF) ----------------------------------------------

const missH = new Set();
const hiefRaw = {};
for (const r of csv("ethnicity/hief.csv")) {
  const iso = toIso(r.Country, missH);
  if (iso) (hiefRaw[iso] ??= {})[Number(r.Year)] = Number(r.EFindex);
}
const HIEF_FIRST = 1945, HIEF_LAST = 2013;
const hief = {};
for (const [iso, ys] of Object.entries(hiefRaw)) {
  const first = Math.min(...Object.keys(ys).map(Number));
  const arr = [];
  for (let y = first; y <= HIEF_LAST; y++) arr.push(ys[y] != null ? Math.round(ys[y] * 1000) / 1000 : null);
  hief[iso] = [first, ...arr];
}

// ---- 4. Ethnic Power Relations 2021 -----------------------------------------

const missE = new Set();
const eprRaw = {};
for (const r of csv("ethnicity/epr-2021.csv")) {
  if (Number(r.to) < 2021) continue;
  const iso = toIso(r.statename, missE);
  const size = Number(r.size);
  if (!iso || !r.size || !isFinite(size)) continue;
  (eprRaw[iso] ??= []).push([r.group.replace(/\s+/g, " ").trim(), r1(size * 100)]);
}
const epr = {};
for (const [iso, list] of Object.entries(eprRaw)) {
  list.sort((a, b) => b[1] - a[1]);
  const cover = r1(list.reduce((a, g) => a + g[1], 0));
  epr[iso] = { cover, groups: list.slice(0, 10), more: Math.max(0, list.length - 10) };
}

// ---- 5. Born in another country (UN migrant stock) ---------------------------

const MIG_YEARS = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2024];
const mig = {};
for (const r of csv("migrant-stock/ims2024-share-both-sexes.csv")) {
  const iso = byId.get(Number(r.code));
  if (!iso) continue;
  const vals = MIG_YEARS.map((y) => (r[y] === "" ? null : r1(Number(r[y]))));
  if (vals.every((v) => v == null)) continue;
  mig[iso] = { basis: /C/.test(r.datatype) ? "citizenship" : "birthplace", v: vals };
}

// ---- 6. Official projections -------------------------------------------------

const proj = {};
// Each projection has: groups; years; scen (one or more scenarios, each with values[group][year]);
// histEnd (years up to this are estimates of the past, the same in every scenario);
// and either ages (pyramid: counts in thousands by sex, age band and group) or ageMix
// (share of each group in broad age bands).
const US_GROUPS = [["Hispanic or Latino (any race)", "H", "2", "0"], ["White, not Hispanic", "NHWA", "1", "1"], ["Black, not Hispanic", "NHBA", "1", "2"],
  ["Asian, not Hispanic", "NHAA", "1", "4"], ["Two or more races, not Hispanic", "NHTOM", "1", "6"],
  ["American Indian and Alaska Native, not Hispanic", "NHIA", "1", "3"], ["Native Hawaiian and Pacific Islander, not Hispanic", "NHNA", "1", "5"]];
const US_BANDS = Array.from({ length: 18 }, (_, k) => (k < 17 ? `${5 * k}–${5 * k + 4}` : "85+"));
const band5 = (age) => Math.min(17, Math.floor(age / 5));
{ // United States: estimates 2010–2024, then the 2023 projections (four immigration scenarios) to 2060.
  const est = {}; // year -> { counts[group], ages[sex][band][group] }
  const blank = () => ({ tot: 0, counts: US_GROUPS.map(() => 0), ages: [0, 1].map(() => US_BANDS.map(() => US_GROUPS.map(() => 0))) });
  for (const [file, from, to] of [["us-est2019-july.csv", 2010, 2019], ["us-est2024-july.csv", 2020, 2024]]) {
    for (const r of csv("ethnicity/proj/" + file)) {
      const y = Number(r.YEAR), age = Number(r.AGE);
      if (y < from || y > to) continue;
      const e = (est[y] ??= blank());
      if (age === 999) { e.tot = Number(r.TOT_POP); US_GROUPS.forEach(([, c], k) => { e.counts[k] = Number(r[c + "_MALE"]) + Number(r[c + "_FEMALE"]); }); continue; }
      US_GROUPS.forEach(([, c], k) => {
        e.ages[0][band5(age)][k] += Number(r[c + "_MALE"]);
        e.ages[1][band5(age)][k] += Number(r[c + "_FEMALE"]);
      });
    }
  }
  const HIST_END = 2024, LAST = 2060;
  const years = [];
  for (let y = 2010; y <= LAST; y++) years.push(y);
  const projFile = (s) => {
    const out = {};
    for (const r of csv(`ethnicity/proj/us-np2023_d1_${s}.csv`)) {
      const y = Number(r.YEAR);
      if (y <= HIST_END || y > LAST) continue;
      const e = (out[y] ??= blank());
      if (r.ORIGIN === "0" && r.RACE === "0" && r.SEX === "0") e.tot = Number(r.TOTAL_POP);
      US_GROUPS.forEach(([, , o, rc], k) => {
        if (r.ORIGIN !== o || r.RACE !== rc) return;
        if (r.SEX === "0") e.counts[k] = Number(r.TOTAL_POP);
        else for (let a = 0; a <= 100; a++) e.ages[Number(r.SEX) - 1][band5(a)][k] += Number(r["POP_" + a]);
      });
    }
    return out;
  };
  const SCEN = [["mid", "Main series"], ["hi", "High immigration"], ["low", "Low immigration"], ["zero", "No immigration"]];
  const scen = [];
  let mid;
  for (const [s, name] of SCEN) {
    const p = projFile(s);
    if (s === "mid") mid = p;
    const at = (y) => (y <= HIST_END ? est[y] : p[y]);
    scen.push({ name, values: US_GROUPS.map((_, k) => years.map((y) => r1((100 * at(y).counts[k]) / at(y).tot))) });
  }
  const ages = { bands: US_BANDS, widths: US_BANDS.map(() => 5), years, data: years.map((y) => {
    const e = y <= HIST_END ? est[y] : mid[y];
    return e.ages.map((sex) => sex.map((b) => b.map((v) => Math.round(v / 1000))));
  }) };
  proj.USA = {
    src: "US Census Bureau: population estimates (vintages 2019 and 2024) to 2024, then the 2023 National Population Projections",
    histEnd: HIST_END, seams: [2020], unit: "percent", groups: US_GROUPS.map((g) => g[0]), years, scen, ages,
  };
}
{ // Canada: racialized groups, 2016–2041, five scenarios; age and sex for the reference scenario.
  const NAMES = { 3: "South Asian", 4: "Chinese", 5: "Black", 6: "Filipino", 7: "Latin American", 8: "Arab", 9: "Southeast Asian",
    10: "West Asian", 11: "Korean", 12: "Japanese", 13: "Other racialized groups", 14: "Not racialized (includes White and Indigenous people)" };
  const order = [14, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const read = (f) => JSON.parse(readFileSync(path.join(RAW, "ethnicity/proj/" + f), "utf8"));
  const pts = (d) => Object.fromEntries(d.object.vectorDataPoint.map((p) => [Number(p.refPer.slice(0, 4)), p.value]));
  const bySc = { 1: {} };
  for (const d of read("ca-ref.json")) bySc[1][Number(d.object.coordinate.split(".")[2])] = pts(d);
  for (const d of read("ca-scen.json")) {
    const c = d.object.coordinate.split(".").map(Number);
    (bySc[c[5]] ??= {})[c[2]] = pts(d);
  }
  const years = Object.keys(bySc[1][1]).map(Number).sort((a, b) => a - b);
  const SCEN = [[1, "Reference"], [2, "Low immigration"], [3, "High immigration"], [6, "Low growth"], [7, "High growth"]];
  const scen = SCEN.map(([s, name]) => ({ name, values: order.map((g) => years.map((y) => r1((100 * bySc[s][g][y]) / bySc[s][1][y]))) }));
  const AGE = [[2, "0–14", 15], [5, "15–24", 10], [8, "25–34", 10], [9, "35–44", 10], [12, "45–54", 10], [13, "55–64", 10], [15, "65–74", 10], [16, "75–84", 10], [17, "85+", 5]];
  const cell = {};
  for (const d of read("ca-age.json")) {
    const c = d.object.coordinate.split(".").map(Number);
    cell[`${c[2]}/${c[3]}/${c[4]}`] = pts(d);
  }
  const ages = { bands: AGE.map((a) => a[1]), widths: AGE.map((a) => a[2]), years, data: years.map((y) =>
    [2, 3].map((sx) => AGE.map(([a]) => order.map((g) => Math.round(cell[`${g}/${a}/${sx}`][y]))))) };
  proj.CAN = { src: "Statistics Canada, table 17-10-0146-01 (projections from 2016)", unit: "percent", groups: order.map((g) => NAMES[g]), years, scen, ages };
}
{ // New Zealand: people can identify with more than one group, so the groups add up to more than
  // the population. Shown as numbers of people (thousands), the way Stats NZ publishes them.
  const all = csv("ethnicity/proj/nz-poppr-eth-014.csv").filter((r) => r.SCENARIO_POPPR_ETH_014 === "P50");
  const groups = ["European or Other (including New Zealander)", "Māori", "Asian", "Pacific", "Middle Eastern/Latin American/African"];
  const get = (g, y, m) => { const r = all.find((x) => x.Ethnicity === g && Number(x.YEAR_POPPR_ETH_014) === y && x.MEASURE_POPPR_ETH_014 === m); return r ? Number(r.OBS_VALUE) : null; };
  const years = [...new Set(all.map((r) => Number(r.YEAR_POPPR_ETH_014)))].sort((a, b) => a - b);
  const values = groups.map((g) => years.map((y) => { const v = get(g, y, "TOTPOP"); return v == null ? null : r1(v / 1000); }));
  const MIX = [["PCT0014", "0–14"], ["PCT1539", "15–39"], ["PCT4064", "40–64"], ["PCT6500", "65+"]];
  const ageMix = { bands: MIX.map((m) => m[1]), years, data: years.map((y) => groups.map((g) => MIX.map(([m]) => get(g, y, m)))) };
  proj.NZL = { src: "Stats NZ, national ethnic population projections, 2023(base)–2048, median", unit: "thousands", groups, years,
    scen: [{ name: "Median", values }], ageMix };
}

// ---- 7. Gulf: citizens as a share of residents (GLMM) -------------------------

const gulf = {
  SAU: { nationals: 58, year: 2022 }, OMN: { nationals: 60, year: 2022 },
  ARE: { nationals: 13, year: 2022 }, QAT: { nationals: 12, year: 2022 },
};

// ---- 8. Largest group's share and notes -------------------------------------

const largest = {};
for (const iso of isos) {
  const c = census[iso];
  if (c && !c.multi && (c.concept === "ethnicity" || c.concept === "race")) {
    const y = c.years[c.years.length - 1], row = c.values[y];
    let best = -1;
    c.groups.forEach((g, k) => { if (k < c.groups.length - 2 && row[k] != null && (best < 0 || row[k] > row[best])) best = k; });
    if (best >= 0) { largest[iso] = [c.groups[best], row[best], "census " + y]; continue; }
  }
  const e = epr[iso];
  if (e && e.cover >= 80 && e.groups.length >= 2) largest[iso] = [e.groups[0][0], e.groups[0][1], "EPR 2021"];
}

// Big jumps between censuses usually mean a changed question or people choosing to identify
// differently, not population change.
const notes = {};
// The US gets its own, more specific note below.
const jump = (iso, label, a, b, ya, yb) => iso === "USA" ? 0 : (notes[iso] ??= []).push(
  `${label} went from ${a}% (${ya}) to ${b}% (${yb}). A change this large between two censuses usually comes partly from how the question was asked or answered, not only from births, deaths and migration.`);
for (const [iso, c] of Object.entries(census)) {
  if (c.multi) continue;
  for (let k = 1; k < c.years.length; k++) {
    const ya = c.years[k - 1], yb = c.years[k];
    if (yb - ya > 15) continue;
    c.groups.forEach((g, i) => {
      const a = c.values[ya][i], b = c.values[yb][i];
      if (a != null && b != null && Math.abs(b - a) >= 10 && g !== "Not stated" && g !== "All other groups") jump(iso, g, a, b, ya, yb);
    });
  }
}
for (const [iso, l] of Object.entries(latam)) {
  for (const [key, label] of [["afro", "The Afro-descendant share"], ["indig", "The Indigenous share"]]) {
    const ys = Object.keys(l[key] || {}).map(Number).sort((a, b) => a - b);
    for (let k = 1; k < ys.length; k++) {
      const a = l[key][ys[k - 1]], b = l[key][ys[k]];
      if (Math.abs(b - a) >= 5) jump(iso, label, a, b, ys[k - 1], ys[k]);
    }
  }
}
(notes.USA ??= []).push("The 2020 census changed how written-in answers were coded, so part of the rise in “Two or more races” and “Some other race” since 2010 comes from the method, not from population change (US Census Bureau).");

// ---- Write ----------------------------------------------------------------------

const out = {};
for (const iso of [...isos].sort()) {
  const o = {};
  if (census[iso]) o.census = census[iso];
  if (latam[iso]) o.latam = latam[iso];
  if (hief[iso]) o.hief = hief[iso];
  if (epr[iso]) o.epr = epr[iso];
  if (mig[iso]) o.mig = mig[iso];
  if (proj[iso]) o.proj = proj[iso];
  if (gulf[iso]) o.gulf = gulf[iso];
  if (largest[iso]) o.largest = largest[iso];
  if (notes[iso]) o.notes = notes[iso];
  if (Object.keys(o).length) out[iso] = o;
}
const data = {
  hiefFirst: HIEF_FIRST, hiefLast: HIEF_LAST, migYears: MIG_YEARS,
  countries: out,
};
const js =
  "// Generated by scripts/prep-ethnicity.mjs. Do not edit by hand. Sources: UN Demographic Yearbook (UNdata);\n" +
  "// IDB Social Indicators (CC BY 4.0); Historical Index of Ethnic Fractionalization (Drazanová, CC0);\n" +
  "// Ethnic Power Relations Core 2021 (Vogt et al., ETH Zurich, CC BY-NC-SA 4.0; the EPR-derived values here\n" +
  "// are shared under the same license); UN International Migrant Stock 2024; US Census Bureau; Statistics Canada;\n" +
  "// Stats NZ (CC BY 4.0); Gulf Labour Markets, Migration and Population (GLMM) programme.\n" +
  "var WPS_ETHNICITY = " + JSON.stringify(data) + ";\n";
writeFileSync(path.join(SIM, "src/data-ethnicity.js"), js);

const count = (k) => Object.values(out).filter((o) => o[k]).length;
console.log(`census ${count("census")}, latam ${count("latam")}, hief ${count("hief")}, epr ${count("epr")}, mig ${count("mig")}, proj ${count("proj")}, largest ${count("largest")}, notes ${count("notes")}`);
for (const [n, s] of [["UN", missUN], ["HIEF", missH], ["EPR", missE]]) if (s.size) console.log(`unmatched ${n}:`, [...s].join("; "));
console.log(`wrote data-ethnicity.js (${Math.round(js.length / 1024)} KB)`);

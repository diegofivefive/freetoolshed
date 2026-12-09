// Builds src/data-religion.js from Pew Research Center, "The Future of World
// Religions: Population Growth Projections, 2020-2070" (November 2026),
// Appendix B: each country's religious makeup in 2020 and 2070.
//
// Input: raw-data/pew/appendix-b.txt, the text of Appendix B (PDF pages
// 310–326), extracted with pypdf:
//   uv run --with pypdf python -c "import pypdf,sys; r=pypdf.PdfReader(sys.argv[1]); \
//     print('\n'.join(r.pages[i].extract_text() for i in range(309,326)))" \
//     raw-data/pew/future-of-world-religions-2026.pdf > raw-data/pew/appendix-b.txt
// Run from the repo root: node src/app/simulators/world-population/_sim/scripts/prep-religion.mjs
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SIM = path.resolve("src/app/simulators/world-population/_sim");
const GROUPS = ["christian", "muslim", "unaffiliated", "buddhist", "hindu", "jewish", "other"];

// Pew names that differ from the UN's (UN name in the data → ISO3 below).
const ALIAS = {
  "Bolivia": "BOL", "Brunei": "BRN", "Burma (Myanmar)": "MMR", "Myanmar": "MMR", "Cape Verde": "CPV",
  "Czech Republic": "CZE", "Czechia": "CZE", "Democratic Republic of the Congo": "COD", "Republic of the Congo": "COG",
  "Ivory Coast": "CIV", "Iran": "IRN", "Laos": "LAO", "Macedonia": "MKD", "North Macedonia": "MKD", "Moldova": "MDA",
  "North Korea": "PRK", "South Korea": "KOR", "Russia": "RUS", "Syria": "SYR", "Tanzania": "TZA", "Taiwan": "TWN",
  "Hong Kong": "HKG", "Macau": "MAC", "Macao": "MAC", "Venezuela": "VEN", "Vietnam": "VNM", "Turkey": "TUR",
  "United States": "USA", "Micronesia": "FSM", "Federated States of Micronesia": "FSM", "Palestinian territories": "PSE",
  "Palestine": "PSE", "Swaziland": "SWZ", "Eswatini": "SWZ", "East Timor": "TLS", "Timor-Leste": "TLS",
  "St. Kitts and Nevis": "KNA", "St. Lucia": "LCA", "St. Vincent and the Grenadines": "VCT", "Kosovo": "XKX",
  "Curacao": "CUW", "Curaçao": "CUW", "U.S. Virgin Islands": "VIR", "Virgin Islands (U.S.)": "VIR", "Sao Tome and Principe": "STP",
  "Gambia": "GMB", "The Gambia": "GMB", "Bahamas": "BHS", "The Bahamas": "BHS", "Vatican City": "VAT",
  "Falkland Islands (Malvinas)": "FLK", "Falkland Islands": "FLK", "Reunion": "REU", "Réunion": "REU",
  "British Virgin Islands": "VGB", "Western Sahara": "ESH", "Saint Martin": "MAF", "Sint Maarten": "SXM",
  "Caribbean Netherlands": "BES", "Mayotte": "MYT", "Republic of Congo": "COG", "Congo": "COG",
  "Congo, Democratic Republic": "COD", "Congo, Democratic Republic of the": "COD", "Congo, Republic": "COG",
  "Congo, Republic of the": "COG", "Micronesia, Federated States": "FSM", "Micronesia, Federated States of": "FSM",
};
// Pew rows with no single UN country (the UN lists Guernsey and Jersey
// together, without an ISO code): left out.
const SKIP = new Set(["Channel Islands"]);
const REGIONS = {
  "World": "WLD", "Asia-Pacific": "AP", "Europe": "EU", "Latin America-Caribbean": "LA",
  "Middle East-North Africa": "MENA", "North America": "NA", "Sub-Saharan Africa": "SSA",
};

const ctx = vm.createContext({});
vm.runInContext(readFileSync(path.join(SIM, "src/data-population.js"), "utf8"), ctx);
const countries = vm.runInContext("WPS_DATA.countries", ctx);
const byName = new Map(countries.map((c) => [c.name, c.iso]));
const isos = new Set(countries.map((c) => c.iso));

const text = readFileSync(path.join(SIM, "raw-data/pew/appendix-b.txt"), "utf8");
const ROW = /^(.*?)\s*(2020|2070)\s+([\d,]+)\s+((?:<?[\d.]+%?\s+){6}<?[\d.]+%?)\s*$/;
const out = { regions: {}, countries: {} };
const unmatched = [];
let pending = "";
for (const raw of text.split("\n")) {
  const line = raw.trim();
  if (!line || /^(=== PAGE|\d+$|PEW RESEARCH|www\.pew|Place Year|“The Future|Appendix B|Note:|Source:)/.test(line)) { pending = ""; continue; }
  const m = line.match(ROW);
  if (!m) { pending = (pending ? pending + " " : "") + line; continue; }
  let name = ((pending ? pending + " " : "") + m[1]).replace(/-\s+/g, "-").replace(/\s+/g, " ").trim();
  pending = "";
  if (!name && out._last) name = out._last;
  out._last = name;
  const shares = m[4].trim().split(/\s+/).map((v) => (v.startsWith("<") ? 0.05 : Number(v.replace("%", ""))));
  const rec = { pop: Number(m[3].replace(/,/g, "")) / 1000, shares };
  const key = REGIONS[name] || ALIAS[name] || byName.get(name);
  if (!key) { if (!SKIP.has(name)) unmatched.push(name); continue; }
  const bucket = REGIONS[name] ? out.regions : out.countries;
  bucket[key] ??= {};
  bucket[key][m[2]] = rec;
}
delete out._last;
const incomplete = Object.entries(out.countries).filter(([, v]) => !v["2020"] || !v["2070"]).map(([k]) => k);
const badIso = Object.keys(out.countries).filter((k) => !isos.has(k));
console.log(`${Object.keys(out.countries).length} countries, ${Object.keys(out.regions).length} regions`);
if (unmatched.length) console.log("unmatched:", [...new Set(unmatched)].join("; "));
if (incomplete.length) console.log("missing a year:", incomplete.join(", "));
if (badIso.length) console.log("not in UN data:", badIso.join(", "));

// Compact: [pop2020, pop2070 (thousands), shares2020 x7, shares2070 x7]
const pack = (v) => [v["2020"].pop, v["2070"].pop, ...v["2020"].shares, ...v["2070"].shares];
const data = {
  source: "Pew Research Center, “The Future of World Religions: Population Growth Projections, 2020-2070,” November 2026, Appendix B",
  groups: GROUPS,
  regions: Object.fromEntries(Object.entries(out.regions).map(([k, v]) => [k, pack(v)])),
  countries: Object.fromEntries(Object.entries(out.countries).filter(([, v]) => v["2020"] && v["2070"]).map(([k, v]) => [k, pack(v)])),
};
const js =
  "// Generated by scripts/prep-religion.mjs from Pew Research Center, The Future of World\n" +
  "// Religions (November 2026), Appendix B. Do not edit by hand.\n" +
  "var WPS_RELIGION = " + JSON.stringify(data) + ";\n";
writeFileSync(path.join(SIM, "src/data-religion.js"), js);
console.log(`wrote data-religion.js (${Math.round(js.length / 1024)} KB)`);

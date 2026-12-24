// Builds src/detail.js: the reference layer that appears as the map zooms in (roads, towns,
// park boundaries, lakes and rivers). Run it after pack-detail.mjs, from anywhere:
//   node pack-reference.mjs <folder with the downloads>
// Downloads (all free to use):
//   r.shp, r.dbf   Natural Earth ne_10m_roads_north_america (public domain)
//   ne_10m_lakes.json, ne_10m_lakes_north_america.json, ne_10m_rivers_lake_centerlines.json
//                  Natural Earth GeoJSON (public domain)
//   nps.json       National Park Service unit boundaries, as GeoJSON at 0.004 degrees (public domain)
//   cities500.txt  GeoNames (CC BY 4.0)
import fs from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = process.argv[2];
if (!dir) throw new Error("Give the folder with the downloads");
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const json = (f) => JSON.parse(fs.readFileSync(join(dir, f), "utf8")).features;
const src = fs.readFileSync(at("../src/data.js"), "utf8");
const L = JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1));

// ---- the same projection as pack-detail.mjs, fitted to the start of each day
const rad = Math.PI / 180, S0 = Math.sin(29.5 * rad), n = (S0 + Math.sin(45.5 * rad)) / 2, c = 1 + S0 * (2 * n - S0);
const raw = ([lon, lat]) => {
  const r = Math.sqrt(c - 2 * n * Math.sin(lat * rad)) / n, a = (lon + 96) * rad * n;
  return [r * Math.sin(a), r * Math.cos(a)];
};
const A = L.days.map((d) => raw(d.at)), B = L.days.map((_, i) => L.days[(i + 45) % 46].end);
const mean = (v, i) => v.reduce((s, p) => s + p[i], 0) / v.length;
const [ax, ay, bx, by] = [mean(A, 0), mean(A, 1), mean(B, 0), mean(B, 1)];
let num = 0, den = 0;
A.forEach((p, i) => {
  num += (p[0] - ax) * (B[i][0] - bx) + (p[1] - ay) * (B[i][1] - by);
  den += (p[0] - ax) ** 2 + (p[1] - ay) ** 2;
});
const proj = (q) => { const p = raw(q); return [bx + (num / den) * (p[0] - ax), by + (num / den) * (p[1] - ay)]; };

// ---- helpers
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (p) => p.reduce((s, q, i) => (i ? s + dist(p[i - 1], q) : 0), 0);
function simplify(p, tol) {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l2 = dx * dx + dy * dy;
    let far = 0, k = -1;
    for (let i = a + 1; i < b; i++) {
      const u = l2 ? Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dy) / l2)) : 0;
      const d = Math.hypot(p[i][0] - p[a][0] - u * dx, p[i][1] - p[a][1] - u * dy);
      if (d > far) { far = d; k = i; }
    }
    if (far > tol) { keep[k] = 1; stack.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
const short = (v, unit) => String(v / unit).replace(/^(-?)0\./, "$1.");
// unit: steps per map unit. Roads and rivers are kept to a tenth (about 500 m), shapes finer.
function path(points, tol, unit, close = false) {
  const p = simplify(points, tol).map((q) => q.map((v) => Math.round(v * unit)));
  let d = `M${short(p[0][0], unit)},${short(p[0][1], unit)}l`, first = true;
  for (let i = 1; i < p.length; i++) {
    const x = p[i][0] - p[i - 1][0], y = p[i][1] - p[i - 1][1];
    if (!x && !y) continue;
    d += (first || x < 0 ? "" : " ") + short(x, unit) + (y < 0 ? "" : ",") + short(y, unit);
    first = false;
  }
  return first ? "" : d + (close ? "z" : "");
}
const box = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const inside = (rings, [x, y]) => {
  let hit = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
  }
  return hit;
};
const land = L.land.split("M").filter(Boolean).map((r) => r.replace("Z", "").split("L").map((q) => q.split(",").map(Number)));
const landBoxes = land.map(box);
const onLand = (q) => inside(land.filter((_, i) => { const b = landBoxes[i]; return q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]; }), q);

// Distance to the route, from points every 0.1 units along it, in a grid.
const near = new Map(), CELL = 2;
for (const d of L.days) {
  const nums = d.path.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number);
  let [x, y] = nums;
  for (let i = 2; i < nums.length; i += 2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(nums[i], nums[i + 1]) / 0.1));
    for (let s = 0; s <= steps; s++) {
      const p = [x + (nums[i] * s) / steps, y + (nums[i + 1] * s) / steps], k = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;
      if (!near.has(k)) near.set(k, []);
      near.get(k).push(p);
    }
    x += nums[i]; y += nums[i + 1];
  }
}
function toRoute(p, max) {
  const r = Math.ceil(max / CELL), cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL);
  let best = Infinity;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const q of near.get(`${cx + i},${cy + j}`) ?? []) best = Math.min(best, dist(p, q));
  return best;
}

// ---- roads
const dbf = fs.readFileSync(join(dir, "r.dbf")), shp = fs.readFileSync(join(dir, "r.shp"));
const head = dbf.readUInt16LE(8), size = dbf.readUInt16LE(10), fields = {};
for (let p = 32, o = 1; dbf[p] !== 13; p += 32) {
  fields[dbf.toString("latin1", p, p + 11).replace(/\0.*/, "")] = [o, dbf[p + 16]];
  o += dbf[p + 16];
}
const field = (i, k) => dbf.toString("utf8", head + i * size + fields[k][0], head + i * size + fields[k][0] + fields[k][1]).trim();
// Current US highway numbers. The source labels some state roads as US highways, so any
// other number there is left off the map.
const US = new Set(("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 33 34 35 36 38 40 41 42 43 44 45 46 48 49 50 " +
  "51 52 53 54 56 57 58 59 60 61 62 63 64 65 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 87 89 90 91 92 93 94 95 96 97 98 " +
  "101 117 119 121 123 127 129 130 131 136 138 141 150 151 158 159 160 163 165 166 167 169 171 175 176 178 180 181 183 189 190 191 192 197 199 " +
  "201 202 206 209 211 212 218 219 220 221 222 224 231 250 258 259 264 266 270 271 275 276 277 278 280 281 283 285 287 290 298 " +
  "301 302 310 311 319 321 322 330 331 340 341 350 360 371 377 378 380 385 395 400 401 411 412 421 422 425 431 441 460 491 " +
  "501 521 522 550 601 641 701 730").split(" "));
const groups = new Map();
for (let o = 100, i = 0; o < shp.length; i++) {
  const len = shp.readInt32BE(o + 4) * 2, s = o + 8;
  o = s + len;
  if (shp.readInt32LE(s) === 0 || field(i, "country") !== "United States" || /Ferry|Trail|Unpaved/.test(field(i, "type"))) continue;
  const cls = field(i, "class");
  let number = field(i, "number");
  const kind = cls === "Interstate" ? 0 : cls === "Federal" ? 1 : 2;
  if (kind === 2 && !number) continue;
  if (kind === 1 && (!US.has(number.replace(/[A-Z]$/, "")) || (number === "1" && field(i, "state") === "Tennessee"))) number = "";
  const parts = shp.readInt32LE(s + 36), total = shp.readInt32LE(s + 40);
  for (let k = 0; k < parts; k++) {
    const a = shp.readInt32LE(s + 44 + 4 * k), b = k + 1 < parts ? shp.readInt32LE(s + 48 + 4 * k) : total;
    const p = [];
    for (let q = a; q < b; q++) { const w = s + 44 + 4 * parts + 16 * q; p.push(proj([shp.readDoubleLE(w), shp.readDoubleLE(w + 8)])); }
    if (p.length < 2 || !onLand(p[p.length >> 1])) continue;
    const key = `${kind}|${number}|${kind === 2 ? field(i, "state") : ""}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
}
// Join pieces of one road that share an end point.
function join2(lines) {
  const out = [], pool = lines.slice();
  while (pool.length) {
    let cur = pool.pop();
    for (let again = true; again; ) {
      again = false;
      for (let i = 0; i < pool.length; i++) {
        const q = pool[i], e = 0.03;
        if (dist(cur.at(-1), q[0]) < e) cur = cur.concat(q.slice(1));
        else if (dist(cur.at(-1), q.at(-1)) < e) cur = cur.concat(q.slice(0, -1).reverse());
        else if (dist(cur[0], q.at(-1)) < e) cur = q.concat(cur.slice(1));
        else if (dist(cur[0], q[0]) < e) cur = q.slice(1).reverse().concat(cur);
        else continue;
        pool.splice(i, 1); again = true; break;
      }
    }
    out.push(cur);
  }
  return out;
}
// The base map is drawn less exactly than the route, so a road the route rides would show
// twice, side by side. Leave out stretches that run along the route; keep crossings.
function awayFromRoute(p) {
  const d = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const k = Math.ceil(dist(p[i - 1], p[i]) / 0.25);
    for (let s = 1; s <= k; s++) d.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * s) / k, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * s) / k]);
  }
  const ridden = []; // spots for the number of a road the route rides
  const close = d.map((q) => toRoute(q, 0.4) < 0.35), out = [];
  let run = [];
  for (let i = 0; i < d.length; ) {
    let j = i; while (j < d.length && close[j] === close[i]) j++;
    const piece = d.slice(i, j);
    if (close[i] && lengthOf(piece) > 1.5) {
      if (run.length > 1) out.push(run);
      run = [];
      for (let m = 30; m < piece.length; m += 60) ridden.push(piece[m]);
    }
    else run = run.concat(piece);
    i = j;
  }
  if (run.length > 1) out.push(run);
  return { out, ridden };
}
const roads = [];
for (const [key, lines] of groups) {
  const [kind, number] = key.split("|");
  const sign = /^\d+[A-Z]?$/.test(number) ? number : "";
  for (const chain of join2(lines)) {
    const { out, ridden } = awayFromRoute(chain);
    if (sign) for (const q of ridden) roads.push([+kind, sign, +q[0].toFixed(1), +q[1].toFixed(1), ""]);
    for (const free of out) {
    // Cut into short pieces, so the map only draws the ones in view.
    for (let i = 0; i < free.length - 1; ) {
      let j = i + 1, len = 0;
      while (j < free.length && (len += dist(free[j - 1], free[j])) < 25) j++;
      const p = free.slice(i, Math.min(j + 1, free.length));
      i = j;
      if (p.length < 2 || lengthOf(p) < 0.3) continue;
      if (kind === "2" && !p.some((q, m) => m % 4 === 0 && toRoute(q, 6) < 6)) continue;
      const d = path(p, 0.1, 10);
      const mid = p[p.length >> 1];
      if (d) roads.push([+kind, sign, +mid[0].toFixed(1), +mid[1].toFixed(1), d]);
    }
    }
  }
}

// ---- parks
const KINDS = {
  "National Parks": "National Park", "National Preserves": "National Preserve", "National Monuments": "National Monument",
  "National Recreation Areas": "National Recreation Area", "National Seashores": "National Seashore", "National Lakeshores": "National Lakeshore",
};
const polygons = (g) => (g ? (g.type === "Polygon" ? [g.coordinates] : g.coordinates) : []);
const title = (s) => s.toLowerCase().replace(/(^|[\s\-(/.])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And)\b/g, (w) => w.toLowerCase());
const parks = [];
for (const f of json("nps.json")) {
  const kind = KINDS[f.properties.UNIT_TYPE];
  if (!kind || !f.geometry || /Hohokam/i.test(f.properties.UNIT_NAME)) continue; // Hohokam Pima is closed to the public
  const [lon, lat] = polygons(f.geometry)[0][0][0];
  if (lon < -125 || lon > -66 || lat < 24.5 || lat > 49.5) continue;
  const rings = polygons(f.geometry).flat().map((r) => r.map(proj)).filter((r) => area(r) > 0.03);
  if (!rings.length || rings.reduce((s, r) => s + area(r), 0) < 0.08) continue;
  const big = rings.reduce((a, b) => (area(b) > area(a) ? b : a)), b = box(big);
  let spot = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  if (!inside([big], spot)) spot = big[0];
  const all = box(rings.flat());
  const name = title(f.properties.UNIT_NAME.replace(/ (National|and Historic) .*/i, ""));
  parks.push([`${name} ${kind}`, +spot[0].toFixed(1), +spot[1].toFixed(1), all.map((v) => +v.toFixed(1)), rings.map((r) => path(r, 0.06, 100, true)).join("")]);
}

// ---- water
const lakes = [], seen = [];
for (const f of [...json("ne_10m_lakes.json"), ...json("ne_10m_lakes_north_america.json")]) {
  if (/Lake (Superior|Michigan|Huron|Erie|Ontario)/.test(f.properties.name ?? "")) continue;
  for (const poly of polygons(f.geometry)) {
    const [lon, lat] = poly[0][0];
    if (lon < -125 || lon > -66 || lat < 24 || lat > 50) continue;
    const r = poly[0].map(proj), a = area(r), b = box(r), m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    if (a < 0.15 || !onLand(m) || seen.some((q) => dist(q, m) < 0.8)) continue;
    seen.push(m);
    lakes.push([f.properties.name ?? "", +m[0].toFixed(1), +m[1].toFixed(1), +a.toFixed(1), path(r, 0.08, 20, true)]);
  }
}
const rivers = [];
for (const f of json("ne_10m_rivers_lake_centerlines.json")) {
  if (!f.geometry || f.properties.scalerank > 8) continue;
  for (const line of f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates) {
    let run = [];
    const flush = () => { if (run.length > 1 && lengthOf(run) > 2) rivers.push(path(run, 0.12, 10)); run = []; };
    for (const q of line) {
      const p = q[0] > -125 && q[0] < -66 && q[1] > 24 && q[1] < 50 ? proj(q) : null;
      if (p && onLand(p)) run.push(p); else flush();
    }
    flush();
  }
}

// ---- towns: every one of 500 people or more near the route, larger ones elsewhere
const overnight = L.days.map((d) => proj(d.at));
const towns = [];
for (const row of fs.readFileSync(join(dir, "cities500.txt"), "utf8").split("\n")) {
  const f = row.split("\t");
  if (f[8] !== "US" || /PPLX|PPLH|PPLQ|PPLW/.test(f[7]) || ["AK", "HI"].includes(f[10])) continue;
  const pop = +f[14], p = proj([+f[5], +f[4]]);
  if (pop < 500 || (pop < 40000 && toRoute(p, 6) > 6)) continue;
  if (overnight.some((q, i) => dist(p, q) < 3 && L.days[i].from === `${f[1]}, ${f[10]}`)) continue; // already on the map
  towns.push([f[1], +p[0].toFixed(1), +p[1].toFixed(1), pop]);
}
towns.sort((a, b) => b[3] - a[3]);

const js = "// Generated by scripts/pack-reference.mjs. Do not edit by hand.\n// Natural Earth (public domain), National Park Service (public domain), GeoNames (CC BY 4.0).\nwindow.DETAIL = " +
  JSON.stringify({ roads, parks, lakes, rivers, towns }) + ";\n";
if (/<\/(script|style)/i.test(js)) throw new Error("closing tag in data");
fs.writeFileSync(at("../src/detail.js"), js);
const kb = (v) => Math.round(JSON.stringify(v).length / 1024);
console.log(`${Math.round(js.length / 1024)} KB: roads ${roads.length} (${kb(roads)}), parks ${parks.length} (${kb(parks)}), lakes ${lakes.length} (${kb(lakes)}), rivers ${rivers.length} (${kb(rivers)}), towns ${towns.length} (${kb(towns)})`);
console.log([0, 1, 2].map((k) => { const r = roads.filter((x) => x[0] === k); return `${r.length}:${kb(r)}KB`; }).join(" "), parks.map((p) => p[0]).join("; "));

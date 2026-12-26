// City data. A dozen cities are prepared files next to this page. Any other place is read live, straight from
// two open archives: Overture Maps (buildings, water, roads) and the EU's GHS-POP population grid.
(function () {
"use strict";
const DATA = "nuclear-data/", TILES = "https://overturemaps-extras-us-west-2.s3.amazonaws.com/";
const POPS = { fine: ["3asec", "3ss", 32], wide: ["30asec", "30ss", 128] }, POP = (k) => `https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-pop/r2023a/4326/${POPS[k][0]}/2025/GHS_POP_E2025_GLOBE_R2023A_4326_${POPS[k][1]}_V1_0.tif`;
const rest = () => new Promise((r) => setTimeout(r)), KY = 111.132, KX = (lat) => 111.32 * Math.cos(lat * Math.PI / 180);
async function range(url, from, len) { for (let i = 0; ; i++) try { const r = await fetch(url, { headers: { Range: `bytes=${from}-${from + len - 1}` } }); if (r.status !== 206) throw new Error("HTTP " + r.status); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i >= 2) throw e; await new Promise((k) => setTimeout(k, 400 * (i + 1))); } }
async function unzip(bytes, kind) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer()); }
async function pool(jobs, n = 6) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) await jobs[i++](); })); }

/* ---- PMTiles archive reader (version 3) ---- */
const varint = (b, p) => { let v = 0, m = 1, c; do { c = b[p.i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; };
function tileId(z, x, y) { let id = (4 ** z - 1) / 3; for (let s = 2 ** (z - 1); s >= 1; s /= 2) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; id += s * s * ((3 * rx) ^ ry); if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } [x, y] = [y, x]; } x &= s - 1; y &= s - 1; } return id; }
function directory(b) { const p = { i: 0 }, n = varint(b, p), e = Array.from({ length: n }, () => ({})); let id = 0; for (const x of e) x.id = id += varint(b, p); for (const x of e) x.run = varint(b, p); for (const x of e) x.len = varint(b, p); e.forEach((x, i) => { const v = varint(b, p); x.off = v === 0 && i ? e[i - 1].off + e[i - 1].len : v - 1; }); return e; }
const find = (dir, id) => { let a = 0, b = dir.length - 1, r = null; while (a <= b) { const m = (a + b) >> 1; if (dir[m].id <= id) { r = dir[m]; a = m + 1; } else b = m - 1; } return r; };
class Archive {
  constructor(url) { this.url = url; this.leaves = new Map(); }
  async open() { const b = await range(this.url, 0, 16384), d = new DataView(b.buffer), u = (o) => Number(d.getBigUint64(o, true)); if (b[7] !== 3) throw new Error("Unknown tile archive"); this.leaf = u(40); this.data = u(56); this.root = directory(await unzip(b.slice(u(8), u(8) + u(16)), "gzip")); return this; }
  async tile(z, x, y) { const id = tileId(z, x, y); let e = find(this.root, id); for (let k = 0; e && !e.run && k < 3; k++) { let l = this.leaves.get(e.off); if (!l) this.leaves.set(e.off, l = range(this.url, this.leaf + e.off, e.len).then((b) => unzip(b, "gzip")).then(directory)); e = find(await l, id); } if (!e || id >= e.id + e.run) return null; return unzip(await range(this.url, this.data + e.off, e.len), "gzip"); }
}
let release; const archives = {};
async function archive(theme) {
  release ||= fetch(TILES + "?list-type=2&prefix=tiles/&delimiter=/").then((r) => r.text()).then((t) => { const all = [...t.matchAll(/<Prefix>tiles\/([\d.-]+)\/<\/Prefix>/g)].map((m) => m[1]).sort(); if (!all.length) throw new Error("No map release found"); return all.pop(); }).catch((e) => { release = null; throw e; });
  const r = await release; return archives[theme] ||= new Archive(`${TILES}tiles/${r}/${theme}.pmtiles`).open().catch((e) => { delete archives[theme]; throw e; });
}

/* ---- Vector tile reader: only the layers and fields asked for ---- */
const td = new TextDecoder();
function layers(b, want, keys) {
  const p = { i: 0 }, out = {};
  const skip = (w) => { if (w === 0) varint(b, p); else if (w === 1) p.i += 8; else if (w === 2) { const n = varint(b, p); p.i += n; } else p.i += 4; };
  while (p.i < b.length) { const t = varint(b, p); if (t >> 3 !== 3) { skip(t & 7); continue; } const end = varint(b, p) + p.i; let name = "", ext = 4096; const ks = [], vs = [], fs = [];
    while (p.i < end) { const t = varint(b, p), f = t >> 3; if (f === 1 || f === 3) { const n = varint(b, p), s = td.decode(b.subarray(p.i, p.i + n)); p.i += n; if (f === 1) { name = s; if (!want.includes(s)) { p.i = end; break; } } else ks.push(s); } else if (f === 2 || f === 4) { const n = varint(b, p); (f === 2 ? fs : vs).push([p.i, p.i + n]); p.i += n; } else if (f === 5) ext = varint(b, p); else skip(t & 7); }
    p.i = end; if (!want.includes(name)) continue;
    const value = ([a, z]) => { const q = { i: a }; const t = varint(b, q), f = t >> 3, dv = new DataView(b.buffer, b.byteOffset); if (f === 1) { const n = varint(b, q); return td.decode(b.subarray(q.i, q.i + n)); } if (f === 2) return dv.getFloat32(q.i, true); if (f === 3) return dv.getFloat64(q.i, true); const v = varint(b, q); return f === 6 ? (v % 2 ? -(v + 1) / 2 : v / 2) : v; };
    out[name] = fs.map(([a, z]) => { const q = { i: a }, o = { type: 0, p: {}, rings: [] }; let tags;
      while (q.i < z) { const t = varint(b, q), f = t >> 3; if (f === 3) o.type = varint(b, q); else if (f === 2) { const e = varint(b, q) + q.i; tags = []; while (q.i < e) tags.push(varint(b, q)); } else if (f === 4) { const e = varint(b, q) + q.i; let x = 0, y = 0, r; while (q.i < e) { const c = varint(b, q), n = c >> 3; if ((c & 7) === 7) continue; if ((c & 7) === 1) o.rings.push(r = []); for (let k = 0; k < n; k++) { const u = varint(b, q), v = varint(b, q); x += u % 2 ? -(u + 1) / 2 : u / 2; y += v % 2 ? -(v + 1) / 2 : v / 2; r.push(x / ext, y / ext); } } } else { if ((t & 7) === 0) varint(b, q); else { const n = varint(b, q); q.i += n; } } }
      if (tags) for (let k = 0; k < tags.length; k += 2) if (keys.includes(ks[tags[k]])) o.p[ks[tags[k]]] = value(vs[tags[k + 1]]); return o; }); }
  return out;
}

/* ---- Tiles to local kilometres ---- */
const tx = (lon, z) => (lon + 180) / 360 * 2 ** z, ty = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
function cover(c, half, z, hole = 0) { const kx = KX(c.lat), out = [], n = 2 ** z; for (let x = Math.floor(tx(c.lon - half / kx, z)); x <= Math.floor(tx(c.lon + half / kx, z)); x++) for (let y = Math.floor(ty(c.lat + half / KY, z)); y <= Math.floor(ty(c.lat - half / KY, z)); y++) { const x0 = (x / n * 360 - 180 - c.lon) * kx, w = 360 / n * kx, y0 = (latOf(y, z) - c.lat) * KY, h = y0 - (latOf(y + 1, z) - c.lat) * KY; out.push({ z, x: ((x % n) + n) % n, y, x0, y0, w, h, d: Math.hypot(x0 + w / 2, y0 - h / 2) }); } return out.sort((a, b) => a.d - b.d); }

/* ---- Drawing the ground ---- */
const INK = { land: "#3a3530", water: "#111e2a", park: "#323129", road: "#5c544b", major: "#80715e", building: "#544e47" };
function sheet(size, span) { const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"); g.fillStyle = INK.land; g.fillRect(0, 0, size, size); g.k = size / span; g.lineJoin = "round"; return { c, g, size, span }; }
function trace(s, t, f) { const { g, size } = s, k = g.k, ox = size / 2 + t.x0 * k, oy = size / 2 - t.y0 * k, w = t.w * k, h = t.h * k; for (const r of f.rings) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(ox + r[i] * w, oy + r[i + 1] * h) : g.moveTo(ox + r[0] * w, oy + r[1] * h); if (f.type === 3) g.closePath(); } }
function clip(s, t) { const { g, size } = s, k = g.k; g.save(); g.beginPath(); g.rect(size / 2 + t.x0 * k - 0.5, size / 2 - t.y0 * k - 0.5, t.w * k + 1, t.h * k + 1); g.clip(); }
const wet = (p) => p.subtype !== "human_made" && !/swimming|wastewater|fountain/.test(p.class || "");
function drawBase(s, t, l) { const { g } = s; clip(s, t); g.fillStyle = INK.park; g.beginPath(); for (const f of l.land_use || []) if (f.type === 3 && /^(park|protected|golf|recreation)$/.test(f.p.subtype || "")) trace(s, t, f); g.fill("evenodd"); g.fillStyle = INK.water; for (const f of l.water || []) if (f.type === 3 && wet(f.p)) { g.beginPath(); trace(s, t, f); g.fill("evenodd"); } g.restore(); }
function drawRoads(s, t, l, w) { const { g } = s; clip(s, t); g.lineCap = "round"; for (const [re, ink, width] of [[/^(secondary|tertiary)$/, INK.road, w * 0.55], [/^primary$/, INK.road, w], [/^(motorway|trunk)$/, INK.major, w * 1.25]]) { if (width < 0.5) continue; g.strokeStyle = ink; g.lineWidth = width; g.beginPath(); for (const f of l.segment || []) if (f.type === 2 && re.test(f.p.class || "")) trace(s, t, f); g.stroke(); } g.restore(); }

/* ---- Buildings: each outline becomes one box along its longest wall ---- */
function boxes(t, feats, out, ctx) {
  for (const f of feats) { if (f.type !== 3 || f.p.is_underground || !f.rings[0] || f.rings[0].length < 8) continue; const r = f.rings[0], n = r.length / 2; let best = 0, ang = 0, area = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) { const dx = (r[i * 2] - r[j * 2]) * t.w, dy = -(r[i * 2 + 1] - r[j * 2 + 1]) * t.h, l = dx * dx + dy * dy; if (l > best) { best = l; ang = Math.atan2(dy, dx); } area += r[j * 2] * r[i * 2 + 1] - r[i * 2] * r[j * 2 + 1]; }
    area = Math.abs(area) / 2 * t.w * t.h * 1e6; if (area < 28) continue; const c = Math.cos(ang), s = Math.sin(ang); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let i = 0; i < n; i++) { const x = r[i * 2] * t.w, y = -r[i * 2 + 1] * t.h, u = x * c + y * s, v = -x * s + y * c; if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    const u = (a0 + a1) / 2, v = (b0 + b1) / 2, lx = u * c - v * s, ly = u * s + v * c; if (lx < 0 || lx >= t.w || ly > 0 || ly <= -t.h) continue; // drawn by the neighbouring tile
    const W = (a1 - a0) * 1e3, D = (b1 - b0) * 1e3, k = Math.sqrt(Math.min(1, Math.max(0.35, area / Math.max(W * D, 1)))), x = t.x0 + lx, y = t.y0 + ly; let h = +f.p.height, known = h > 1; if (!known) { const fl = +f.p.num_floors; known = fl > 0; h = known ? fl * 3.3 + 1 : (area > 1500 ? 14 : area > 300 ? 11 : 7.5) + ((x * 7919 + y * 104729) % 1 + 1) % 1 * 2.5; }
    const far = Math.hypot(x, y); if (far < 6.4 || (Math.abs(x * 5179 + y * 8387) % 1) > (far - 6.4) / 2.4) out.push([x * 1e3, y * 1e3, W * k, D * k, ((ang % Math.PI) + Math.PI) % Math.PI, Math.min(h, 560), known ? 1 : 0]);
  }
  if (ctx) { clip(ctx, t); ctx.g.fillStyle = INK.building; ctx.g.beginPath(); for (const f of feats) if (f.type === 3) trace(ctx, t, f); ctx.g.fill(); ctx.g.restore(); }
}
function pack(list) { const n = Math.min(list.length, 90000); if (list.length > n) list.sort((a, b) => b[2] * b[3] * b[5] - a[2] * a[3] * a[5]); const pos = new Int16Array(n * 2), dim = new Uint8Array(n * 4), u8 = (v) => Math.max(1, Math.min(255, Math.round(v))); for (let i = 0; i < n; i++) { const b = list[i]; pos[i * 2] = b[0]; pos[i * 2 + 1] = b[1]; dim[i * 4] = u8(Math.sqrt(b[2]) * 12); dim[i * 4 + 1] = u8(Math.sqrt(b[3]) * 12); dim[i * 4 + 2] = Math.floor(b[4] / Math.PI * 256) % 256; dim[i * 4 + 3] = u8(Math.sqrt(b[5]) * 10.7); } return { pos, dim, n }; }

/* ---- Population: a window of the global 3 arc-second grid, summed into 250 m squares ---- */
const tifs = {};
async function popHeader(POP) { // enough of a TIFF reader to find the tiles we need; handles plain TIFF and BigTIFF
  const b = await range(POP, 0, 65536), d = new DataView(b.buffer), kind = d.getUint16(2, true); if (kind !== 42 && kind !== 43) throw new Error("Unexpected population file");
  const big = kind === 43, u = (o, wide) => wide || big ? Number(d.getBigUint64(o, true)) : d.getUint32(o, true);
  const at = big ? u(8) : d.getUint32(4, true), n = big ? u(at) : d.getUint16(at, true), head = big ? 8 : 2, esz = big ? 20 : 12, voff = big ? 12 : 8, size = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8, 16: 8 }, t = {};
  for (let i = 0; i < n; i++) { const o = at + head + i * esz, id = d.getUint16(o, true), ty = d.getUint16(o + 2, true), c = big ? u(o + 4) : d.getUint32(o + 4, true), inl = (size[ty] || 8) * c <= (big ? 8 : 4), p = inl ? o + voff : u(o + voff);
    t[id] = { ty, c, p, big, v: ty === 3 ? inl && d.getUint16(p, true) : ty === 4 ? inl && d.getUint32(p, true) : ty === 12 && p + c * 8 <= b.length ? Array.from({ length: c }, (_, k) => d.getFloat64(p + k * 8, true)) : null }; }
  for (const id of [256, 322, 323, 259]) if (!t[id] || !t[id].v) throw new Error("Unexpected population file");
  return { w: t[256].v, tw: t[322].v, th: t[323].v, comp: t[259].v, pred: t[317] ? t[317].v : 1, off: t[324], len: t[325], sx: t[33550].v[0], sy: t[33550].v[1], x0: t[33922].v[3], y0: t[33922].v[4], bits: t[258].v || 64 };
}
async function people(c, kind = "fine") {
  const url = POP(kind); tifs[kind] ||= popHeader(url).catch((e) => { tifs[kind] = null; throw e; }); const H = await tifs[kind], N = 256, half = POPS[kind][2], cell = half * 2 / N, kx = KX(c.lat), out = new Float32Array(N * N); if (H.comp !== 8 && H.comp !== 32946 || H.pred > 1 && H.pred !== 3 && H.pred !== 2) throw new Error("Unexpected population file");
  const px = (lon) => (lon - H.x0) / H.sx, py = (lat) => (H.y0 - lat) / H.sy, across = Math.ceil(H.w / H.tw), a = Math.max(0, Math.floor(px(c.lon - half / kx) / H.tw)), b = Math.min(across - 1, Math.floor(px(c.lon + half / kx) / H.tw)), jobs = [];
  const nums = async (tag, i, n) => { const s = tag.ty === 16 ? 8 : 4, w = s === 8, d = new DataView((await range(url, tag.p + i * s, n * s)).buffer); return Array.from({ length: n }, (_, k) => s === 8 ? Number(d.getBigUint64(k * 8, true)) : d.getUint32(k * 4, true)); };
  for (let r = Math.floor(py(c.lat + half / KY) / H.th); r <= Math.floor(py(c.lat - half / KY) / H.th); r++) jobs.push(async () => { const n = b - a + 1, [off, len] = await Promise.all([nums(H.off, r * across + a, n), nums(H.len, r * across + a, n)]);
    await Promise.all(off.map(async (o, k) => { if (!len[k]) return; const raw = await unzip(await range(url, o, len[k]), "deflate"); if (H.pred !== 1) throw new Error("Unexpected population file"); const v = H.bits === 32 ? new Float32Array(raw.buffer) : new Float64Array(raw.buffer);
      for (let j = 0; j < H.th; j++) { const y = (H.y0 - (r * H.th + j + 0.5) * H.sy - c.lat) * KY, Y = Math.floor((y + half) / cell); if (Y < 0 || Y >= N) continue; for (let i = 0; i < H.tw; i++) { const q = v[j * H.tw + i]; if (!(q > 0)) continue; const X = Math.floor(((H.x0 + ((a + k) * H.tw + i + 0.5) * H.sx - c.lon) * kx + half) / cell); if (X >= 0 && X < N) out[Y * N + X] += q; } } })); });
  await pool(jobs, 4); return out;
}
// lighten built-up land on the wide sheet, using where people live
function settle(s, grid) { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), im = g.createImageData(256, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const o = ((255 - j) * 256 + i) * 4; im.data[o] = 150; im.data[o + 1] = 138; im.data[o + 2] = 124; im.data[o + 3] = Math.min(70, Math.sqrt(grid[j * 256 + i]) * 2.6); } g.putImageData(im, 0, 0); s.g.imageSmoothingEnabled = true; s.g.drawImage(c, 0, 0, s.size, s.size); }

/* ---- The wider map, from Natural Earth ---- */
let world; const b64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };
const json = (f) => fetch(DATA + f).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
// distances and directions stay true from the city, however far out the map goes
function project(c, lat, lon) { const R = 6371, d = Math.PI / 180, a = lat * d, b = c.lat * d, l = (lon - c.lon) * d, cosc = Math.sin(b) * Math.sin(a) + Math.cos(b) * Math.cos(a) * Math.cos(l), g = Math.acos(Math.max(-1, Math.min(1, cosc))), k = g < 1e-6 ? R : R * g / Math.sin(g); return [k * Math.cos(a) * Math.sin(l), k * (Math.cos(b) * Math.sin(a) - Math.sin(b) * Math.cos(a) * Math.cos(l))]; }
async function region(c, step) {
  world ||= Promise.all([json("world.json"), json("roads.json")]).then(([w, r]) => { for (const k in w) w[k] = { n: new Uint16Array(b64(w[k][0]).buffer), p: new Int16Array(b64(w[k][1]).buffer), u: 90 }; w.roads = { c: b64(r[0]), n: new Uint16Array(b64(r[1]).buffer), p: new Int16Array(b64(r[2]).buffer), u: 180 }; return w; }).catch((e) => { world = null; throw e; });
  const w = await world, sheets = [["region", sheet(2048, 3200)], ["mid", sheet(2048, 400)]], reach = 26;
  const lines = (o, each) => { let q = 0; o.n.forEach((n, i) => { let x = 0, y = 0, near = false; const at = q; for (let k = 0; k < n; k++, q += 2) { x += o.p[q]; y += o.p[q + 1]; if (!near && Math.abs(y / o.u - c.lat) < reach) { let d = Math.abs(x / o.u - c.lon) % 360; d = Math.min(d, 360 - d); near = d * Math.cos(c.lat * Math.PI / 180) < reach + 8; } } if (!near && !(o === w.land && n > 4000)) return; const P = new Float32Array(n * 2); x = y = 0; for (let k = 0; k < n; k++) { x += o.p[at + k * 2]; y += o.p[at + k * 2 + 1]; const v = project(c, y / o.u, x / o.u); P[k * 2] = v[0]; P[k * 2 + 1] = v[1]; } each(P, i); }); };
  const got = {}; for (const k of ["land", "lakes", "states", "borders", "roads"]) { got[k] = []; lines(w[k], (P, i) => got[k].push([P, k === "roads" ? w.roads.c[i] : 0])); await rest(); }
  for (const [name, s] of sheets) { const { g, size } = s, h = size / 2, big = name === "region";
    const path = (list, close) => { g.beginPath(); for (const [P] of list) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < P.length; i += 2) { const X = h + P[i] * g.k, Y = h - P[i + 1] * g.k; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } if (x1 < 0 || y1 < 0 || x0 > size || y0 > size) continue; for (let i = 0; i < P.length; i += 2) i ? g.lineTo(h + P[i] * g.k, h - P[i + 1] * g.k) : g.moveTo(h + P[0] * g.k, h - P[1] * g.k); if (close) g.closePath(); } };
    const stroke = (list, ink, width) => { g.strokeStyle = ink; g.lineWidth = width; path(list); g.stroke(); };
    g.fillStyle = INK.water; g.fillRect(0, 0, size, size); g.fillStyle = INK.land; path(got.land, true); g.fill("evenodd"); g.fillStyle = INK.water; path(got.lakes, true); g.fill("evenodd");
    stroke(got.states, "#5a5047", big ? 1.1 : 1.5); if (!big) stroke(got.roads.filter((r) => r[1]), "#665d53", 1.7); stroke(got.roads.filter((r) => !r[1]), big ? "#6a5f53" : "#8f7c68", big ? 1 : 2.8); stroke(got.borders, "#a08f7c", big ? 2 : 3); step(name, s.c); await rest(); }
}

/* ---- Places to search ---- */
let places; const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f.]/g, "").toLowerCase().replace(/\b(saint|sankt)\b/g, "st"), cc = (() => { try { const d = new Intl.DisplayNames(["en"], { type: "region" }); return (c) => { try { return c ? d.of(c) : ""; } catch { return c; } }; } catch { return (c) => c; } })();
function loadPlaces() { return places ||= fetch(DATA + "places.txt").then((r) => { if (!r.ok) throw new Error("places"); return r.text(); }).then((t) => t.split("\n").map((l) => { const [name, own, c, reg, la, lo, k] = l.split("|"); return { name, own, c, reg, lat: la / 1000, lon: lo / 1000, k: +k, f: fold(name) + (own ? "|" + fold(own) : "") }; })).catch((e) => { places = null; throw e; }); }
const STATES = "AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming".split(",").reduce((o, s) => (o[s.slice(0, 2)] = s.slice(3), o), {});
const where = (p) => p.c === "US" ? (STATES[p.reg] || p.reg) + ", United States" : [p.reg, cc(p.c)].filter(Boolean).join(", ");
const OLD = { bombay: "mumbai", calcutta: "kolkata", madras: "chennai", bangalore: "bengaluru", peking: "beijing", canton: "guangzhou", saigon: "ho chi minh", kiev: "kyiv", rangoon: "yangon", leningrad: "st petersburg", nyc: "new york", la: "los angeles", "washington dc": "washington", pyeongyang: "pyongyang" };
async function search(q) {
  const m = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/); if (m && Math.abs(m[1]) <= 75 && Math.abs(m[2]) <= 180) return [{ name: `${(+m[1]).toFixed(3)}, ${(+m[2]).toFixed(3)}`, lat: +m[1], lon: +m[2], sub: "Coordinates" }];
  let [head, ...tail] = fold(q).split(",").map((s) => s.trim()), P = await loadPlaces(); if (!head) return []; head = OLD[head] || head; const hit = [];
  for (const p of P) { const i = p.f.indexOf(head); if (i < 0) continue; const start = i === 0 || p.f[i - 1] === "|", word = start || /[\s'-]/.test(p.f[i - 1]); if (!word) continue; const e = p.f[i + head.length], sub = where(p); if (tail[0] && ![p.reg.toLowerCase(), p.c.toLowerCase(), ...fold(sub).split(", "), ...(p.c === "US" ? ["usa"] : p.c === "GB" ? ["uk", "england", "scotland", "wales"] : [])].some((s) => s.startsWith(tail[0]))) continue; hit.push([(start ? 2 : 0) + (start && (!e || e === "|") ? 1.2 : 0) + Math.log10(p.k + 1), p, sub]); }
  return hit.sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, p, sub], i, all) => ({ name: p.name, lat: p.lat, lon: p.lon, sub: /^(US|CA|AU)$/.test(p.c) || all.some((o) => o[1] !== p && o[1].c === p.c && o[1].name === p.name) ? sub : cc(p.c) }));
}
async function nameAt(lat, lon) { const P = await loadPlaces(), kx = KX(lat); let best = null, bd = 6; for (const p of P) { const d = Math.hypot((p.lon - lon) * kx, (p.lat - lat) * KY) - Math.log10(p.k + 1) * 0.5; if (d < bd) { bd = d; best = p; } } return { name: best ? best.name : `${lat.toFixed(3)}, ${lon.toFixed(3)}`, lat, lon }; }
// small towns around a place, in 12 degree squares; largest first: [name, x, y, people]
const cells = new Map();
function cell(a, b) { const k = a + "_" + ((b + 30) % 30); if (!cells.has(k)) cells.set(k, fetch(DATA + `towns/${k}.txt`).then((r) => r.ok ? r.text() : "").then((t) => t ? t.split("\n").map((l) => { const [name, la, lo, k] = l.split("|"); return { name, lat: la / 1000, lon: lo / 1000, k: +k, f: fold(name) }; }) : []).catch(() => { cells.delete(k); return []; })); return cells.get(k); }
async function around(c, km) { const dy = km / KY, dx = Math.min(24, km / KX(c.lat)), a0 = Math.floor((c.lat - dy + 90) / 12), a1 = Math.floor((c.lat + dy + 90) / 12), b0 = Math.floor((c.lon - dx + 180) / 12), b1 = Math.floor((c.lon + dx + 180) / 12), jobs = []; for (let a = Math.max(0, a0); a <= Math.min(14, a1); a++) for (let b = b0; b <= b1; b++) jobs.push(cell(a, b)); return (await Promise.all(jobs)).flat(); }
async function nearby(c) {
  const out = [], add = (p, k) => { const [x, y] = project(c, p.lat, p.lon), r = Math.hypot(x, y); if (r > 4 && r < 1600) out.push([p.name, x, y, k]); };
  for (const p of await loadPlaces()) { if (p.k < 100) break; add(p, p.k * 1000); } for (const p of await around(c, 220)) if (p.k < 99500 && Math.abs(p.lat - c.lat) < 2.2) add(p, p.k); return out.sort((a, b) => b[3] - a[3]);
}
async function findTown(c, q) { // towns near the city first, then anywhere on the map
  const m = q.match(/^\s*-?\d+(\.\d+)?\s*[, ]\s*-?\d+(\.\d+)?\s*$/), head = fold(q).split(",")[0].trim(); if (!head) return []; const out = (m ? [] : (await around(c, 350)).filter((p) => p.f.startsWith(head)).map((p) => ({ ...p, sub: "" })).slice(0, 40)).concat(await search(q));
  const seen = new Set(); return out.map((p) => { const [x, y] = project(c, p.lat, p.lon); return { ...p, x, y, r: Math.hypot(x, y) }; }).filter((p) => { const k = p.name + Math.round(p.x / 8) + "," + Math.round(p.y / 8); if (p.r > 1550 || seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.r - b.r).slice(0, 8);
}

/* ---- Loading a place. step(part) is called as each part arrives: near, far, buildings, people ---- */
const image = (b) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/webp;base64," + b; });
async function prepared(id, c, step) {
  const r = await fetch(`${DATA}cities/${id}.json`); if (!r.ok) throw new Error("HTTP " + r.status); const j = await r.json(), raw = b64(j.buildings), n = raw.length / 8, pos = new Int16Array(n * 2), dim = new Uint8Array(n * 4), dv = new DataView(raw.buffer);
  for (let i = 0; i < n; i++) { pos[i * 2] = dv.getInt16(i * 8, true); pos[i * 2 + 1] = dv.getInt16(i * 8 + 2, true); for (let k = 0; k < 4; k++) dim[i * 4 + k] = raw[i * 8 + 4 + k]; }
  const g = b64(j.pop), grid = Float32Array.from(g, (v) => (v / 255) ** 2 * j.popMax); step("people", grid); if (j.wide) step("wide", Float32Array.from(b64(j.wide), (v) => (v / 255) ** 2 * j.wideMax)); const [near, far] = await Promise.all([image(j.near), image(j.far)]); step("near", near); step("far", far); step("buildings", { pos, dim, n }); return { heights: 1 };
}
async function live(c, step, alive) {
  const near = sheet(2048, 14), far = sheet(2048, 64), list = [], errors = []; let grid = null, known = 0;
  const guard = (p, what) => p.catch((e) => { console.warn(what, e); errors.push(what); });
  const popJob = guard(people(c).then((g) => { grid = g; if (alive()) step("people", g); }), "people"), wideJob = guard(people(c, "wide").then((g) => alive() && step("wide", g)), "wide population");
  const base = await archive("base"), get = async (a, t, want, keys) => { const b = await a.tile(t.z, t.x, t.y); await rest(); return b && alive() ? layers(b, want, keys) : {}; };
  const nearRoads = [], tiles = async (a, ts, want, keys, fn, n) => { let bad = 0; await pool(ts.map((t) => async () => { if (!alive()) return; try { fn(t, await get(a, t, want, keys)); } catch (e) { bad++; console.warn(e); } }), n); if (bad > ts.length / 2) throw new Error("tiles missing"); };
  await tiles(base, cover(c, 7, 12), ["land_use", "water"], ["subtype", "class"], (t, l) => drawBase(near, t, l)); if (!alive()) return; step("near", near.c);
  const roads = guard((async () => { const a = await archive("transportation"); await tiles(a, cover(c, 7, 12), ["segment"], ["class"], (t, l) => nearRoads.push([t, l])); })(), "roads");
  const wideMap = guard((async () => { await tiles(base, cover(c, 32, 10), ["land_use", "water"], ["subtype", "class"], (t, l) => drawBase(far, t, l), 4); if (alive()) step("far", far.c); const a = await archive("transportation"); await tiles(a, cover(c, 32, 9), ["segment"], ["class"], (t, l) => drawRoads(far, t, l, 1.5), 3); })(), "wide map");
  const blds = guard((async () => { const a = await archive("buildings"), z14 = cover(c, 2.6, 14), inner = new Set(z14.map((t) => (t.x >> 1) + "/" + (t.y >> 1))), all = [];
    for (const k of inner) { const [x, y] = k.split("/").map(Number); for (const t of cover(c, 8, 14)) if (t.x >> 1 === x && t.y >> 1 === y) all.push(t); }
    const outer = cover(c, 8.5, 13).filter((t) => !inner.has(t.x + "/" + t.y)), keys = ["height", "num_floors", "is_underground"], add = (t, l) => boxes(t, l.building || [], list, near); let seen = 0;
    await tiles(a, all, ["building"], keys, (t, l) => { add(t, l); if (++seen % 5 === 0 && alive()) step("buildings", pack(list.slice())); }); known = list.length ? list.reduce((s, b) => s + b[6], 0) / list.length : 0; if (alive()) step("buildings", pack(list.slice())); await tiles(a, outer, ["building"], keys, add); if (alive()) step("buildings", pack(list)); })(), "buildings");
  await Promise.all([roads, blds]); if (!alive()) return; nearRoads.forEach(([t, l]) => drawRoads(near, t, l, 3)); step("near", near.c);
  await Promise.all([wideMap, popJob, wideJob]); if (!alive()) return; if (grid) settle(far, grid); step("far", far.c); return { heights: list.length ? known : 1, errors };
}
let token = 0;
async function load(c, step) { const my = ++token, alive = () => my === token, s = (k, v) => alive() && step(k, v); region(c, s).catch((e) => console.warn(e)); nearby(c).then((p) => s("places", p)).catch(() => {}); const r = c.id ? await prepared(c.id, c, s).catch((e) => { console.warn(e); return live(c, s, alive); }) : await live(c, s, alive); return alive() ? r : null; }
window.World = { load, search, nameAt, findTown, project, loadPlaces };
})();

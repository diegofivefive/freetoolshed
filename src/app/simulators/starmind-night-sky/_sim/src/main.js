'use strict';
// =====================================================================
//  Starmind Sky Simulator — single-file WebGL2 night-sky model
// =====================================================================
const D2R = Math.PI / 180, R2D = 180 / Math.PI, TAU = Math.PI * 2;
const RE = 6378.137, MU = 398600.4418, J2 = 1.08263e-3;
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const fmt = n => Math.round(n).toLocaleString('en-US');
const rev = x => ((x % 360) + 360) % 360;
function b64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- data
const STARS = (() => {
  const u = b64(STAR_B64), dv = new DataView(u.buffer), n = u.length / 6;
  const ra = new Float32Array(n), dec = new Float32Array(n), mag = new Float32Array(n), bv = new Float32Array(n), xyz = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = i * 6;
    ra[i] = dv.getUint16(o, true) / 65535 * 360; dec[i] = dv.getInt16(o + 2, true) / 32767 * 90;
    mag[i] = dv.getUint8(o + 4) / 30 - 1.6; bv[i] = dv.getInt8(o + 5) / 50;
    const a = ra[i] * D2R, d = dec[i] * D2R;
    xyz[i * 3] = Math.cos(d) * Math.cos(a); xyz[i * 3 + 1] = Math.cos(d) * Math.sin(a); xyz[i * 3 + 2] = Math.sin(d);
  }
  return { n, ra, dec, mag, bv, xyz };
})();
function decodeLines(s) {
  const u = b64(s), a = new Int16Array(u.buffer), out = []; let cur = [];
  for (let i = 0; i < a.length; i += 2) {
    if (a[i] === 32767) { if (cur.length > 1) out.push(cur); cur = []; }
    else cur.push([a[i] / 100, a[i + 1] / 100]);
  }
  return out;
}
const LAND = decodeLines(LAND_B64), BORDERS = decodeLines(BORDER_B64), STATES = decodeLines(STATE_B64);
const CONST = decodeLines(CONST_B64).map(line => line.map(([l, b]) => {
  const a = rev(l) * D2R, d = b * D2R; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}));

// ---------------------------------------------------------- astronomy
const jdOf = ms => ms / 86400000 + 2440587.5;
function gmstDeg(jd) { const d = jd - 2451545, T = d / 36525; return rev(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T * T * T / 38710000); }
function kepler(M, e) { let E = M + e * Math.sin(M) * (1 + e * Math.cos(M)); for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
function precession(jd) { // J2000 -> mean equator of date, row-major
  const T = (jd - 2451545) / 36525, as = D2R / 3600;
  const ze = (2306.2181 * T + 0.30188 * T * T) * as, z = (2306.2181 * T + 1.09468 * T * T) * as, th = (2004.3109 * T - 0.42665 * T * T) * as;
  const cz = Math.cos(ze), sz = Math.sin(ze), cZ = Math.cos(z), sZ = Math.sin(z), ct = Math.cos(th), st = Math.sin(th);
  return [cZ * ct * cz - sZ * sz, -cZ * ct * sz - sZ * cz, -cZ * st,
          sZ * ct * cz + cZ * sz, -sZ * ct * sz + cZ * cz, -sZ * st,
          st * cz, -st * sz, ct];
}
const PLANETS = { // Schlyter elements: N0,N1,i0,i1,w0,w1,a0,a1,e0,e1,M0,M1
  Mercury: [48.3313, 3.24587e-5, 7.0047, 5.00e-8, 29.1241, 1.01444e-5, 0.387098, 0, 0.205635, 5.59e-10, 168.6562, 4.0923344368],
  Venus: [76.6799, 2.46590e-5, 3.3946, 2.75e-8, 54.8910, 1.38374e-5, 0.723330, 0, 0.006773, -1.302e-9, 48.0052, 1.6021302244],
  Mars: [49.5574, 2.11081e-5, 1.8497, -1.78e-8, 286.5016, 2.92961e-5, 1.523688, 0, 0.093405, 2.516e-9, 18.6021, 0.5240207766],
  Jupiter: [100.4542, 2.76854e-5, 1.3030, -1.557e-7, 273.8777, 1.64505e-5, 5.20256, 0, 0.048498, 4.469e-9, 19.8950, 0.0830853001],
  Saturn: [113.6634, 2.38980e-5, 2.4886, -1.081e-7, 339.3939, 2.97661e-5, 9.55475, 0, 0.055546, -9.499e-9, 316.9670, 0.0334442282],
  Uranus: [74.0005, 1.3978e-5, 0.7733, 1.9e-8, 96.6612, 3.0565e-5, 19.18171, -1.55e-8, 0.047318, 7.45e-9, 142.5905, 0.011725806]
};
const PCOL = { Mercury: [1, .92, .82], Venus: [1, .98, .9], Mars: [1, .72, .52], Jupiter: [1, .95, .85], Saturn: [1, .9, .7], Uranus: [.8, .95, 1] };
function solarSystem(jd) {
  const d = jd - 2451543.5, ecl = (23.4393 - 3.563e-7 * d) * D2R, ce = Math.cos(ecl), se = Math.sin(ecl);
  const toEq = (x, y, z) => [x, y * ce - z * se, y * se + z * ce];
  const ws = (282.9404 + 4.70935e-5 * d) * D2R, es = 0.016709 - 1.151e-9 * d, Ms = rev(356.0470 + 0.9856002585 * d) * D2R;
  const Es = kepler(Ms, es), xv0 = Math.cos(Es) - es, yv0 = Math.sqrt(1 - es * es) * Math.sin(Es);
  const rs = Math.hypot(xv0, yv0), lons = Math.atan2(yv0, xv0) + ws;
  const xs = rs * Math.cos(lons), ys = rs * Math.sin(lons);
  const sunEq = toEq(xs, ys, 0);
  const out = { sun: { v: sunEq.map(c => c / rs), dist: rs }, planets: [] };
  const Mj = rev(19.8950 + 0.0830853001 * d), Msa = rev(316.9670 + 0.0334442282 * d);
  const sn = x => Math.sin(x * D2R), cs = x => Math.cos(x * D2R);
  for (const name in PLANETS) {
    const el = PLANETS[name];
    const N = (el[0] + el[1] * d) * D2R, i = (el[2] + el[3] * d) * D2R, w = (el[4] + el[5] * d) * D2R, a = el[6] + el[7] * d, e = el[8] + el[9] * d, M = rev(el[10] + el[11] * d) * D2R;
    const E = kepler(M, e), xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E), v = Math.atan2(yv, xv), r = Math.hypot(xv, yv);
    let xh = r * (Math.cos(N) * Math.cos(v + w) - Math.sin(N) * Math.sin(v + w) * Math.cos(i));
    let yh = r * (Math.sin(N) * Math.cos(v + w) + Math.cos(N) * Math.sin(v + w) * Math.cos(i));
    let zh = r * Math.sin(v + w) * Math.sin(i);
    if (name === 'Jupiter' || name === 'Saturn') {
      let lon = Math.atan2(yh, xh) * R2D, lat = Math.atan2(zh, Math.hypot(xh, yh)) * R2D;
      if (name === 'Jupiter') lon += -0.332 * sn(2 * Mj - 5 * Msa - 67.6) - 0.056 * sn(2 * Mj - 2 * Msa + 21) + 0.042 * sn(3 * Mj - 5 * Msa + 21) - 0.036 * sn(Mj - 2 * Msa) + 0.022 * cs(Mj - Msa) + 0.023 * sn(2 * Mj - 3 * Msa + 52) - 0.016 * sn(Mj - 5 * Msa - 69);
      else { lon += 0.812 * sn(2 * Mj - 5 * Msa - 67.6) - 0.229 * cs(2 * Mj - 4 * Msa - 2) + 0.119 * sn(Mj - 2 * Msa - 3) + 0.046 * sn(2 * Mj - 6 * Msa - 69) + 0.014 * sn(Mj - 3 * Msa + 32); lat += -0.020 * cs(2 * Mj - 4 * Msa - 2) + 0.018 * sn(2 * Mj - 6 * Msa - 49); }
      xh = r * cs(lat) * cs(lon); yh = r * cs(lat) * sn(lon); zh = r * sn(lat);
    }
    const xg = xh + xs, yg = yh + ys, zg = zh, R = Math.hypot(xg, yg, zg);
    const FV = Math.acos(clamp((r * r + R * R - rs * rs) / (2 * r * R), -1, 1)) * R2D, l5 = 5 * Math.log10(r * R);
    const mag = { Mercury: -0.36 + l5 + 0.027 * FV + 2.2e-13 * FV ** 6, Venus: -4.34 + l5 + 0.013 * FV + 4.2e-7 * FV ** 3, Mars: -1.51 + l5 + 0.016 * FV, Jupiter: -9.25 + l5 + 0.014 * FV, Saturn: -9.0 + l5 + 0.044 * FV, Uranus: -7.15 + l5 + 0.001 * FV }[name];
    const eq = toEq(xg, yg, zg);
    out.planets.push({ name, v: eq.map(c => c / R), mag, col: PCOL[name] });
  }
  // Moon
  const mN = rev(125.1228 - 0.0529538083 * d), mi = 5.1454, mw = rev(318.0634 + 0.1643573223 * d), ma = 60.2666, me = 0.0549, mM = rev(115.3654 + 13.0649929509 * d);
  const mE = kepler(mM * D2R, me), mxv = ma * (Math.cos(mE) - me), myv = ma * Math.sqrt(1 - me * me) * Math.sin(mE);
  const mv = Math.atan2(myv, mxv) * R2D; let mr = Math.hypot(mxv, myv);
  const Nr = mN * D2R, vw = (mv + mw) * D2R, ir = mi * D2R;
  const mxh = mr * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(ir));
  const myh = mr * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(ir));
  const mzh = mr * Math.sin(vw) * Math.sin(ir);
  let lon = rev(Math.atan2(myh, mxh) * R2D), lat = Math.atan2(mzh, Math.hypot(mxh, myh)) * R2D;
  const MsD = Ms * R2D, Ls = rev(MsD + ws * R2D), Lm = rev(mM + mw + mN), D = rev(Lm - Ls), F = rev(Lm - mN);
  lon += -1.274 * sn(mM - 2 * D) + 0.658 * sn(2 * D) - 0.186 * sn(MsD) - 0.059 * sn(2 * mM - 2 * D) - 0.057 * sn(mM - 2 * D + MsD) + 0.053 * sn(mM + 2 * D) + 0.046 * sn(2 * D - MsD) + 0.041 * sn(mM - MsD) - 0.035 * sn(D) - 0.031 * sn(mM + MsD) - 0.015 * sn(2 * F - 2 * D) + 0.011 * sn(mM - 4 * D);
  lat += -0.173 * sn(F - 2 * D) - 0.055 * sn(mM - F - 2 * D) - 0.046 * sn(mM + F - 2 * D) + 0.033 * sn(F + 2 * D) + 0.017 * sn(2 * mM + F);
  mr += -0.58 * cs(mM - 2 * D) - 0.46 * cs(2 * D);
  const rk = mr * 6378.14;
  out.moon = toEq(rk * cs(lat) * cs(lon), rk * cs(lat) * sn(lon), rk * sn(lat)); // km, geocentric equatorial of date
  return out;
}

// ------------------------------------------------- Starmind constellation
const SHELLS = [
  { id: 'A', type: 'inc', alt: 575, inc: 30 },
  { id: 'B', type: 'sso', alt: 590 },
  { id: 'C', type: 'inc', alt: 750, inc: 30 },
  { id: 'D', type: 'sso', alt: 790 },
  { id: 'E', type: 'inc', alt: 953, inc: 30 },
  { id: 'F', type: 'sso', alt: 977 },
];
const SUB = 10, NL = SHELLS.length * SUB, TOTAL = 1000000;
const EPOCH = Date.UTC(2026, 0, 1);
const SSO_RATE = TAU / (365.2422 * 86400);
const LAYERS = [];
SHELLS.forEach((s, si) => {
  s.on = true;
  for (let k = 0; k < SUB; k++) {
    const alt = s.alt - 22.5 + 5 * k, a = RE + alt, n = Math.sqrt(MU / (a * a * a));
    const f = -1.5 * n * J2 * (RE / a) ** 2;
    let inc = s.inc * D2R;
    if (s.type === 'sso') inc = Math.acos(SSO_RATE / f);
    s.incDeg = s.type === 'sso' ? (s.incDeg || 0) + inc * R2D / SUB : s.inc;
    LAYERS.push({ shell: si, alt, a, n, inc, si: Math.sin(inc), ci: Math.cos(inc), odot: f * Math.cos(inc) });
  }
});
const sat = { L: new Uint8Array(TOTAL), U: new Float32Array(TOTAL), O: new Float32Array(TOTAL), shellCount: new Array(6).fill(0) };
const cfg = { ssoFrac: 0.5, fill: 'even', spread: 15 };
function buildConstellation() {
  const rnd = mulberry32(20261125);
  const nSso = Math.round(TOTAL * cfg.ssoFrac), nInc = TOTAL - nSso;
  const perShell = SHELLS.map((s, i) => {
    const tot = s.type === 'sso' ? nSso : nInc, idx = SHELLS.filter(x => x.type === s.type).indexOf(s);
    return Math.floor(tot / 3) + (idx < tot % 3 ? 1 : 0);
  });
  const L0 = rev(280.460 + 0.9856474 * (jdOf(EPOCH) - 2451545)) * D2R; // mean Sun RA at epoch
  const lists = SHELLS.map(() => []);
  const tmpL = new Uint8Array(TOTAL), tmpU = new Float32Array(TOTAL), tmpO = new Float32Array(TOTAL);
  let w = 0;
  SHELLS.forEach((s, si) => {
    const C = perShell[si];
    for (let k = 0; k < SUB; k++) {
      const Li = si * SUB + k, n = Math.floor(C / SUB) + (k < C % SUB ? 1 : 0);
      if (s.type === 'inc') {
        const P = 60, S = Math.ceil(n / P), off = k * 0.618 * TAU / P;
        for (let j = 0; j < n; j++) {
          const p = j % P, q = Math.floor(j / P);
          tmpL[w] = Li; tmpO[w] = (TAU * p / P + off + (rnd() - .5) * 0.2 * TAU / P);
          tmpU[w] = (TAU * q / S + TAU * 7 * p / (P * S) + (rnd() - .5) * 0.5 * TAU / S);
          lists[si].push(w); w++;
        }
      } else {
        const P = 16, half = Math.ceil(n / 2), spread = cfg.spread * D2R;
        for (let j = 0; j < n; j++) {
          const side = j < half ? 0 : 1, jj = side ? j - half : j, ns = side ? n - half : half;
          const p = jj % P, S = Math.ceil(ns / P), q = Math.floor(jj / P);
          const nodeOff = spread * ((p + 0.5) / P * 2 - 1) + (rnd() - .5) * spread / P + (k - 4.5) * 0.002;
          tmpL[w] = Li; tmpO[w] = L0 + (side ? -Math.PI / 2 : Math.PI / 2) + nodeOff;
          tmpU[w] = TAU * q / S + TAU * 3 * p / (P * S) + (rnd() - .5) * 0.4 * TAU / S + side * 0.37;
          lists[si].push(w); w++;
        }
      }
    }
  });
  for (const l of lists) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = l[i]; l[i] = l[j]; l[j] = t; }
  let order;
  if (cfg.fill === 'low') {
    const byAlt = SHELLS.map((s, i) => i).sort((a, b) => SHELLS[a].alt - SHELLS[b].alt);
    order = [].concat(...byAlt.map(i => lists[i]));
  } else {
    order = new Uint32Array(TOTAL); for (let i = 0; i < TOTAL; i++) order[i] = i;
    for (let i = TOTAL - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  }
  for (let i = 0; i < TOTAL; i++) { const o = order[i]; sat.L[i] = tmpL[o]; sat.U[i] = tmpU[o]; sat.O[i] = tmpO[o]; }
  sat.shellCount = perShell;
  if (gl) uploadSats();
}

// --------------------------------------------------- deployment timeline
const ANCHORS = [[2027.0, 0], [2027.3, 2], [2027.9, 40], [2028.5, 600], [2029.0, 2000], [2030.0, 6500], [2031.0, 14000], [2032.0, 25000], [2033.0, 41000], [2034.0, 62000], [2035.0, 84000], [2035.9, 100000], [2036.9, 190000], [2037.9, 330000], [2038.9, 520000], [2039.9, 760000], [2040.9, 1000000]];
const mono = (() => { // Fritsch–Carlson monotone cubic
  const x = ANCHORS.map(a => a[0]), y = ANCHORS.map(a => a[1]), n = x.length, dx = [], m = [], s = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = x[i + 1] - x[i]; s[i] = (y[i + 1] - y[i]) / dx[i]; }
  m[0] = s[0]; m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / s[i - 1] + (dx[i] + 2 * dx[i - 1]) / s[i]);
  return t => {
    if (t <= x[0]) return 0; if (t >= x[n - 1]) return y[n - 1];
    let i = 0; while (t > x[i + 1]) i++;
    const h = dx[i], u = (t - x[i]) / h, u2 = u * u, u3 = u2 * u;
    return Math.max(0, (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * y[i + 1] + (u3 - u2) * h * m[i + 1]);
  };
})();
const yearOf = ms => { const y = new Date(ms).getUTCFullYear(), a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1); return y + (ms - a) / (b - a); };
const msOfYear = yf => { const y = Math.floor(yf), a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1); return a + (yf - y) * (b - a); };
const deployedAt = ms => Math.round(mono(yearOf(ms)));

// -------------------------------------------------------------- presets
const SCENES = { prairie: 'Prairie farmstead', forest: 'Forest clearing', suburb: 'Suburban street', city: 'City skyline', mountains: 'Mountain ridges', desert: 'Desert mesas', ocean: 'Open ocean (flat horizon)' };
const PRESETS = [
  { name: 'Merritt Reservoir, Nebraska Sandhills (dark sky)', lat: 42.63, lon: -100.88, tz: -6, bortle: 2, scene: 'prairie' },
  { name: 'Lincoln, Nebraska (suburbs)', lat: 40.81, lon: -96.70, tz: -6, bortle: 6, scene: 'suburb' },
  { name: 'Omaha, Nebraska (downtown)', lat: 41.26, lon: -95.94, tz: -6, bortle: 8, scene: 'city' },
  { name: 'Rocky Mountain NP, Colorado', lat: 40.34, lon: -105.68, tz: -7, bortle: 2, scene: 'mountains' },
  { name: 'New York City', lat: 40.71, lon: -74.01, tz: -5, bortle: 9, scene: 'city' },
  { name: 'Mauna Kea, Hawaiʻi', lat: 19.82, lon: -155.47, tz: -10, bortle: 1, scene: 'mountains' },
  { name: 'Atacama Desert, Chile', lat: -24.63, lon: -70.40, tz: -4, bortle: 1, scene: 'desert' },
  { name: 'Mid-Pacific Ocean (equator)', lat: 0.5, lon: -150, tz: -10, bortle: 1, scene: 'ocean' },
  { name: 'London, UK', lat: 51.51, lon: -0.13, tz: 0, bortle: 9, scene: 'city' },
  { name: 'Tromsø, Norway (69.6° N)', lat: 69.65, lon: 18.96, tz: 1, bortle: 3, scene: 'mountains' },
  { name: 'Outback, Australia', lat: -25.3, lon: 131.0, tz: 9.5, bortle: 1, scene: 'desert' },
];
const BORTLE = [
  [22.0, 'Excellent dark site: zodiacal light, Milky Way casts shadows'],
  [21.9, 'Truly dark rural site: Milky Way highly structured'],
  [21.6, 'Rural sky: some glow on the horizon'],
  [21.0, 'Rural/suburban transition: glow domes over towns'],
  [20.3, 'Suburban sky: Milky Way washed out near the horizon'],
  [19.5, 'Bright suburban: Milky Way only overhead, faintly'],
  [18.8, 'Suburban/urban transition: whole sky greyish'],
  [18.2, 'City sky: only bright constellations'],
  [17.5, 'Inner city: only the brightest stars and planets'],
];
const ZETA_ISS = 960;
const BRIGHT = {
  iss: { zeta: 960, desc: 'Each satellite reflects as much light as the entire ISS (standard magnitude −1.3). This is the bright end: the ISS has several times Starmind’s surface area.' },
  issmat: { zeta: 330, desc: 'ISS-like surfaces (~22% reflectivity) on SpaceX’s 1,500 m² updated cross-section.' },
  research: { zeta: 160, desc: 'SpaceX’s ~800 m² cross-section × 20% albedo, the baseline astronomers use.' },
  dark: { zeta: 50, desc: 'What-if: dark coatings and edge-on panels, like Starlink’s brightness mitigations.' },
  custom: { zeta: 960, desc: 'Custom brightness set with the slider.' },
};

// ---------------------------------------------------------------- state
const S = {
  lat: 42.63, lon: -100.88, tz: -6, place: PRESETS[0].name, bortle: 2, scene: 'prairie',
  simMs: 0, playing: true, speed: 1,
  mode: 'timeline', manualN: 1000000, N: 0, bright: 'issmat', zeta: 330, tint: false, trails: false,
  labels: true, constel: false,
  cam: { az: 200, alt: 22, fov: 80, proj: 'normal' },
  selected: -1,
};

// ======================================================= horizon scenes
const HW = 8192;
let HOR = null;
function genHorizon(scene, seed) {
  const near = new Float32Array(HW), far = new Float32Array(HW), type = new Float32Array(HW), sd = new Float32Array(HW), lights = [];
  const rnd = mulberry32(seed);
  const K = 512, tab = Array.from({ length: K }, () => rnd());
  const tv = (i, per) => tab[(((i % per) + per) % per) % K];
  const vnP = (x, per) => { const i = Math.floor(x), f = x - i, a = tv(i, per), b = tv(i + 1, per); const t = f * f * (3 - 2 * f); return a + (b - a) * t; };
  const vn = x => vnP(x, K);
  const fbm = (az, sc, oct) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < oct; o++) { const per = Math.max(1, Math.round(64 * sc * f)); s += a * vnP(((az % 360) + 360) % 360 / 360 * per + o * 0.0, per); a *= 0.5; f *= 2; } return s; };
  const az = i => i / HW * 360;
  const place = (c, hw, fn, layer = near, t = 1, s = 0) => {
    const i0 = Math.floor((c - hw) / 360 * HW), i1 = Math.ceil((c + hw) / 360 * HW);
    for (let i = i0; i <= i1; i++) {
      const j = ((i % HW) + HW) % HW, dx = (i / HW * 360 - c) / hw;
      if (dx < -1 || dx > 1) continue;
      const h = fn(dx, j); if (h > layer[j]) { layer[j] = h; if (layer === near) { type[j] = t; sd[j] = s; } }
    }
  };
  const conifer = (c, h, w) => place(c, w, (dx, j) => { const a = 1 - Math.abs(dx); return h * (0.04 + 0.96 * Math.pow(a, 1.05)) * (1 + 0.09 * Math.sin(j * 2.3 + c)) + (Math.abs(dx) < 0.12 ? 0.12 * h : 0); });
  const decid = (c, h, w) => place(c, w, (dx, j) => { const crown = 0.55 * h + 0.45 * h * Math.sqrt(Math.max(0, 1 - dx * dx)) * (0.85 + 0.25 * vn(j * 0.37)); return Math.abs(dx) < 0.1 || crown > 0.6 * h ? crown : 0; });
  const box = (c, h, w, roof = 0, t = 1, s = 0) => place(c, w, dx => h + roof * (1 - Math.abs(dx)), near, t, s);
  const pole = (c, h, w) => place(c, w, () => h);
  const P = rnd;
  switch (scene) {
    case 'prairie': {
      for (let i = 0; i < HW; i++) { far[i] = 0.35 + 0.55 * fbm(az(i), 1, 4); near[i] = 0.22 + 0.12 * fbm(az(i) + 90, 3, 3); }
      for (let a = 228; a < 300; a += 0.6 + P() * 0.7) (P() < 0.35 ? conifer : decid)(a, 1.6 + P() * 1.6, 0.6 + P() * 0.6);
      box(322, 0.9, 1.4, 0.45); box(326.5, 0.75, 1.1, 0.35); box(331.5, 1.15, 2.2, 0.75);
      place(336, 0.28, dx => 2.3 + 0.28 * Math.sqrt(1 - dx * dx)); place(337, 0.22, dx => 1.9 + 0.22 * Math.sqrt(1 - dx * dx));
      for (let a = 312; a < 345; a += 1 + P() * 2) decid(a, 2.2 + P() * 1.8, 0.8 + P() * 0.8);
      pole(318, 2.6, 0.05); lights.push({ az: 318, alt: 2.6, col: [1, .62, .25], size: 4.5, blink: 0 });
      decid(141, 7.5, 3.8); decid(146, 5.2, 2.4);
      pole(97, 3.1, 0.06); place(97, 0.55, (dx, j) => 3.1 + 0.55 * Math.sqrt(Math.max(0, 1 - dx * dx)) * (0.8 + 0.2 * Math.sin(j * 3)));
      place(97.5, 0.6, dx => 3.25 - Math.abs(dx) * 0.1);
      box(171, 0.55, 0.28, 0, 1); box(171.5, 0.75, 0.12, 0, 1);
      pole(38, 1.6, 0.03); place(38, 0.12, dx => 1.6 * (1 - Math.abs(dx)) + 0.1);
      lights.push({ az: 38, alt: 1.65, col: [1, .1, .05], size: 3.5, blink: 1 });
      lights.push({ az: 171.5, alt: 0.8, col: [1, .1, .05], size: 2.5, blink: 2 });
      for (let a = 0; a < 80; a += 2.2) pole(a, 0.55 + 0.05 * P(), 0.04);
      break;
    }
    case 'forest': {
      for (let i = 0; i < HW; i++) far[i] = 1.0 + 2.2 * fbm(az(i), 1, 4);
      for (let a = 0; a < 360; a += 0.35 + P() * 0.5) {
        const inGap = a > 140 && a < 250, dist = inGap ? 0.25 : 1;
        conifer(a, (inGap ? 2.2 + P() * 1.6 : 6 + P() * 9) * (dist === 1 ? 1 : 1), inGap ? 0.4 + P() * 0.3 : 1.1 + P() * 1.6);
      }
      break;
    }
    case 'suburb': {
      for (let i = 0; i < HW; i++) far[i] = 0.4 + 0.3 * fbm(az(i), 2, 3);
      for (let a = 0; a < 360; a += 4 + P() * 6) { const w = 2 + P() * 3, h = 1.2 + P() * 1.5; box(a, h, w, h * 0.55, 2, Math.floor(P() * 1000)); }
      for (let a = 0; a < 360; a += 3 + P() * 9) decid(a, 3.5 + P() * 6, 1.5 + P() * 2.5);
      for (let a = 0; a < 360; a += 25 + P() * 30) { pole(a, 3.8, 0.06); lights.push({ az: a, alt: 3.8, col: [1, .78, .45], size: 5, blink: 0 }); }
      break;
    }
    case 'city': {
      for (let i = 0; i < HW; i++) far[i] = 1.0 + 3.0 * fbm(az(i), 2, 3) + 2.5 * Math.max(0, Math.cos((az(i) - 300) * D2R)) ** 3;
      let a = 0;
      while (a < 360) {
        const down = Math.max(0, Math.cos((a - 300) * D2R)) ** 2;
        const w = 0.8 + P() * 2.6, h = 2.5 + P() * 5 + down * (4 + P() * 14);
        const roof = P() < 0.15 ? h * 0.15 : 0;
        box(a + w, h, w, roof, 2, Math.floor(P() * 1000));
        if (h > 9 && P() < 0.5) { pole(a + w, h + 1.6, 0.05); lights.push({ az: a + w, alt: h + 1.6, col: [1, .08, .04], size: 4, blink: 1 + Math.floor(P() * 3) }); }
        a += w * 2 + P() * 0.4;
      }
      break;
    }
    case 'mountains': {
      for (let i = 0; i < HW; i++) { const x = az(i); far[i] = 3 + 9 * Math.pow(fbm(x, 1.2, 6), 1.6) * 1.6; near[i] = 0.8 + 5.5 * Math.pow(fbm(x + 37, 2.2, 6), 2.2) * 1.4; }
      for (let a = 0; a < 360; a += 1.5 + P() * 6) if (P() < 0.6) conifer(a, near[Math.floor(a / 360 * HW) % HW] + 1.5 + P() * 3, 0.3 + P() * 0.4);
      break;
    }
    case 'desert': {
      for (let i = 0; i < HW; i++) { const x = az(i); const m = fbm(x, 0.8, 3); far[i] = 0.5 + (m > 0.55 ? 2.8 + 0.4 * fbm(x, 6, 2) : m > 0.48 ? (m - 0.48) / 0.07 * 2.8 : 0.3 * m); near[i] = 0.15 + 0.1 * fbm(x, 5, 3); }
      for (let a = 0; a < 360; a += 2 + P() * 10) {
        const h = 0.6 + P() * 3.5, w = 0.08 + h * 0.05;
        place(a, w, dx => h + w * 0.6 * Math.sqrt(Math.max(0, 1 - dx * dx)));
        if (P() < 0.7) { const side = P() < 0.5 ? -1 : 1, ah = h * (0.45 + P() * 0.3); place(a + side * w * 3, w * 0.8, dx => ah + w * 0.5 * Math.sqrt(Math.max(0, 1 - dx * dx))); place(a + side * w * 1.8, w * 1.4, dx => h * 0.4); }
        place(a + 2, 0.4 + P() * 0.4, (dx, j) => (0.25 + 0.2 * vn(j * 0.5)) * Math.sqrt(Math.max(0, 1 - dx * dx)));
      }
      break;
    }
    case 'ocean': default: {
      for (let i = 0; i < HW; i++) { near[i] = 0.0; far[i] = 0.0; }
      type.fill(3);
    }
  }
  const tex = new Float32Array(HW * 4);
  for (let i = 0; i < HW; i++) { tex[i * 4] = near[i]; tex[i * 4 + 1] = far[i]; tex[i * 4 + 2] = type[i]; tex[i * 4 + 3] = sd[i]; }
  return { near, far, type, tex, lights };
}
function horTopJS(d) { // d: ENU unit
  let az = Math.atan2(d[0], d[1]) / TAU; az -= Math.floor(az);
  const i = Math.floor(az * HW) % HW; return Math.max(HOR.near[i], HOR.far[i]);
}

// =============================================================== WebGL
const canvas = $('gl'), ov = $('ov'), ctx = ov.getContext('2d');
let gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
if (!gl) { const e = $('err'); e.style.display = 'flex'; e.innerHTML = '<div>This simulator needs WebGL 2. Please open it in a current version of Chrome, Edge, Firefox or Safari.</div>'; throw new Error('no webgl2'); }

const COMMON = `
precision highp float; precision highp int;
uniform vec3 uCamF,uCamR,uCamU; uniform int uProj; uniform float uTanH,uAspect,uThMax;
uniform sampler2D uHor;
const float PI=3.141592653589793;
vec4 projDir(vec3 d){
  float x=dot(d,uCamR),y=dot(d,uCamU),z=dot(d,uCamF);
  if(uProj==0){ if(z<1e-4) return vec4(0.,0.,2.,1.); return vec4(x/(z*uTanH*uAspect),y/(z*uTanH),0.,1.); }
  float th=acos(clamp(z,-1.,1.)); float s=length(vec2(x,y)); vec2 dr=s>1e-7?vec2(x,y)/s:vec2(0.); float rr=th/uThMax;
  if(th>3.13) return vec4(0.,0.,2.,1.);
  return vec4(dr.x*rr/uAspect,dr.y*rr,0.,1.);
}
vec3 dirFromNdc(vec2 n, out bool ok){
  ok=true;
  if(uProj==0) return normalize(uCamF+n.x*uTanH*uAspect*uCamR+n.y*uTanH*uCamU);
  vec2 p=vec2(n.x*uAspect,n.y); float rho=length(p); float th=rho*uThMax; if(th>PI){ok=false;return vec3(0.,0.,1.);}
  vec2 dr=rho>1e-7?p/rho:vec2(0.); return normalize(cos(th)*uCamF+sin(th)*(dr.x*uCamR+dr.y*uCamU));
}
vec4 horAt(vec3 d){ float az=atan(d.x,d.y); return texture(uHor,vec2(fract(az/(2.*PI)),.5)); }
float horTop(vec3 d){ vec4 h=horAt(d); return max(h.r,h.g); }
float airmass(float altDeg){ float a=max(altDeg,0.); return min(1./(sin(radians(a))+0.50572*pow(a+6.07995,-1.6364)),40.); }
vec2 magPt(float dm){ float I=clamp((dm+0.6)/2.4,0.,1.); I*=I; float sz=1.1+0.36*pow(max(dm,0.),1.15); return vec2(sz,I); }
`;
const VS_FULL = `#version 300 es
out vec2 vNdc; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.; vNdc=p; gl_Position=vec4(p,0.,1.); }`;

const FS_SKY = `#version 300 es
${COMMON}
in vec2 vNdc; out vec4 o;
uniform vec3 uSunDir,uMoonDir; uniform float uSunAlt,uMoonAmt,uLP,uMW,uTime; uniform mat3 uGal;
float h13(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vnoise(p);p*=2.03;a*=.5;}return s;}
float h12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec3 skyCol(vec3 d){
  float h=max(d.z,0.), ih=1.-h;
  vec2 dh=normalize(d.xy+vec2(1e-6)), sh=normalize(uSunDir.xy+vec2(1e-6)); float azc=dot(dh,sh);
  float cs=dot(d,uSunDir);
  vec3 col=vec3(0.010,0.014,0.030)*(1.+1.6*pow(ih,4.));
  col+=uLP*vec3(0.95,0.70,0.48)*(0.012+0.10*pow(ih,3.))+uLP*uLP*vec3(0.10,0.085,0.075)*(0.5+0.5*pow(ih,2.));
  float t=clamp((uSunAlt+18.)/18.,0.,1.), I=pow(t,2.6);
  float gs=pow(max(azc,0.),2.)*0.75+0.25*pow(max(cs,0.),6.);
  vec3 zen=mix(vec3(0.02,0.04,0.10),vec3(0.16,0.30,0.58),t);
  vec3 band=exp(-h*mix(7.,3.5,t))*(vec3(1.0,0.42,0.12)*gs*1.2+vec3(0.30,0.30,0.52)*(1.-gs)*0.55);
  col+=I*(zen*(0.45+0.55*h)+band);
  float day=smoothstep(-3.,6.,uSunAlt);
  vec3 dayc=mix(vec3(0.62,0.76,0.92),vec3(0.22,0.45,0.85),sqrt(h))+vec3(1.,.9,.7)*pow(max(cs,0.),40.)*0.6;
  col=mix(col,dayc,day);
  col+=vec3(2.,1.8,1.5)*smoothstep(0.99995,0.99999,cs)*step(-1.,uSunAlt);
  float mc=max(dot(d,uMoonDir),0.);
  col+=uMoonAmt*(vec3(0.030,0.048,0.090)*(0.55+0.45*ih)+vec3(0.22,0.23,0.25)*pow(mc,400.)+vec3(0.05,0.055,0.06)*pow(mc,25.))+sqrt(uMoonAmt)*vec3(0.09,0.10,0.12)*pow(mc,900.);
  if(uMW>0.){
    vec3 g=uGal*d; float b=asin(clamp(g.z,-1.,1.)); float l=atan(g.y,g.x);
    float lf=0.35+0.65*pow(0.5+0.5*cos(l),1.6);
    float n1=fbm(g*7.),n2=fbm(g*22.+3.);
    float band2=exp(-pow(b/0.16,2.))*lf*(0.45+0.8*n1)+0.9*exp(-pow(b/0.22,2.)-pow(l/0.55,2.));
    float rift=1.-0.8*exp(-pow((b-0.015)/0.04,2.))*smoothstep(-0.7,-0.3,l)*(1.-smoothstep(1.2,1.6,l))*(0.6+0.6*n2);
    float mw=band2*rift*(0.7+0.5*n2)*smoothstep(-0.02,0.15,d.z);
    col+=vec3(0.55,0.58,0.70)*mw*0.050*uMW;
  }
  return col;
}
void main(){
  bool ok; vec3 d=dirFromNdc(vNdc,ok); if(!ok){o=vec4(0.,0.,0.,1.);return;}
  float alt=degrees(asin(clamp(d.z,-1.,1.)));
  vec4 hz=horAt(d);
  float az=atan(d.x,d.y); int ti=int(fract(az/(2.*PI))*8192.)%8192; vec4 hk=texelFetch(uHor,ivec2(ti,0),0);
  vec3 col;
  vec3 hd=normalize(vec3(d.xy,0.05));
  vec3 hcol=skyCol(hd);
  if(alt<hz.r){
    col=hcol*0.10+vec3(0.003,0.0035,0.005);
    if(hk.b>1.5&&hk.b<2.5){
      vec2 cell=vec2(degrees(az)*3.4+hk.a*1.7,alt*4.6); vec2 f=fract(cell); vec2 id=floor(cell);
      float on=step(0.80-0.25*uLP,h12(id+hk.a));
      float win=step(.28,f.x)*step(f.x,.72)*step(.30,f.y)*step(f.y,.72)*step(alt,hz.r-0.35)*step(0.25,alt);
      vec3 wc=mix(vec3(1.,.78,.45),vec3(.75,.85,1.),step(.6,h12(id*1.7+3.)));
      col+=wc*on*win*(0.10+0.25*uLP);
    }
    if(hk.b>2.5){ // ocean
      vec3 r=vec3(d.xy,-d.z); col=skyCol(normalize(r))*0.22+vec3(0.002,0.003,0.005);
      float g=pow(max(dot(normalize(vec3(r.xy,r.z)),uMoonDir),0.),60.)*uMoonAmt; col+=vec3(.5,.52,.55)*g*(0.4+0.6*h12(floor(vNdc*vec2(300.,900.)+uTime*3.)));
    }
  } else if(alt<hz.g){
    col=mix(hcol,hcol*0.1+vec3(0.003,0.0035,0.005),0.62);
  } else col=skyCol(d);
  col+=(h12(gl_FragCoord.xy+fract(uTime))-.5)/255.;
  o=vec4(col,1.);
}`;

const FS_PT = `#version 300 es
precision highp float;
in vec3 vC; in float vI; out vec4 o;
void main(){ if(vI<=0.)discard; vec2 p=gl_PointCoord*2.-1.; float r2=dot(p,p); if(r2>1.)discard;
  float k=exp(-r2*4.2)+0.22*exp(-r2*1.3)*(1.-r2); o=vec4(vC*vI*k,1.); }`;

const VS_STAR = `#version 300 es
${COMMON}
in vec3 aDir; in vec2 aMB;
uniform mat3 uM; uniform float uNelm,uK,uPx,uMaxPt;
out vec3 vC; out float vI;
vec3 bvRGB(float bv){ vec3 c=mix(vec3(.70,.80,1.),vec3(1.),smoothstep(-.3,.35,bv)); return mix(c,vec3(1.,.76,.52),smoothstep(.55,1.7,bv)); }
void main(){
  vI=0.; gl_PointSize=1.; vC=vec3(0.);
  vec3 d=uM*aDir; gl_Position=vec4(0.,0.,2.,1.);
  if(d.z<-0.005) return;
  float alt=degrees(asin(d.z)); if(alt<horTop(d)) return;
  float m=aMB.x+uK*airmass(alt); float dm=uNelm-m; if(dm<-0.6) return;
  vec2 p=magPt(dm); gl_Position=projDir(d); gl_PointSize=min(p.x*uPx,uMaxPt); vI=p.y;
  vC=mix(vec3(1.),bvRGB(aMB.y),0.55)*mix(vec3(1.,.72,.5),vec3(1.),smoothstep(2.,15.,alt));
}`;

const VS_SAT = `#version 300 es
${COMMON}
in vec3 aSat;
uniform vec4 uLA[${NL}]; uniform vec4 uLB[${NL}];
uniform vec3 uObs,uSunE; uniform mat3 uE2N; uniform float uZeta,uNelm,uK,uPx,uMaxPt,uTint;
out vec3 vC; out float vI;
void main(){
  vI=0.; gl_PointSize=1.; vC=vec3(0.); gl_Position=vec4(0.,0.,2.,1.);
  int L=int(aSat.x+.5); vec4 A=uLA[L]; vec4 B=uLB[L]; if(B.z<.5) return;
  float u=aSat.y+A.x, O=aSat.z+A.y;
  float cu=cos(u),su=sin(u),cO=cos(O),sO=sin(O);
  vec3 r=A.z*vec3(cu*cO-su*B.y*sO, cu*sO+su*B.y*cO, su*B.x);
  vec3 rel=r-uObs; vec3 e=uE2N*rel; float R=length(e); vec3 d=e/R;
  if(d.z<0.) return;
  float sd=dot(r,uSunE); float shade=1.;
  if(sd<0.){ float pr=length(r-sd*uSunE); shade=smoothstep(6400.,6480.,pr); }
  if(shade<=0.002) return;
  float alt=degrees(asin(d.z)); if(alt<horTop(d)) return;
  float cph=clamp(dot(uSunE,-rel/R),-1.,1.); float ph=acos(cph);
  float F=max(0.0675474*((PI-ph)*cph+sin(ph)),1e-7);
  float m=-26.77-2.5*log(uZeta*F)/log(10.)+5.*log(R*1000.)/log(10.)-2.5*log(shade)/log(10.)+uK*airmass(alt);
  float dm=uNelm-m; if(dm<-0.6) return;
  vec2 p=magPt(dm); gl_Position=projDir(d); gl_PointSize=min(p.x*uPx,uMaxPt); vI=p.y;
  vec3 c=mix(vec3(1.,.42,.18),vec3(1.,.96,.90),smoothstep(0.05,1.,shade));
  vC=mix(c,vec3(1.,.72,.32),uTint)*mix(vec3(1.,.75,.55),vec3(1.),smoothstep(2.,15.,alt));
}`;

const VS_SPR = `#version 300 es
${COMMON}
in vec3 aDir; in vec4 aCol; in vec2 aSF;
uniform float uPx,uMaxPt;
out vec3 vC; out float vI;
void main(){ vI=0.; gl_PointSize=1.; vC=aCol.rgb; gl_Position=vec4(0.,0.,2.,1.);
  vec3 d=aDir; if(aSF.y>.5){ if(d.z<-0.01) return; if(degrees(asin(d.z))<horTop(d)) return; }
  gl_Position=projDir(d); gl_PointSize=min(aSF.x*uPx,uMaxPt); vI=aCol.a; }`;

const VS_MOON = `#version 300 es
in vec2 aC; uniform vec2 uC,uR; out vec2 vP; out vec2 vNdc;
void main(){ vP=aC; vec2 n=uC+aC*uR; vNdc=n; gl_Position=vec4(n,0.,1.); }`;
const FS_MOON = `#version 300 es
${COMMON}
in vec2 vP; in vec2 vNdc; out vec4 o;
uniform vec3 uMD,uTR,uTU,uSD,uTW,uTN,uTint; uniform float uMB,uES;
float blob(vec2 q,vec2 c,vec2 r){ vec2 z=(q-c)/r; return exp(-dot(z,z)); }
void main(){
  float r2=dot(vP,vP); if(r2>1.) discard;
  bool ok; vec3 d=dirFromNdc(vNdc,ok); if(degrees(asin(clamp(d.z,-1.,1.)))<horTop(d)) discard;
  vec3 n=vP.x*uTR+vP.y*uTU-sqrt(1.-r2)*uMD; float lit=dot(n,uSD);
  vec2 q=vec2(dot(n,uTW),dot(n,uTN));
  float m=blob(q,vec2(-.30,.55),vec2(.25))+blob(q,vec2(.20,.45),vec2(.15))+blob(q,vec2(.38,.15),vec2(.18))+blob(q,vec2(.72,.30),vec2(.10,.12))
    +blob(q,vec2(.62,-.12),vec2(.12,.15))+blob(q,vec2(.42,-.28),vec2(.09))+blob(q,vec2(-.62,.15),vec2(.26,.38))+blob(q,vec2(-.18,-.35),vec2(.15))
    +blob(q,vec2(-.55,-.40),vec2(.09))+blob(q,vec2(.0,.78),vec2(.45,.06))+blob(q,vec2(.05,.25),vec2(.07));
  float alb=0.95-0.40*clamp(m,0.,1.)+0.35*blob(q,vec2(-.15,-.72),vec2(.035));
  float sh=smoothstep(-0.02,0.04,lit)*pow(max(lit,0.)+0.03,0.45);
  vec3 c=uTint*alb*sh*uMB+vec3(0.55,0.6,0.7)*alb*uES;
  float a=clamp(sh*2.+uES*6.,0.,1.)*(1.-smoothstep(0.93,1.,r2));
  o=vec4(c*(1.-smoothstep(0.93,1.,r2)),a);
}`;
const FS_FADE = `#version 300 es
precision highp float; uniform vec4 uC; out vec4 o; void main(){ o=uC; }`;
const FS_COMP = `#version 300 es
precision highp float; in vec2 vNdc; uniform sampler2D uT; out vec4 o; void main(){ o=vec4(texture(uT,vNdc*.5+.5).rgb,1.); }`;

function compile(vs, fs) {
  const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + '\n' + s.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); return sh; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, info.name); }
  return { p, u, a: n => gl.getAttribLocation(p, n) };
}
const PR = {
  sky: compile(VS_FULL, FS_SKY), star: compile(VS_STAR, FS_PT), sat: compile(VS_SAT, FS_PT), spr: compile(VS_SPR, FS_PT),
  moon: compile(VS_MOON, FS_MOON), fade: compile(VS_FULL, FS_FADE), comp: compile(VS_FULL, FS_COMP),
};
const MAXPT = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
const emptyVAO = gl.createVertexArray();

// star buffers
const starVAO = gl.createVertexArray(); gl.bindVertexArray(starVAO);
{
  const buf = new Float32Array(STARS.n * 5);
  for (let i = 0; i < STARS.n; i++) { buf.set([STARS.xyz[i * 3], STARS.xyz[i * 3 + 1], STARS.xyz[i * 3 + 2], STARS.mag[i], STARS.bv[i]], i * 5); }
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
  const a0 = PR.star.a('aDir'), a1 = PR.star.a('aMB');
  gl.enableVertexAttribArray(a0); gl.vertexAttribPointer(a0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(a1); gl.vertexAttribPointer(a1, 2, gl.FLOAT, false, 20, 12);
}
// satellites
const satVAO = gl.createVertexArray(), satBuf = gl.createBuffer();
gl.bindVertexArray(satVAO); gl.bindBuffer(gl.ARRAY_BUFFER, satBuf);
{ const a0 = PR.sat.a('aSat'); gl.enableVertexAttribArray(a0); gl.vertexAttribPointer(a0, 3, gl.FLOAT, false, 12, 0); }
function uploadSats() {
  const buf = new Float32Array(TOTAL * 3);
  for (let i = 0; i < TOTAL; i++) { buf[i * 3] = sat.L[i]; buf[i * 3 + 1] = sat.U[i]; buf[i * 3 + 2] = sat.O[i]; }
  gl.bindBuffer(gl.ARRAY_BUFFER, satBuf); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
}
// sprites
const sprVAO = gl.createVertexArray(), sprBuf = gl.createBuffer();
gl.bindVertexArray(sprVAO); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf);
{
  const a0 = PR.spr.a('aDir'), a1 = PR.spr.a('aCol'), a2 = PR.spr.a('aSF');
  gl.enableVertexAttribArray(a0); gl.vertexAttribPointer(a0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(a1); gl.vertexAttribPointer(a1, 4, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(a2); gl.vertexAttribPointer(a2, 2, gl.FLOAT, false, 36, 28);
}
// moon quad
const moonVAO = gl.createVertexArray(); gl.bindVertexArray(moonVAO);
{ const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const a = PR.moon.a('aC'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); }
gl.bindVertexArray(null);
// horizon texture
const horTex = gl.createTexture();
function uploadHorizon() {
  HOR = genHorizon(S.scene, 1234 + S.scene.length * 77);
  gl.bindTexture(gl.TEXTURE_2D, horTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, HW, 1, 0, gl.RGBA, gl.FLOAT, HOR.tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
// trails FBO
let trailTex = null, trailFB = null, trailW = 0, trailH = 0, trailDirty = true;
function ensureTrail() {
  if (trailTex && trailW === canvas.width && trailH === canvas.height) return;
  trailW = canvas.width; trailH = canvas.height;
  if (!trailTex) { trailTex = gl.createTexture(); trailFB = gl.createFramebuffer(); }
  gl.bindTexture(gl.TEXTURE_2D, trailTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, trailW, trailH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, trailFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, trailTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); trailDirty = true;
}

// ============================================================ per-frame
const F = {}; // frame state
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ov.width = canvas.width; ov.height = canvas.height;
  trailDirty = true;
}
function camBasis() {
  const c = S.cam, az = c.az * D2R, al = c.alt * D2R;
  const f = [Math.sin(az) * Math.cos(al), Math.cos(az) * Math.cos(al), Math.sin(al)];
  const r = [Math.cos(az), -Math.sin(az), 0];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  F.cf = f; F.cr = r; F.cu = u; F.aspect = W / H;
  F.proj = c.proj === 'normal' ? 0 : 1;
  F.tanH = Math.tan(c.fov * D2R / 2); F.thMax = c.fov * D2R / 2;
  const pxPerDeg = H / c.fov; F.ptScale = DPR * clamp(Math.sqrt(pxPerDeg / 11), 0.5, 1.5);
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function proj(d) {
  const x = dot(d, F.cr), y = dot(d, F.cu), z = dot(d, F.cf); let nx, ny;
  if (F.proj === 0) { if (z <= 1e-4) return null; nx = x / (z * F.tanH * F.aspect); ny = y / (z * F.tanH); }
  else { const th = Math.acos(clamp(z, -1, 1)); if (th > 3.13) return null; const s = Math.hypot(x, y), rr = th / F.thMax; nx = s > 1e-9 ? x / s * rr / F.aspect : 0; ny = s > 1e-9 ? y / s * rr : 0; }
  if (Math.abs(nx) > 1.3 || Math.abs(ny) > 1.3) return null;
  return [(nx + 1) * 0.5 * W, (1 - ny) * 0.5 * H, nx, ny];
}
const mat3vec = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const mat3mul = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
const transpose = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const colMajor = m => new Float32Array(transpose(m));
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const GAL = [-0.0548755604, -0.8734370902, -0.4838350155, 0.4941094279, -0.4448296300, 0.7469822445, -0.8676661490, -0.1980763734, 0.4559837762];
const twTable = [[-18, 22.6], [-15, 21.6], [-12, 20.0], [-9, 18.0], [-6, 16.0], [-3, 13.5], [0, 11.0], [10, 6]];
function interp(tab, x) { if (x <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [x0, y0] = tab[i - 1], [x1, y1] = tab[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return tab[tab.length - 1][1]; }
function airmassJS(a) { a = Math.max(a, 0); return Math.min(1 / (Math.sin(a * D2R) + 0.50572 * Math.pow(a + 6.07995, -1.6364)), 40); }
const EXT_K = 0.15;
function magPtJS(dm) { let I = clamp((dm + 0.6) / 2.4, 0, 1); I *= I; return [1.1 + 0.36 * Math.pow(Math.max(dm, 0), 1.15), I]; }

function computeFrame() {
  const jd = jdOf(S.simMs);
  F.jd = jd; F.gmst = gmstDeg(jd);
  const lst = (F.gmst + S.lon) * D2R, la = S.lat * D2R;
  const cl = Math.cos(la), sl = Math.sin(la), ct = Math.cos(lst), st = Math.sin(lst);
  F.E2N = [-st, ct, 0, -sl * ct, -sl * st, cl, cl * ct, cl * st, sl]; // rows E,N,U
  F.obs = [(RE) * cl * ct, (RE) * cl * st, (RE) * sl];
  F.P = precession(jd);
  F.starM = mat3mul(F.E2N, F.P);
  F.galM = mat3mul(GAL, transpose(F.starM)); // ENU -> galactic
  const ss = solarSystem(jd);
  F.sunE = ss.sun.v; F.sunD = norm(mat3vec(F.E2N, F.sunE)); F.sunAlt = Math.asin(F.sunD[2]) * R2D;
  const mt = [ss.moon[0] - F.obs[0], ss.moon[1] - F.obs[1], ss.moon[2] - F.obs[2]];
  F.moonDist = Math.hypot(...mt); F.moonD = norm(mat3vec(F.E2N, mt)); F.moonAlt = Math.asin(F.moonD[2]) * R2D;
  const mg = norm(ss.moon), elong = Math.acos(clamp(dot(mg, F.sunE), -1, 1));
  const phase = Math.PI - elong; F.moonIllum = (1 + Math.cos(phase)) / 2; F.moonWax = cross(F.sunE, mg)[2] > 0 ? 0 : 1;
  const phDeg = phase * R2D; F.moonMag = -12.73 + 0.026 * phDeg + 4e-9 * phDeg ** 4;
  F.planets = ss.planets.map(p => { const d = norm(mat3vec(F.E2N, p.v)); return { ...p, d, alt: Math.asin(d[2]) * R2D }; });
  // sky brightness -> naked-eye limiting magnitude
  let flux = Math.pow(10, -0.4 * BORTLE[S.bortle - 1][0]);
  if (F.sunAlt > -18) flux += Math.pow(10, -0.4 * interp(twTable, F.sunAlt));
  const mf = Math.pow(10, -0.4 * (F.moonMag + 12.73)), ma = clamp(Math.sin(Math.max(F.moonAlt, 0) * D2R) * 1.2 + 0.15, 0, 1) * smooth(-1.5, 3, F.moonAlt);
  if (ma > 0) flux += Math.pow(10, -0.4 * (19.3 - 2.5 * Math.log10(mf * ma + 1e-9)));
  const SB = -2.5 * Math.log10(flux);
  F.SB = SB; F.nelm = clamp(7.93 - 5 * Math.log10(Math.pow(10, 4.316 - SB / 5) + 1), -6, 7.2);
  F.moonAmt = mf * ma * (1 - smooth(-6, 3, F.sunAlt) * 0.6);
  // layer phases
  const t = (S.simMs - EPOCH) / 1000;
  F.LA = new Float32Array(NL * 4); F.LB = new Float32Array(NL * 4);
  F.lp = new Float64Array(NL); F.lq = new Float64Array(NL);
  for (let i = 0; i < NL; i++) {
    const L = LAYERS[i];
    const P = (L.n * t) % TAU, Q = (L.odot * t) % TAU;
    F.lp[i] = P; F.lq[i] = Q;
    F.LA.set([P, Q, L.a, 0], i * 4); F.LB.set([L.si, L.ci, SHELLS[L.shell].on ? 1 : 0, 0], i * 4);
  }
  F.zeta = S.zeta;
  F.N = S.mode === 'timeline' ? deployedAt(S.simMs) : S.manualN;
  S.N = F.N;
}

// satellite evaluation on the CPU (stats, picking)
function satENU(k, lp = F.lp, lq = F.lq, out) {
  const L = sat.L[k], Ly = LAYERS[L];
  const u = sat.U[k] + lp[L], O = sat.O[k] + lq[L];
  const cu = Math.cos(u), su = Math.sin(u), cO = Math.cos(O), sO = Math.sin(O), a = Ly.a;
  const x = a * (cu * cO - su * Ly.ci * sO), y = a * (cu * sO + su * Ly.ci * cO), z = a * su * Ly.si;
  out.r = [x, y, z];
  const rx = x - F.obs[0], ry = y - F.obs[1], rz = z - F.obs[2], M = F.E2N;
  const e = M[0] * rx + M[1] * ry + M[2] * rz, n = M[3] * rx + M[4] * ry + M[5] * rz, up = M[6] * rx + M[7] * ry + M[8] * rz;
  const R = Math.hypot(e, n, up);
  out.d = [e / R, n / R, up / R]; out.R = R; out.rel = [rx, ry, rz];
  return out;
}
function satMag(o) {
  const se = F.sunE, sd = dot(o.r, se); let shade = 1;
  if (sd < 0) { const px = o.r[0] - sd * se[0], py = o.r[1] - sd * se[1], pz = o.r[2] - sd * se[2]; shade = smooth(6400, 6480, Math.hypot(px, py, pz)); }
  o.shade = shade; if (shade <= 0.002) { o.mag = 99; return o; }
  const cph = clamp(-(se[0] * o.rel[0] + se[1] * o.rel[1] + se[2] * o.rel[2]) / o.R, -1, 1), ph = Math.acos(cph);
  const Fp = Math.max(0.0675474 * ((Math.PI - ph) * cph + Math.sin(ph)), 1e-7);
  const alt = Math.asin(o.d[2]) * R2D;
  o.phase = ph * R2D; o.alt = alt;
  o.magRaw = -26.77 - 2.5 * Math.log10(F.zeta * Fp) + 5 * Math.log10(o.R * 1000) - 2.5 * Math.log10(shade);
  o.mag = o.magRaw + EXT_K * airmassJS(alt);
  return o;
}

// incremental statistics sweep over all deployed satellites
const ST = { i: 0, up: 0, lit: 0, vis: 0, best: 99, flux: 0, res: null };
function statsStep(budget) {
  const N = F.N, o = {};
  if (N === 0) { ST.res = { up: 0, lit: 0, vis: 0, best: 99, flux: 0, N: 0 }; ST.i = 0; return; }
  const end = Math.min(ST.i + budget, N);
  for (let k = ST.i; k < end; k++) {
    if (!SHELLS[LAYERS[sat.L[k]].shell].on) continue;
    satENU(k, F.lp, F.lq, o); if (o.d[2] <= 0) continue;
    ST.up++;
    satMag(o); if (o.mag > 90) continue;
    ST.lit++;
    if (o.alt < horTopJS(o.d)) continue;
    ST.flux += Math.pow(10, -0.4 * o.mag);
    if (o.mag <= F.nelm) ST.vis++;
    if (o.mag < ST.best) ST.best = o.mag;
  }
  ST.i = end;
  if (ST.i >= N) { ST.res = { up: ST.up, lit: ST.lit, vis: ST.vis, best: ST.best, flux: ST.flux, N }; ST.i = 0; ST.up = ST.lit = ST.vis = 0; ST.best = 99; ST.flux = 0; }
}
function resetStats() { ST.i = 0; ST.up = ST.lit = ST.vis = 0; ST.best = 99; ST.flux = 0; }
function countStars() {
  let c = 0;
  for (let i = 0; i < STARS.n; i++) {
    const v = [STARS.xyz[i * 3], STARS.xyz[i * 3 + 1], STARS.xyz[i * 3 + 2]], d = mat3vec(F.starM, v);
    if (d[2] <= 0) continue; const alt = Math.asin(d[2]) * R2D;
    if (STARS.mag[i] + EXT_K * airmassJS(alt) > F.nelm) continue;
    if (alt < horTopJS(d)) continue; c++;
  }
  return c;
}

// ============================================================== render
function setCamUniforms(P) {
  const u = P.u;
  gl.uniform3fv(u.uCamF, F.cf); gl.uniform3fv(u.uCamR, F.cr); gl.uniform3fv(u.uCamU, F.cu);
  gl.uniform1i(u.uProj, F.proj); gl.uniform1f(u.uTanH, F.tanH); gl.uniform1f(u.uAspect, F.aspect); gl.uniform1f(u.uThMax, F.thMax);
  if (u.uHor) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, horTex); gl.uniform1i(u.uHor, 0); }
}
function drawSats() {
  if (F.N <= 0) return;
  const P = PR.sat; gl.useProgram(P.p); setCamUniforms(P);
  gl.uniform4fv(P.u.uLA, F.LA); gl.uniform4fv(P.u.uLB, F.LB);
  gl.uniform3fv(P.u.uObs, F.obs); gl.uniform3fv(P.u.uSunE, F.sunE); gl.uniformMatrix3fv(P.u.uE2N, false, colMajor(F.E2N));
  gl.uniform1f(P.u.uZeta, F.zeta); gl.uniform1f(P.u.uNelm, F.nelm); gl.uniform1f(P.u.uK, EXT_K);
  gl.uniform1f(P.u.uPx, F.ptScale); gl.uniform1f(P.u.uMaxPt, MAXPT); gl.uniform1f(P.u.uTint, S.tint ? 1 : 0);
  gl.bindVertexArray(satVAO); gl.drawArrays(gl.POINTS, 0, F.N);
}
let lastCamKey = '';
function render(nowMs) {
  gl.viewport(0, 0, canvas.width, canvas.height);
  // sky
  gl.disable(gl.BLEND);
  let P = PR.sky; gl.useProgram(P.p); setCamUniforms(P);
  gl.uniform3fv(P.u.uSunDir, F.sunD); gl.uniform3fv(P.u.uMoonDir, F.moonD);
  gl.uniform1f(P.u.uSunAlt, F.sunAlt); gl.uniform1f(P.u.uMoonAmt, F.moonAmt); gl.uniform1f(P.u.uLP, (S.bortle - 1) / 8);
  gl.uniform1f(P.u.uMW, smooth(4.9, 6.6, F.nelm)); gl.uniform1f(P.u.uTime, nowMs / 1000);
  gl.uniformMatrix3fv(P.u.uGal, false, colMajor(F.galM));
  gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
  // stars
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  P = PR.star; gl.useProgram(P.p); setCamUniforms(P);
  gl.uniformMatrix3fv(P.u.uM, false, colMajor(F.starM)); gl.uniform1f(P.u.uNelm, F.nelm); gl.uniform1f(P.u.uK, EXT_K); gl.uniform1f(P.u.uPx, F.ptScale); gl.uniform1f(P.u.uMaxPt, MAXPT);
  gl.bindVertexArray(starVAO); gl.drawArrays(gl.POINTS, 0, STARS.n);
  // sprites: planets, sun, ground lights
  const spr = [];
  for (const p of F.planets) {
    const m = p.mag + EXT_K * airmassJS(p.alt), [sz, I] = magPtJS(F.nelm - m);
    if (I > 0) spr.push(...p.d, ...p.col, I, sz, 1);
  }
  if (F.sunAlt > -1) spr.push(...F.sunD, 1, .97, .9, 1, 26, 1);
  const tsec = nowMs / 1000;
  for (const L of HOR.lights) {
    const a = L.az * D2R, al = L.alt * D2R, d = [Math.sin(a) * Math.cos(al), Math.cos(a) * Math.cos(al), Math.sin(al)];
    let I = 0.9 * (1 - smooth(-4, 4, F.sunAlt) * 0.7);
    if (L.blink) I *= (Math.sin(tsec * Math.PI * (0.9 + L.blink * 0.13) + L.blink) > 0.2 ? 1 : 0.06);
    spr.push(...d, ...L.col, I, L.size, 0);
  }
  if (spr.length) {
    P = PR.spr; gl.useProgram(P.p); setCamUniforms(P); gl.uniform1f(P.u.uPx, DPR); gl.uniform1f(P.u.uMaxPt, MAXPT);
    gl.bindVertexArray(sprVAO); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spr), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.POINTS, 0, spr.length / 9);
  }
  // moon
  drawMoon();
  // satellites
  gl.blendFunc(gl.ONE, gl.ONE);
  if (S.trails) {
    ensureTrail();
    const key = [S.cam.az, S.cam.alt, S.cam.fov, S.cam.proj, S.lat, S.lon, W, H].join();
    if (key !== lastCamKey || trailDirty) { gl.bindFramebuffer(gl.FRAMEBUFFER, trailFB); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); trailDirty = false; lastCamKey = key; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, trailFB);
    P = PR.fade; gl.useProgram(P.p); gl.bindVertexArray(emptyVAO);
    gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); gl.uniform4f(P.u.uC, 0, 0, 0, 0.985); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform4f(P.u.uC, 0.6 / 255, 0.6 / 255, 0.6 / 255, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendEquation(gl.FUNC_ADD);
    drawSats();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    P = PR.comp; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, trailTex); gl.uniform1i(P.u.uT, 1);
    gl.bindVertexArray(emptyVAO); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  } else drawSats();
  gl.bindVertexArray(null);
}
function drawMoon() {
  if (F.moonAlt < -1) return;
  const D = F.moonD, c = proj(D); if (!c) return;
  const NP = [0, Math.cos(S.lat * D2R), Math.sin(S.lat * D2R)];
  const TN = norm([NP[0] - dot(NP, D) * D[0], NP[1] - dot(NP, D) * D[1], NP[2] - dot(NP, D) * D[2]]);
  const TW = cross(D, TN);
  const eps = 0.002, p1 = proj(norm([D[0] + eps * TW[0], D[1] + eps * TW[1], D[2] + eps * TW[2]])), p2 = proj(norm([D[0] + eps * TN[0], D[1] + eps * TN[1], D[2] + eps * TN[2]]));
  if (!p1 || !p2) return;
  const s1 = [p1[0] - c[0], -(p1[1] - c[1])], s2 = [p2[0] - c[0], -(p2[1] - c[1])];
  const det = s1[0] * s2[1] - s1[1] * s2[0]; if (Math.abs(det) < 1e-12) return;
  // world tangent vectors mapping to screen +x and +y
  const ax = s2[1] / det, bx = -s1[1] / det, ay = -s2[0] / det, by = s1[0] / det;
  const TR = norm([ax * TW[0] + bx * TN[0], ax * TW[1] + bx * TN[1], ax * TW[2] + bx * TN[2]]);
  const TU = norm([ay * TW[0] + by * TN[0], ay * TW[1] + by * TN[1], ay * TW[2] + by * TN[2]]);
  const pxPerRad = Math.hypot(...s1) / eps, ang = Math.asin(1737.4 / F.moonDist);
  const rpx = Math.max(ang * pxPerRad, 6);
  const P = PR.moon; gl.useProgram(P.p); setCamUniforms(P);
  gl.uniform2f(P.u.uC, c[2], c[3]); gl.uniform2f(P.u.uR, rpx / (W / 2), rpx / (H / 2));
  gl.uniform3fv(P.u.uMD, D); gl.uniform3fv(P.u.uTR, TR); gl.uniform3fv(P.u.uTU, TU); gl.uniform3fv(P.u.uTW, TW); gl.uniform3fv(P.u.uTN, TN);
  gl.uniform3fv(P.u.uSD, F.sunD);
  const low = smooth(0, 25, F.moonAlt);
  gl.uniform3f(P.u.uTint, 1, 0.75 + 0.22 * low, 0.5 + 0.42 * low);
  gl.uniform1f(P.u.uMB, 1.05); gl.uniform1f(P.u.uES, 0.05 * Math.pow(1 - F.moonIllum, 2) * (1 - smooth(-8, 0, F.sunAlt)));
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(moonVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.blendFunc(gl.ONE, gl.ONE);
}

// ============================================================= overlay
function drawOverlay() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.font = '12px ' + getComputedStyle(document.body).fontFamily; ctx.textBaseline = 'middle';
  // constellation lines
  if (S.constel) {
    ctx.strokeStyle = 'rgba(120,165,230,0.28)'; ctx.lineWidth = 1; ctx.beginPath();
    for (const line of CONST) {
      let prev = null;
      for (const v of line) {
        const d = mat3vec(F.starM, v); const ok = d[2] > 0 && Math.asin(d[2]) * R2D > horTopJS(d);
        const p = ok ? proj(d) : null;
        if (p && prev) { ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); }
        prev = p;
      }
    }
    ctx.stroke();
  }
  // cardinal points
  const card = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    const a = i * 45 * D2R, top = HOR ? Math.max(HOR.near[Math.floor(i * 45 / 360 * HW) % HW], HOR.far[Math.floor(i * 45 / 360 * HW) % HW]) : 0;
    const al = -2.2 * D2R;
    const p = proj([Math.sin(a) * Math.cos(al), Math.cos(a) * Math.cos(al), Math.sin(al)]);
    if (!p || p[0] < 0 || p[0] > W) continue;
    const y = Math.min(p[1], H - 120);
    ctx.fillStyle = i % 2 ? 'rgba(200,210,230,0.45)' : 'rgba(255,205,140,0.85)';
    ctx.font = (i % 2 ? '11px ' : '600 14px ') + 'system-ui,sans-serif';
    ctx.fillText(card[i], p[0], y);
  }
  ctx.font = '12px system-ui,sans-serif'; ctx.textAlign = 'left';
  const label = (d, txt, col = 'rgba(220,230,245,0.75)', dx = 9) => {
    if (d[2] < -0.01) return; const alt = Math.asin(d[2]) * R2D; if (alt < horTopJS(d)) return;
    const p = proj(d); if (!p) return; ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(txt, p[0] + dx + 1, p[1] - 7); ctx.fillStyle = col; ctx.fillText(txt, p[0] + dx, p[1] - 8);
  };
  if (S.labels) {
    for (const p of F.planets) { const m = p.mag + EXT_K * airmassJS(p.alt); if (m < F.nelm) label(p.d, p.name, 'rgba(255,225,170,0.9)'); }
    if (F.moonAlt > -1) label(F.moonD, `Moon · ${Math.round(F.moonIllum * 100)}% ${F.moonWax ? 'waning' : 'waxing'}`, 'rgba(230,235,245,0.85)', 14);
    if (F.sunAlt > -1) label(F.sunD, 'Sun', 'rgba(255,230,180,0.9)', 18);
    for (const k in STAR_NAMES) {
      const i = +k, d = mat3vec(F.starM, [STARS.xyz[i * 3], STARS.xyz[i * 3 + 1], STARS.xyz[i * 3 + 2]]);
      if (d[2] <= 0) continue; const m = STARS.mag[i] + EXT_K * airmassJS(Math.asin(d[2]) * R2D);
      if (m < F.nelm - 0.5) label(d, STAR_NAMES[k], 'rgba(170,190,220,0.6)');
    }
  }
  // selected satellite
  if (S.selected >= 0 && S.selected < F.N) {
    const o = satMag(satENU(S.selected, F.lp, F.lq, {}));
    ctx.strokeStyle = 'rgba(255,191,112,0.55)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.2; ctx.beginPath();
    let first = true; const t0 = (S.simMs - EPOCH) / 1000, tmp = {};
    for (let dt = -300; dt <= 300; dt += 6) {
      const lp = new Float64Array(NL), lq = new Float64Array(NL), L = sat.L[S.selected], Ly = LAYERS[L];
      lp[L] = (Ly.n * (t0 + dt)) % TAU; lq[L] = (Ly.odot * (t0 + dt)) % TAU;
      satENU(S.selected, lp, lq, tmp);
      const p = tmp.d[2] > 0 ? proj(tmp.d) : null;
      if (!p) { first = true; continue; }
      if (first) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); first = false;
    }
    ctx.stroke(); ctx.setLineDash([]);
    const p = o.d[2] > 0 ? proj(o.d) : null;
    if (p) { ctx.strokeStyle = 'rgba(255,191,112,0.95)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, TAU); ctx.stroke(); }
    F.pickO = o;
  }
}

// ================================================================== UI
const pick = $('pick');
pick.addEventListener('click', e => { if (e.target.id === 'pickClose') { S.selected = -1; F.pickO = null; pick.style.display = 'none'; $('hud').style.display = ''; } });
function updatePick(o) {
  const L = LAYERS[sat.L[S.selected]], sh = SHELLS[L.shell];
  const vis = o.mag < F.nelm && o.alt > 0;
  pick.innerHTML = `<div class="t"><span>Starmind satellite #${fmt(S.selected + 1)}</span><button id="pickClose" title="Close">✕</button></div>
  <div class="statgrid" style="margin-top:2px">
  <div class="k">Shell</div><div class="v">${sh.type === 'sso' ? 'Sun-synchronous' : '30° inclination'} · ${sh.id}</div>
  <div class="k">Altitude · inclination</div><div class="v">${L.alt.toFixed(0)} km · ${(L.inc * R2D).toFixed(1)}°</div>
  <div class="k">Orbital period</div><div class="v">${(TAU / L.n / 60).toFixed(1)} min</div>
  <div class="k">Distance from you</div><div class="v">${fmt(o.R)} km</div>
  <div class="k">Elevation in your sky</div><div class="v">${o.d[2] > 0 ? (Math.asin(o.d[2]) * R2D).toFixed(1) + '°' : 'below horizon'}</div>
  <div class="k">Sunlit</div><div class="v">${o.shade > 0.5 ? 'yes' : o.shade > 0.002 ? 'entering shadow' : 'no — in Earth’s shadow'}</div>
  <div class="k">Apparent magnitude</div><div class="v hl">${o.mag > 90 ? '—' : o.mag.toFixed(1)}${vis ? ' (visible)' : ''}</div>
  <div class="k">The whole ISS at this exact spot</div><div class="v">${o.mag > 90 ? '—' : (o.mag - 2.5 * Math.log10(ZETA_ISS / F.zeta)).toFixed(1)}</div>
  <div class="k">Real ISS overhead (420 km)</div><div class="v">≈ ${refMag(420, ZETA_ISS).toFixed(1)}</div>
  <div class="k">Phase angle (0° = fully lit)</div><div class="v">${o.phase != null ? o.phase.toFixed(0) + '°' : '—'}</div>
  </div><div class="note">Dashed line: its path over ±5 minutes.</div>`;
}
function selectAt(x, y) {
  let best = -1, bestScore = 1e9; const o = {};
  for (let k = 0; k < F.N; k++) {
    if (!SHELLS[LAYERS[sat.L[k]].shell].on) continue;
    satENU(k, F.lp, F.lq, o); if (o.d[2] <= 0) continue;
    const p = proj(o.d); if (!p) continue;
    const dd = Math.hypot(p[0] - x, p[1] - y); if (dd > 14) continue;
    satMag(o); if (o.mag > F.nelm + 0.3 || o.alt < horTopJS(o.d)) continue;
    const score = dd + o.mag * 1.5; if (score < bestScore) { bestScore = score; best = k; }
  }
  S.selected = best;
  if (best >= 0) { pick.style.display = 'block'; $('hud').style.display = 'none'; }
}

function localParts(ms) { const d = new Date(ms + S.tz * 3600e3); return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), wd: d.getUTCDay() }; }
function eveningStart(ms) { // UTC ms of local noon that starts this "night"
  const loc = ms + S.tz * 3600e3, day = Math.floor((loc - 12 * 3600e3) / 86400e3);
  return day * 86400e3 + 12 * 3600e3 - S.tz * 3600e3;
}
function sunAltAt(ms) {
  const jd = jdOf(ms), ss = solarSystem(jd), lst = (gmstDeg(jd) + S.lon) * D2R, la = S.lat * D2R;
  const v = ss.sun.v, E2N = [-Math.sin(lst), Math.cos(lst), 0, -Math.sin(la) * Math.cos(lst), -Math.sin(la) * Math.sin(lst), Math.cos(la), Math.cos(la) * Math.cos(lst), Math.cos(la) * Math.sin(lst), Math.sin(la)];
  return Math.asin(mat3vec(E2N, v)[2]) * R2D;
}
function findTime(kind) {
  const t0 = eveningStart(S.simMs), step = 5 * 60e3, target = -14;
  let prev = sunAltAt(t0), best = null, minAlt = 99, minT = t0;
  for (let t = t0 + step; t <= t0 + 24 * 3600e3; t += step) {
    const a = sunAltAt(t);
    if (a < minAlt) { minAlt = a; minT = t; }
    if (kind === 'dusk' && best === null && prev > target && a <= target) best = t;
    if (kind === 'dawn' && prev < target && a >= target) best = t;
    prev = a;
  }
  if (kind === 'mid' || best === null) return minT;
  return best;
}
function setTimeOfNight(hours) { S.simMs = eveningStart(S.simMs) + (hours - 12) * 3600e3; onTimeJump(); }
function onTimeJump() { resetStats(); trailDirty = true; }

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = n => String(n).padStart(2, '0');
let uiTick = 0, starCount = 0, starTick = 0;
function updateUI(now) {
  const lp = localParts(S.simMs);
  const tzs = (S.tz >= 0 ? '+' : '−') + Math.abs(S.tz);
  $('clock').textContent = `${pad(lp.h)}:${pad(lp.mi)}:${pad(lp.s)}`;
  $('when').textContent = `${WD[lp.wd]} ${lp.d} ${MO[lp.mo]} ${lp.y} · ${pad(lp.h)}:${pad(lp.mi)} (UTC${tzs}) · Sun ${F.sunAlt.toFixed(1)}° · Moon ${Math.round(F.moonIllum * 100)}%${F.moonAlt < 0 ? ' (set)' : ''}`;
  if (now - uiTick < 220) return; uiTick = now;
  if (S.selected >= 0 && F.pickO) updatePick(F.pickO);
  $('where').textContent = `${S.place} · ${Math.abs(S.lat).toFixed(2)}°${S.lat >= 0 ? 'N' : 'S'} ${Math.abs(S.lon).toFixed(2)}°${S.lon >= 0 ? 'E' : 'W'}`;
  if (document.activeElement !== $('tod')) { const ev = eveningStart(S.simMs); $('tod').value = 12 + (S.simMs - ev) / 3600e3; }
  if (document.activeElement !== $('date')) { const ev = localParts(eveningStart(S.simMs) + 1); $('date').value = `${ev.y}-${pad(ev.mo + 1)}-${pad(ev.d)}`; }
  if (now - starTick > 1000) { starCount = countStars(); starTick = now; }
  const r = ST.res;
  $('sN').textContent = fmt(F.N);
  $('sStars').textContent = fmt(starCount);
  if (r) {
    $('sUp').textContent = fmt(r.up); $('sLit').textContent = fmt(r.lit); $('sVis').textContent = fmt(r.vis);
    $('sBright').textContent = r.best < 90 ? `mag ${r.best.toFixed(1)}` : '—'; $('sBrightCmp').textContent = r.best < 90 ? compareMag(r.best) : '';
    if (r.flux > 0) {
      const tm = -2.5 * Math.log10(r.flux), moonFrac = Math.pow(10, -0.4 * (tm + 12.7));
      $('sLight').textContent = moonFrac >= 0.01 ? `≈ ${moonFrac >= 0.995 ? moonFrac.toFixed(1) + '×' : Math.round(moonFrac * 100) + '%'} of a full Moon` : `≈ mag ${tm.toFixed(1)} total`;
    } else $('sLight').textContent = '—';
    const tot = starCount + r.vis || 1;
    $('rbStar').style.width = (starCount / tot * 100) + '%'; $('rbSat').style.width = (r.vis / tot * 100) + '%';
  }
  $('sNelm').textContent = `mag ${F.nelm.toFixed(1)}`;
  // count panel
  $('countBig').textContent = fmt(F.N);
  $('countSub').textContent = S.mode === 'timeline' ? `on ${MO[lp.mo]} ${lp.y}` : 'manual';
  if (document.activeElement !== $('count')) $('count').value = F.N <= 0 ? 0 : Math.log10(Math.max(F.N, 1)) / 6 * 1000;
  if (document.activeElement !== $('countNum')) $('countNum').value = F.N;
  const yf = yearOf(S.simMs);
  if (document.activeElement !== $('year')) $('year').value = yf;
  $('tlYear').textContent = `${MO[lp.mo]} ${lp.y}`;
  const nT = deployedAt(S.simMs), rate = (mono(yf + 0.5) - mono(yf - 0.5));
  $('tlInfo').textContent = `${fmt(nT)} in orbit on the timeline`;
  $('tlFlights').textContent = nT > 0 ? `≈ ${fmt(nT / 40)} Starship flights so far · ${fmt(rate / 40)}/yr now` : 'first launches targeted late 2027';
  drawTimeline(yf);
}
function compareMag(m) {
  if (m < -3.9) return '(brighter than Venus usually is)';
  if (m < -1.4) return '(brighter than Sirius)';
  if (m < 0.5) return '(like the brightest stars)';
  if (m < 2.5) return '(like Polaris)';
  return '(faint)';
}
const tlc = $('tlc'), tctx = tlc.getContext('2d');
function drawTimeline(yf) {
  const w = tlc.clientWidth, h = tlc.clientHeight; if (tlc.width !== w * DPR) { tlc.width = w * DPR; tlc.height = h * DPR; }
  tctx.setTransform(DPR, 0, 0, DPR, 0, 0); tctx.clearRect(0, 0, w, h);
  const x0 = 2026, x1 = 2041.5, X = y => (y - x0) / (x1 - x0) * w, Y = n => h - 12 - n / 1e6 * (h - 16);
  tctx.strokeStyle = 'rgba(150,175,220,0.15)'; tctx.lineWidth = 1;
  tctx.font = '10px system-ui,sans-serif'; tctx.fillStyle = 'rgba(140,150,170,0.8)'; tctx.textAlign = 'center';
  for (let y = 2026; y <= 2041; y++) { tctx.beginPath(); tctx.moveTo(X(y), h - 12); tctx.lineTo(X(y), h - 9); tctx.stroke(); if (y % 2 === 0) tctx.fillText(String(y), X(y), h - 3); }
  tctx.beginPath(); for (let i = 0; i <= 300; i++) { const y = x0 + i / 300 * (x1 - x0); const px = X(y), py = Y(mono(y)); i ? tctx.lineTo(px, py) : tctx.moveTo(px, py); }
  tctx.lineTo(w, h - 12); tctx.lineTo(0, h - 12); tctx.closePath(); tctx.fillStyle = 'rgba(255,191,112,0.12)'; tctx.fill();
  tctx.beginPath(); for (let i = 0; i <= 300; i++) { const y = x0 + i / 300 * (x1 - x0); const px = X(y), py = Y(mono(y)); i ? tctx.lineTo(px, py) : tctx.moveTo(px, py); }
  tctx.strokeStyle = 'rgba(255,191,112,0.8)'; tctx.lineWidth = 1.5; tctx.stroke();
  const ms = [[2027.85, 'first launches'], [2035.9, '100k (FCC)'], [2040.9, '1M (FCC)']];
  tctx.textAlign = 'left';
  for (const [y, t] of ms) { tctx.fillStyle = 'rgba(143,214,255,0.9)'; tctx.beginPath(); tctx.arc(X(y), Y(mono(y)), 2.5, 0, TAU); tctx.fill(); tctx.fillStyle = 'rgba(180,200,230,0.8)'; tctx.fillText(t, Math.min(X(y) + 5, w - 60), Math.max(Y(mono(y)) - 6, 8)); }
  const cx = X(clamp(yf, x0, x1));
  tctx.strokeStyle = '#fff'; tctx.lineWidth = 1.5; tctx.beginPath(); tctx.moveTo(cx, 2); tctx.lineTo(cx, h - 12); tctx.stroke();
  if (S.mode === 'manual') { tctx.strokeStyle = 'rgba(143,214,255,0.7)'; tctx.setLineDash([4, 3]); tctx.beginPath(); tctx.moveTo(0, Y(S.manualN)); tctx.lineTo(w, Y(S.manualN)); tctx.stroke(); tctx.setLineDash([]); }
}

// ---------------------------------------------------------- UI wiring
function applyLocation(lat, lon, tz, name) {
  const keepLocalHours = 12 + (S.simMs - eveningStart(S.simMs)) / 3600e3;
  const ev = localParts(eveningStart(S.simMs) + 1);
  S.lat = clamp(+lat, -89.9, 89.9); S.lon = ((+lon + 540) % 360) - 180; S.tz = +tz; S.place = name || 'Custom location';
  S.simMs = Date.UTC(ev.y, ev.mo, ev.d, 12) - S.tz * 3600e3 + (keepLocalHours - 12) * 3600e3;
  $('lat').value = S.lat.toFixed(2); $('lon').value = S.lon.toFixed(2); $('tz').value = S.tz;
  S.selected = -1; pick.style.display = 'none'; $('hud').style.display = '';
  onTimeJump();
}
function setScene(sc) { S.scene = sc; $('scene').value = sc; uploadHorizon(); onTimeJump(); }
function setBortle(b) { S.bortle = +b; $('bortle').value = b; $('bortleV').textContent = `Bortle ${b}`; $('bortleDesc').textContent = BORTLE[b - 1][1] + '.'; }
function setMode(m) { S.mode = m; $('mTimeline').classList.toggle('on', m === 'timeline'); $('mManual').classList.toggle('on', m === 'manual'); resetStats(); }
function setManual(n) { S.manualN = clamp(Math.round(n), 0, TOTAL); setMode('manual'); }
function setProj(p) {
  S.cam.proj = p;
  if (p === 'normal') { S.cam.fov = 80; if (S.cam.alt > 60) S.cam.alt = 25; }
  if (p === 'fisheye') { S.cam.fov = 170; S.cam.alt = Math.max(S.cam.alt, 30); }
  if (p === 'allsky') { S.cam.fov = 184; S.cam.alt = 90; }
  document.querySelectorAll('[data-proj]').forEach(b => b.classList.toggle('on', b.dataset.proj === p)); trailDirty = true;
}
function buildShellTable() {
  const t = $('shellTable'); t.innerHTML = '';
  SHELLS.forEach((s, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td><label class="check" style="margin:0"><input type="checkbox" ${s.on ? 'checked' : ''} data-shell="${i}"><span class="dot" style="background:${s.type === 'sso' ? '#ffbf70' : '#8fd6ff'}"></span>${s.type === 'sso' ? 'Sun-sync ' + s.incDeg.toFixed(1) + '°' : '30° incl.'}</label></td><td class="n">${s.alt - 25}–${s.alt + 25} km</td><td class="n">${fmt(sat.shellCount[i] || 0)}</td>`;
    t.appendChild(tr);
  });
  t.querySelectorAll('input').forEach(cb => cb.onchange = () => { SHELLS[+cb.dataset.shell].on = cb.checked; resetStats(); });
}
function initUI() {
  const ps = $('preset');
  PRESETS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p.name; ps.appendChild(o); });
  const oc = document.createElement('option'); oc.value = 'custom'; oc.textContent = 'Custom location'; ps.appendChild(oc);
  ps.onchange = () => { if (ps.value === 'custom') return; const p = PRESETS[+ps.value]; applyLocation(p.lat, p.lon, p.tz, p.name); setScene(p.scene); setBortle(p.bortle); };
  const sc = $('scene'); for (const k in SCENES) { const o = document.createElement('option'); o.value = k; o.textContent = SCENES[k]; sc.appendChild(o); }
  sc.onchange = () => setScene(sc.value);
  const locEdit = () => { ps.value = 'custom'; applyLocation($('lat').value, $('lon').value, $('tz').value, 'Custom location'); };
  ['lat', 'lon', 'tz'].forEach(id => $(id).onchange = locEdit);
  $('bortle').oninput = () => setBortle($('bortle').value);
  $('mTimeline').onclick = () => setMode('timeline');
  $('mManual').onclick = () => setManual(F.N);
  $('count').oninput = () => { const p = +$('count').value; setManual(p <= 0 ? 0 : Math.pow(10, 6 * p / 1000)); };
  $('countNum').onchange = () => setManual(+$('countNum').value || 0);
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => setManual(+b.dataset.n));
  $('bright').onchange = () => setBright($('bright').value);
  $('brightSlider').oninput = () => { S.zeta = ZETA_ISS * Math.pow(10, -0.4 * +$('brightSlider').value); S.bright = 'custom'; $('bright').value = 'custom'; showBright(); resetStats(); };
  $('tint').onchange = () => S.tint = $('tint').checked;
  $('trails').onchange = () => { S.trails = $('trails').checked; trailDirty = true; };
  $('labels').onchange = () => S.labels = $('labels').checked;
  $('constel').onchange = () => S.constel = $('constel').checked;
  document.querySelectorAll('[data-proj]').forEach(b => b.onclick = () => setProj(b.dataset.proj));
  $('ssoSplit').oninput = () => { $('ssoSplitV').textContent = $('ssoSplit').value + '%'; };
  $('ssoSplit').onchange = () => { cfg.ssoFrac = +$('ssoSplit').value / 100; buildConstellation(); buildShellTable(); resetStats(); };
  $('fillOrder').onchange = () => { cfg.fill = $('fillOrder').value; buildConstellation(); resetStats(); };
  $('spread').onchange = () => { cfg.spread = +$('spread').value; buildConstellation(); resetStats(); };
  $('playBtn').onclick = togglePlay;
  $('speed').onchange = () => { S.speed = +$('speed').value; };
  $('tod').oninput = () => setTimeOfNight(+$('tod').value);
  $('date').onchange = () => {
    const v = $('date').value; if (!v) return; const [y, m, d] = v.split('-').map(Number);
    const h = 12 + (S.simMs - eveningStart(S.simMs)) / 3600e3;
    S.simMs = Date.UTC(y, m - 1, d, 12) - S.tz * 3600e3 + (h - 12) * 3600e3; onTimeJump();
  };
  $('bDusk').onclick = () => { S.simMs = findTime('dusk'); onTimeJump(); };
  $('bMid').onclick = () => { S.simMs = findTime('mid'); onTimeJump(); };
  $('bDawn').onclick = () => { S.simMs = findTime('dawn'); onTimeJump(); };
  $('year').oninput = () => {
    const h = 12 + (S.simMs - eveningStart(S.simMs)) / 3600e3;
    const ev = localParts(eveningStart(msOfYear(+$('year').value)) + 1);
    S.simMs = Date.UTC(ev.y, ev.mo, ev.d, 12) - S.tz * 3600e3 + (h - 12) * 3600e3;
    if (S.mode !== 'timeline') setMode('timeline');
    onTimeJump();
  };
  $('aboutBtn').onclick = () => $('aboutModal').classList.add('open');
  $('aboutClose').onclick = () => $('aboutModal').classList.remove('open');
  $('aboutModal').onclick = e => { if (e.target === $('aboutModal')) $('aboutModal').classList.remove('open'); };
  $('globeBtn').onclick = openGlobe;
  const setPanel = open => { $('panel').classList.toggle('collapsed', !open); $('panelToggle').textContent = open ? '☰ Hide controls' : '☰ Controls'; };
  const setHud = open => { $('hud').classList.toggle('mini', !open); $('hudToggle').textContent = open ? '−' : '+'; };
  $('panelToggle').onclick = () => setPanel($('panel').classList.contains('collapsed'));
  $('hudToggle').onclick = () => setHud($('hud').classList.contains('mini'));
  if (window.innerWidth < 1100) setPanel(false);
  if (window.innerWidth < 640) setHud(false);
}
function setBright(k) {
  S.bright = k; if (k !== 'custom') S.zeta = BRIGHT[k].zeta;
  $('bright').value = k; $('brightSlider').value = -2.5 * Math.log10(S.zeta / ZETA_ISS);
  showBright(); resetStats();
}
function showBright() {
  const dm = -2.5 * Math.log10(S.zeta / ZETA_ISS), f = ZETA_ISS / S.zeta;
  const rel = Math.abs(dm) < 0.05 ? 'same as the whole ISS' : dm > 0 ? `${f >= 10 ? Math.round(f) : f.toFixed(1)}× dimmer than the ISS (+${dm.toFixed(1)} mag)` : `${(1 / f).toFixed(1)}× brighter than the ISS (${dm.toFixed(1)} mag)`;
  $('brightVal').textContent = `ζ = ${Math.round(S.zeta)} m² · ${rel}`;
  $('brightDesc').textContent = BRIGHT[S.bright].desc + ` A 575 km satellite overhead would be about mag ${refMag(575).toFixed(1)}, and the real ISS overhead about ${refMag(420, ZETA_ISS).toFixed(1)}.`;
}
function refMag(altKm, zeta = S.zeta) { // straight overhead, typical evening phase angle ~70°
  const ph = 70 * D2R, Fp = 0.0675474 * ((Math.PI - ph) * Math.cos(ph) + Math.sin(ph));
  return -26.77 - 2.5 * Math.log10(zeta * Fp) + 5 * Math.log10(altKm * 1000) + EXT_K;
}
function togglePlay() { S.playing = !S.playing; $('playBtn').textContent = S.playing ? '❚❚' : '▶'; }

// camera interaction
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: S.cam.az, alt: S.cam.alt, moved: false }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
canvas.addEventListener('pointermove', e => {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
  const k = (S.cam.proj === 'normal' ? S.cam.fov : S.cam.fov * 0.7) / H;
  S.cam.az = rev(drag.az - dx * k); S.cam.alt = clamp(drag.alt + dy * k, -10, 90);
});
canvas.addEventListener('pointerup', e => { canvas.classList.remove('dragging'); if (drag && !drag.moved) selectAt(e.clientX, e.clientY); drag = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); const c = S.cam, f = Math.exp(e.deltaY * 0.0012);
  c.fov = c.proj === 'normal' ? clamp(c.fov * f, 8, 120) : clamp(c.fov * f, 60, 230); trailDirty = true;
}, { passive: false });
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  if (e.code === 'ArrowLeft') S.cam.az = rev(S.cam.az - 5); if (e.code === 'ArrowRight') S.cam.az = rev(S.cam.az + 5);
  if (e.code === 'ArrowUp') S.cam.alt = clamp(S.cam.alt + 5, -10, 90); if (e.code === 'ArrowDown') S.cam.alt = clamp(S.cam.alt - 5, -10, 90);
  if (e.code === 'Escape') { $('globeModal').classList.remove('open'); $('aboutModal').classList.remove('open'); }
});
window.addEventListener('resize', resize);

// ============================================================== globe
const G = { open: false, lon0: -100, lat0: 30, cand: null, spin: true, drag: null, shadeCanvas: document.createElement('canvas') };
const gcv = $('globe'), gctx = gcv.getContext('2d');
function openGlobe() {
  G.open = true; $('globeModal').classList.add('open');
  G.lon0 = S.lon; G.lat0 = clamp(S.lat, -60, 60); G.cand = { lat: S.lat, lon: S.lon, tz: S.tz };
  $('gLat').value = S.lat.toFixed(2); $('gLon').value = S.lon.toFixed(2); $('gTz').value = S.tz;
  G.spin = $('gSpin').checked;
}
function closeGlobe() { G.open = false; $('globeModal').classList.remove('open'); }
$('gClose').onclick = closeGlobe;
$('globeModal').onclick = e => { if (e.target === $('globeModal')) closeGlobe(); };
$('gUse').onclick = () => {
  const lat = +$('gLat').value, lon = +$('gLon').value, tz = +$('gTz').value;
  $('preset').value = 'custom'; applyLocation(lat, lon, tz, `Custom location`); closeGlobe();
};
$('gSpin').onchange = () => G.spin = $('gSpin').checked;
const gIn = () => { G.cand = { lat: +$('gLat').value, lon: +$('gLon').value }; G.lon0 = G.cand.lon; G.lat0 = clamp(G.cand.lat, -60, 60); };
$('gLat').onchange = gIn; $('gLon').onchange = () => { gIn(); $('gTz').value = Math.round(+$('gLon').value / 15); };
function gProj(lat, lon, k = 1) {
  const p0 = G.lat0 * D2R, l = (lon - G.lon0) * D2R, p = lat * D2R;
  const x = Math.cos(p) * Math.sin(l), y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l), z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
  return [x * k, y * k, z];
}
function gInv(x, y) {
  const r = Math.hypot(x, y); if (r > 1) return null; const c = Math.asin(r), p0 = G.lat0 * D2R;
  const lat = r < 1e-9 ? G.lat0 : Math.asin(Math.cos(c) * Math.sin(p0) + y * Math.sin(c) * Math.cos(p0) / r) * R2D;
  const lon = G.lon0 + Math.atan2(x * Math.sin(c), r * Math.cos(c) * Math.cos(p0) - y * Math.sin(c) * Math.sin(p0)) * R2D;
  return [lat, ((lon + 540) % 360) - 180];
}
gcv.addEventListener('pointerdown', e => { G.drag = { x: e.clientX, y: e.clientY, lon0: G.lon0, lat0: G.lat0, moved: false }; gcv.setPointerCapture(e.pointerId); });
gcv.addEventListener('pointermove', e => {
  if (!G.drag) return; const dx = e.clientX - G.drag.x, dy = e.clientY - G.drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 3) { G.drag.moved = true; G.spin = false; $('gSpin').checked = false; }
  const k = 180 / gcv.clientWidth; G.lon0 = G.drag.lon0 - dx * k; G.lat0 = clamp(G.drag.lat0 + dy * k, -85, 85);
});
gcv.addEventListener('pointerup', e => {
  if (G.drag && !G.drag.moved) {
    const r = gcv.getBoundingClientRect(), R = r.width * 0.36;
    const x = (e.clientX - r.left - r.width / 2) / R, y = -(e.clientY - r.top - r.height / 2) / R;
    const ll = gInv(x, y);
    if (ll) { G.cand = { lat: ll[0], lon: ll[1] }; $('gLat').value = ll[0].toFixed(2); $('gLon').value = ll[1].toFixed(2); $('gTz').value = Math.round(ll[1] / 15); }
  }
  G.drag = null;
});
function drawGlobe(dt) {
  const cw = gcv.clientWidth, chh = gcv.clientHeight; if (gcv.width !== cw * DPR) { gcv.width = cw * DPR; gcv.height = chh * DPR; }
  if (G.spin) G.lon0 -= dt * 6;
  const g = gctx; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, cw, chh);
  const cx = cw / 2, cy = chh / 2, R = cw * 0.36;
  // ocean
  const grd = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
  grd.addColorStop(0, '#16345a'); grd.addColorStop(1, '#0a1a30'); g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
  // sun-lit shading
  const gm = F.gmst, sl = Math.atan2(F.sunE[1], F.sunE[0]) * R2D - gm, sb = Math.asin(F.sunE[2]) * R2D;
  const sv = gProj(sb, sl);
  const sc = G.shadeCanvas, n = 160; sc.width = n; sc.height = n; const sx = sc.getContext('2d'), img = sx.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = 1 - (j + 0.5) / n * 2, r2 = x * x + y * y; if (r2 > 1) continue;
    const z = Math.sqrt(1 - r2), l = x * sv[0] + y * sv[1] + z * sv[2];
    const night = 1 - smooth(-0.1, 0.08, l), o = (j * n + i) * 4;
    img.data[o] = 0; img.data[o + 1] = 2; img.data[o + 2] = 8; img.data[o + 3] = night * 175;
  }
  sx.putImageData(img, 0, 0);
  // graticule
  g.lineWidth = 0.6; g.strokeStyle = 'rgba(140,170,220,0.15)';
  const pathLine = (pts, k = 1) => { let pen = false; g.beginPath(); for (const [lon, lat] of pts) { const p = gProj(lat, lon, k); if (p[2] < 0) { pen = false; continue; } const X = cx + p[0] * R, Y = cy - p[1] * R; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } g.stroke(); };
  for (let lat = -60; lat <= 60; lat += 30) { const pts = []; for (let lon = -180; lon <= 180; lon += 4) pts.push([lon, lat]); pathLine(pts); }
  for (let lon = -180; lon < 180; lon += 30) { const pts = []; for (let lat = -90; lat <= 90; lat += 4) pts.push([lon, lat]); pathLine(pts); }
  g.strokeStyle = 'rgba(160,215,170,0.85)'; g.lineWidth = 1; for (const l of LAND) pathLine(l);
  g.strokeStyle = 'rgba(200,200,200,0.28)'; g.lineWidth = 0.6; for (const l of BORDERS) pathLine(l); for (const l of STATES) pathLine(l);
  g.drawImage(sc, cx - R, cy - R, 2 * R, 2 * R);
  // atmosphere rim
  g.strokeStyle = 'rgba(120,180,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R + 1, 0, TAU); g.stroke();
  // satellites
  if ($('gSats').checked && F.N > 0) {
    const N = F.N, step = Math.max(1, Math.floor(N / 30000)), o = {}, cg = Math.cos(-gm * D2R), sg = Math.sin(-gm * D2R);
    for (let k = 0; k < N; k += step) {
      if (!SHELLS[LAYERS[sat.L[k]].shell].on) continue;
      satENU(k, F.lp, F.lq, o); const r = o.r;
      const xe = r[0] * cg - r[1] * sg, ye = r[0] * sg + r[1] * cg, ze = r[2], rr = Math.hypot(xe, ye, ze);
      const lat = Math.asin(ze / rr) * R2D, lon = Math.atan2(ye, xe) * R2D, kk = rr / RE;
      const p = gProj(lat, lon, kk); const behind = p[2] < 0 && (p[0] * p[0] + p[1] * p[1]) < 1;
      if (behind) continue;
      const sd = dot(r, F.sunE); let lit = true; if (sd < 0) { const px = r[0] - sd * F.sunE[0], py = r[1] - sd * F.sunE[1], pz = r[2] - sd * F.sunE[2]; lit = Math.hypot(px, py, pz) > 6400; }
      const sso = SHELLS[LAYERS[sat.L[k]].shell].type === 'sso';
      g.fillStyle = sso ? (lit ? 'rgba(255,191,112,0.75)' : 'rgba(255,191,112,0.15)') : (lit ? 'rgba(143,214,255,0.6)' : 'rgba(143,214,255,0.12)');
      g.fillRect(cx + p[0] * R - 0.6, cy - p[1] * R - 0.6, 1.2, 1.2);
    }
  }
  const pin = (lat, lon, col, rad) => { const p = gProj(lat, lon); if (p[2] < 0) return; g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx + p[0] * R, cy - p[1] * R, rad, 0, TAU); g.fill(); g.stroke(); };
  pin(S.lat, S.lon, 'rgba(255,255,255,0.7)', 4);
  if (G.cand) pin(G.cand.lat, G.cand.lon, '#ffbf70', 6);
  $('gInfo').textContent = `Showing ${fmt(Math.min(F.N, 30000))} of ${fmt(F.N)} satellites at the simulated time.`;
}

// =============================================================== main
let lastT = performance.now();
function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.25); lastT = now;
  if (S.playing) S.simMs += dt * 1000 * S.speed;
  camBasis(); computeFrame();
  render(now);
  statsStep(70000);
  drawOverlay();
  updateUI(now);
  if (G.open) drawGlobe(dt);
  requestAnimationFrame(frame);
}
function start() {
  resize(); initUI(); buildConstellation(); uploadHorizon(); buildShellTable();
  const p = PRESETS[0];
  $('preset').value = 0; $('lat').value = p.lat; $('lon').value = p.lon; $('tz').value = p.tz;
  setBortle(p.bortle); $('scene').value = p.scene; setBright('issmat');
  $('ssoSplit').value = 50; $('ssoSplitV').textContent = '50%';
  // default: this calendar day in 2040, at dusk in Nebraska
  const now = new Date();
  S.simMs = Date.UTC(2040, now.getUTCMonth(), now.getUTCDate(), 12) - S.tz * 3600e3;
  S.simMs = findTime('dusk') + 20 * 60e3;
  requestAnimationFrame(frame);
}
try { start(); } catch (e) { const el = $('err'); el.style.display = 'flex'; el.innerHTML = '<pre style="white-space:pre-wrap;max-width:90vw;max-height:80vh;overflow:auto;font-size:11px">' + String(e.message || e).replace(/</g, '&lt;') + '</pre>'; console.error(e); }

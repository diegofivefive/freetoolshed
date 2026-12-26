// Effects of a nuclear explosion, from published models. Metres, seconds, kilotons, psi.
// Nothing here describes how a weapon works; it starts from the energy released.
(function (root) {
"use strict";
const PSI = 6894.76, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const cbrt = Math.cbrt, ln = Math.log, exp = Math.exp;

/* ---- Blast: H. L. Brode, "Airblast from Nuclear Bursts: Analytic Approximations" (Pacific-Sierra Research, 1987).
   Peak pressure on flat open ground for any burst height. Stated accuracy about 10%. Units: 1 kt, thousands of feet, psi. ---- */
function brode(x, y) {
  const r = Math.hypot(x, y), z = Math.min(y / x, 60), p = Math.pow;
  const a = 1.22 - 3.908 * z ** 2 / (1 + 810.2 * z ** 5);
  const b = 2.321 + 6.195 * z ** 18 / (1 + 1.113 * z ** 18) - 0.03831 * z ** 17 / (1 + 0.02415 * z ** 17) + 0.6692 / (1 + 4164 * z ** 8);
  const c = 4.153 - 1.149 * z ** 18 / (1 + 1.641 * z ** 18) - 1.1 / (1 + 2.771 * z ** 2.5);
  const d = -4.166 + 25.76 * z ** 1.75 / (1 + 1.382 * z ** 18) + 8.257 * z / (1 + 3.219 * z);
  const e = 1 - 0.004642 * z ** 18 / (1 + 0.003886 * z ** 18);
  const f = 0.6096 + 2.879 * z ** 9.25 / (1 + 2.359 * z ** 14.5) - 17.5 * z ** 2 / (1 + 71.66 * z ** 3);
  const g = 1.83 + 5.361 * z ** 2 / (1 + 0.3139 * z ** 6);
  const h = 8.808 * z ** 1.5 / (1 + 154.5 * z ** 3.5) - (0.2905 + 64.67 * z ** 5) / (1 + 441.5 * z ** 5) - 1.389 * z / (1 + 49.03 * z ** 5)
    + 1.094 * r ** 2 / ((781.2 - 123.4 * r + 37.98 * r ** 1.5 + r ** 2) * (1 + 2 * y));
  const j = 0.000629 * y ** 4 / (3.493e-9 + y ** 4) - 2.67 * y ** 2 / (1 + 1e7 * y ** 4.3);
  const k = 5.18 + 0.2803 * y ** 3.5 / (3.788e-6 + y ** 4);
  return 10.47 / p(r, a) + b / p(r, c) + d * e / (1 + f * p(r, g)) + h + j / p(r, k);
}
const psiAt = (b, x) => { const k = 1 / (cbrt(b.kt) * 304.8); return Math.max(0, brode(Math.max(x, 5) * k, b.h * k)); };
function windAt(b, x) { // peak wind behind the front, m/s, from the shock relations
  const p = psiAt(b, x) * PSI, P0 = 101325;
  return (5 * p / (7 * P0)) * 340 / Math.sqrt(1 + 6 * p / (7 * P0));
}
// Arrival time: Defense Nuclear Agency 1-kiloton standard
function arrival(b, x) { // seconds after the flash
  const k = cbrt(b.kt), g = Math.max(x, 1) / k, h = b.h / k, xm = h ** 2.5 / 5822 + 2.09 * h ** 0.75;
  const v = g <= xm ? 1 : 1.26 - 0.26 * xm / g, r = Math.hypot(g, h) / v;
  return r * r * (6.7 + r) / (7.12e6 + 7.32e4 * r + 340.5 * r * r) * k * v;
}
// Largest ground distance where fn(x) is still >= level
function reach(fn, level, max = 4e5) {
  let lo = 1, hi = max; if (fn(max) >= level) return max;
  let last = 0; const n = 160; // scan outward: the curves are not always monotonic under an air burst
  for (let i = 0; i <= n; i++) { const x = 10 * (max / 10) ** (i / n); if (fn(x) >= level) { last = x; } }
  if (!last) return 0;
  lo = last; hi = last * (max / 10) ** (1.01 / n);
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; fn(m) >= level ? lo = m : hi = m; }
  return lo;
}

/* ---- Heat. Energy spread over a sphere times how much the air lets through.
   Share of energy given off as heat: 0.35 in the air, 0.18 on the ground (Glasstone and Dolan). ---- */
const heatShare = (b) => lerp(0.18, 0.35, clamp(b.h / (55 * b.kt ** 0.4), 0, 1));
// Above 1 Mt the fireball sits high enough that most of the light crosses thin, clean air. Fitted so third-degree burns
// follow the published 0.67 km x kt^0.41 (stated good to 20 Mt); beyond that it is an extrapolation.
const clearer = (b) => b.kt <= 1000 ? 1 : lerp(0.5, 1, clamp(b.h / (55 * b.kt ** 0.4), 0, 1)) * ((b.kt / 1000) ** 0.36 - 1) + 1;
function fluence(b, x) { // cal/cm2
  const D = Math.hypot(x, Math.max(b.h, 0)) / 1000, q = D / (b.vis * clearer(b));
  return 7.958 * heatShare(b) * b.kt * (1 + 1.9 * q) * exp(-2.9 * q) / (D * D + 1e-4);
}
// Exposure for a 50% chance of a burn on bare skin. Bigger bombs deliver heat more slowly, so need more.
const burnFit = (a, c, d) => (W) => { const l = ln(W), p = [ln(20), ln(1000), ln(20000)]; return l < p[1] ? a * (c / a) ** ((l - p[0]) / (p[1] - p[0])) : c * (d / c) ** ((l - p[1]) / (p[2] - p[1])); };
const burn = { first: burnFit(2.5, 3.2, 5), second: burnFit(5, 6, 8.5), third: burnFit(8, 10, 12) }; // cal/cm2 at 20 kt, 1 Mt, 20 Mt
const tMax = (W) => 0.0417 * W ** 0.44; // time of peak brightness, s
function brightness(t, W) { // relative thermal power, 1 at the main peak, with the first short flash
  const s = t / tMax(W); if (t < 0) return 0;
  const main = s > 0 ? 2 * s * s / (1 + s ** 4) : 0;
  return main + 0.9 * exp(-(((s - 0.012) / 0.03) ** 2));
}
function heatDelivered(t, W) { // share of the heat already received by time t
  const s = t / tMax(W); if (s <= 0) return 0;
  // integral of 2s^2/(1+s^4), normalised to its total, pi/sqrt(2)
  const r2 = Math.SQRT2, F = (ln((s * s - r2 * s + 1) / (s * s + r2 * s + 1)) / (2 * r2)) + (Math.atan(r2 * s + 1) + Math.atan(r2 * s - 1)) / r2;
  return clamp(F / (Math.PI / r2), 0, 1);
}

/* ---- Prompt radiation (gamma and neutrons, first minute), outdoors, rad.
   Published scaling: 1,000 rad at 700 m x kt^0.19, falling tenfold over the distances below. At or under 21 kt it is
   scaled to the dose reconstruction for Hiroshima and Nagasaki (DS02, Radiation Effects Research Foundation).
   Good to roughly a factor of two, which is only 100 to 200 m of distance. ---- */
const TENTH = [330, 440, 490, 560, 670];
function promptDose(b, x) {
  const R = Math.max(Math.hypot(x, b.h), 60), l = clamp(Math.log10(b.kt), 0, 3.999), i = Math.floor(l), T = lerp(TENTH[i], TENTH[i + 1], l - i);
  return 1000 * 10 ** ((700 * b.kt ** 0.19 - R) / T) * lerp(0.45, 1, clamp(ln(b.kt / 21) / ln(100 / 21), 0, 1)) * (b.h < 5 ? 0.67 : 1);
}

/* ---- Fireball and cloud ---- */
const fireballMax = (b) => 55 * b.kt ** 0.4;           // m, widest (1 Mt: 5,700 ft across at 10 s)
const touchesGround = (b) => !b.clear && b.h < 54.9 * b.kt ** 0.4; // below this height local fallout is expected; "clear" marks a test known to have stayed off the ground
function fireball(b, t) { const m = fireballMax(b), T = 10 * (b.kt / 1000) ** 0.42; return m * clamp((t / T) ** 0.27, 0, 1); }
const cloudCentre = (kt) => { const y = ln(Math.max(kt, 0.3) / 1000), d = y + 2.42; return Math.max(300, (44 + 6.1 * y - 0.205 * d * Math.abs(d)) * 304.8); };
// Top of the visible cloud. Above 1 Mt it follows recorded tests: Nectar 1.69 Mt 21.6 km, Bravo 15 Mt 39.6 km,
// Tsar Bomba 50 Mt 64 km. The 100 Mt value is an extrapolation.
const TOPS = [[1000, 19020], [1690, 21600], [15000, 39600], [50000, 64000], [100000, 75000]];
const cloudTop = (kt) => { if (kt <= 1000) return cloudCentre(kt) * 1.46; let i = 1; while (i < TOPS.length - 1 && kt > TOPS[i][0]) i++; const a = TOPS[i - 1], b = TOPS[i]; return lerp(a[1], b[1], ln(kt / a[0]) / ln(b[0] / a[0])); };
// An ordinary explosion's smoke: metres, seconds. Sized for looks from truck-bomb photographs, not a prediction.
const puff = (t, windKmh) => ({ top: 40 + 190 * (1 - exp(-t / 40)), wide: 25 + 75 * (1 - exp(-t / 45)) + t * 0.22, drift: Math.max(windKmh, 2) / 3.6 * t, thick: Math.min(1, t / 0.6) * exp(-t / 170) });
const cloudRadius = (kt) => 1500 * (Math.max(kt, 0.05) / 10) ** 0.42;
const RISE = [[0, 0], [18, .155], [42, .31], [66, .465], [150, .775], [228, .93], [420, 1]];
function rise(t) { for (let i = 1; i < RISE.length; i++) if (t < RISE[i][0]) { const a = RISE[i - 1], b = RISE[i]; return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return 1; }

/* ---- Fallout: WSEG-10 (Weapons Systems Evaluation Group, 1959; Hanifen, AFIT, 1980).
   Works in statute miles, miles per hour and thousands of feet. Steady wind, smooth pattern. ---- */
function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x); return x < 0 ? -y : y; }
const cdf = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
function gammaFn(z) { const c = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; z -= 1; let a = 0.99999999999980993; c.forEach((v, i) => a += v / (z + i + 1)); const t = z + 7.5; return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * exp(-t) * a; }
// Rain brings part of the cloud down early, in a smaller and much hotter patch (Glasstone and Dolan 9.67-9.74).
// Only clouds low enough to meet the rain are scavenged: all of a cloud up to about 10 kt, part up to about 100 kt.
const rainShare = (kt) => clamp(1 - ln(kt / 10) / ln(100 / 10), 0, 1) * 0.75;
function falloutModel(kt, fission, windKmh, shearMph = 0.23, rain = 0) {
  const Y = kt / 1000, W = Math.max(windKmh / 1.609344, 1), y = ln(Y), Hc = cloudCentre(kt) / 304.8;
  const s0 = exp(0.7 + y / 3 - 3.25 / (4 + (y + 5.4) ** 2)), s02 = s0 * s0, sh = 0.18 * Hc, k = Hc / 60;
  const Tc = 1.0573203 * (12 * k - 2.5 * k * k) * (1 - 0.5 * exp(-((Hc / 25) ** 2)));
  const L0 = W * Tc, L02 = L0 * L0, sx2 = s02 * (L02 + 8 * s02) / (L02 + 2 * s02), sx = Math.sqrt(sx2);
  const L2 = L02 + 2 * sx2, L = Math.sqrt(L2), n = (L02 + sx2) / (L02 + 0.5 * sx2), P = 0.001 * Hc * W / s0, a1 = 1 / (1 + P);
  const wet = rain ? rainShare(kt) : 0, dry = 1 - wet;
  const m = { W, s02, sx, Tc, L0, L, n, P, a1, sh, shear: shearMph, wet, src: dry * Y * 2e6 * fission / (L * gammaFn(1 + 1 / n)) };
  m.rate1 = (xkm, ykm) => { // roentgen per hour, one hour after the burst, open ground, once everything has landed
    const x = xkm / 1.609344, yy = ykm / 1.609344, u = x + 2 * sx, au = Math.abs(u);
    const sy = Math.sqrt(s02 * Math.min(1 + 8 * au / L, 4) + 2 * (sx * Tc * sh * shearMph) ** 2 / L2 + (u * L0 * Tc * sh * shearMph) ** 2 / (L2 * L2));
    const a2 = 1 / (1 + P * (1 - cdf(2 * x / W))), q = yy / (a2 * sy);
    return m.src * cdf(L0 / L * x / (sx * a1)) * exp(-((Math.abs(x) / L) ** n)) * exp(-0.5 * q * q) / (2.5066283 * sy);
  };
  if (wet) { // the scavenged part lands within about half an hour, so it travels roughly half an hour of wind
    const spread = Math.max(cloudRadius(kt) / 1609, 1), reach = W * 0.5 + spread, area = Math.PI * spread * reach;
    m.rainRate = (xkm, ykm) => { const x = xkm / 1.609344 - reach * 0.45, y = ykm / 1.609344, q = (x / reach) ** 2 + (y / spread) ** 2; return q > 1 ? 0 : wet * Y * 2e6 * fission / area * 2 * (1 - q); };
    const plain = m.rate1; m.rate1 = (x, y) => plain(x, y) + m.rainRate(x, y);
  }
  m.arrive = (xkm) => { const x = Math.max(xkm / 1.609344, -2 * sx); return Math.sqrt(0.25 + L02 * (x + 2 * sx) ** 2 * Tc * Tc / (L2 * (L02 + 0.5 * sx2)) + 2 * sx2 / (L02 + 0.5 * sx2)); }; // hours
  return m;
}
const decay = (h) => h ** -1.2; // within 25% of the real curve for the first 200 days // rate relative to one hour after
const doseFlat = (r1, hours) => r1 * hours * 0.6; // long-lived dust, allowing for weathering
const doseBetween = (r1, a, z) => z <= a ? 0 : 5 * r1 * (a ** -0.2 - z ** -0.2);
// Dirty bomb: an explosion that scatters radioactive material, with no nuclear explosion.
// Sized by its result, not by its contents: "strength" is the dose rate in milli-roentgen per hour at 100 m one hour later.
function dirtyModel(strength, windKmh, stable = 2) {
  const W = Math.max(windKmh, 2), sig = (x) => ({ y: 0.08 * x / Math.sqrt(1 + 0.0001 * x) * (stable === 1 ? 1.8 : stable === 3 ? 0.45 : 1), z: 0.06 * x / Math.sqrt(1 + 0.0015 * x) * (stable === 1 ? 1.6 : stable === 3 ? 0.4 : 1) });
  const at = (x, y) => { if (x <= 20) return 0; const s = sig(x); return Math.exp(-0.5 * (y / s.y) ** 2) / (s.y * s.z * W); };
  const k = strength / at(100, 0);
  return { rate1: (xkm, ykm) => k * at(xkm * 1000, ykm * 1000) / 1000, arrive: (xkm) => Math.max(xkm, 0) * 1000 / (W / 3.6) / 3600, dirty: true, strength, k: k * W, W };
}

/* ---- People. Smooth curves through the overpressure bands used by the 1979 Office of Technology Assessment
   study, then burns for people with a direct view of the flash, then prompt radiation. ---- */
const probit = (x, mid, s) => x <= 0 ? 0 : cdf(ln(x / mid) / s);
function harm(b, x, exposed = 0.1, tough = 1) {
  const p = psiAt(b, x), q = fluence(b, x), d = promptDose(b, x) * 0.6; // some cover from walls
  const kb = probit(p, 8 * tough, 0.557), cb = Math.max(kb, probit(p, 2.8 * tough, 0.95));
  const kt = probit(q, burn.third(b.kt) * 1.15, 0.3) * 0.75 * exposed, ct = probit(q, burn.second(b.kt), 0.2) * exposed;
  const kr = probit(d, 450, 0.3);
  const dead = 1 - (1 - kb) * (1 - kt) * (1 - kr), hurt = 1 - (1 - cb) * (1 - Math.max(ct, kt)) * (1 - Math.max(kr, probit(d, 200, 0.4)));
  return { dead, injured: Math.max(0, hurt - dead) };
}
root.Engine = { PSI, rainShare, dirtyModel, doseFlat, psiAt, windAt, arrival, reach, fluence, burn, tMax, brightness, heatDelivered, heatShare, promptDose, fireballMax, touchesGround, fireball, cloudCentre, cloudTop, cloudRadius, puff, rise, falloutModel, decay, doseBetween, harm, clamp, lerp, cdf,
  airHeight: (kt) => 240 * cbrt(kt) };
})(typeof window !== "undefined" ? window : globalThis);

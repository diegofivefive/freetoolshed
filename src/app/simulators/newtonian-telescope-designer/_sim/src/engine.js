// Telescope math. Lengths are millimetres and angles are radians unless a name says otherwise.
// No DOM code here, so the tests can load this file on its own.
"use strict";

var ENGINE = (function () {
  var DEG = Math.PI / 180, ARCSEC = DEG / 3600, ARCMIN = DEG / 60;
  var LAMBDA = 0.00055; // mm, green light

  // ---- Secondary mirror and tube ----

  /** Where the parts sit. z runs up the tube from the face of the primary. */
  function layout(d) {
    var F = d.aperture * d.ratio;
    var od = d.tubeId + 2 * d.wall;
    var throwLen = od / 2 + d.focuserHeight + d.focusAbove; // secondary to focal plane, along the light
    var zs = F - throwLen;
    var k = slope(d, F, 0);
    return {
      F: F, od: od, throwLen: throwLen, zs: zs, front: zs + d.frontLen, back: -d.backLen,
      tubeLen: zs + d.frontLen + d.backLen, offset: d.offset ? (d.secondary / 2) * k : 0,
      focalY: throwLen,
    };
  }
  /** Taper of the light cone (per unit length, one side) for a fully lit field of this diameter. */
  function slope(d, F, field) { return (d.aperture - field) / (2 * F); }

  /** Minor axis needed to light a field of this diameter fully. Exact for a 45 degree flat. */
  function secondaryFor(d, field, L) {
    var F = d.aperture * d.ratio, k = slope(d, F, field), r = field / 2 + k * L;
    return (2 * r) / (1 - k * k);
  }
  /** Diameter of the fully lit field, or a negative number when even the centre loses light. */
  function fullField(d, L) {
    var lo = -d.aperture / 2, hi = d.aperture * 0.95;
    if (secondaryFor(d, hi, L) < d.secondary) return hi;
    for (var i = 0; i < 50; i++) {
      var m = (lo + hi) / 2;
      if (secondaryFor(d, m, L) < d.secondary) lo = m; else hi = m;
    }
    return lo;
  }

  var GRID = (function () {
    var g = [], n = 41;
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var x = (2 * (i + 0.5)) / n - 1, y = (2 * (j + 0.5)) / n - 1;
      if (x * x + y * y <= 1) g.push(x, y);
    }
    return g;
  })();

  /**
   * Share of the primary's light that reaches a point (hx, hy) mm off centre on the
   * focal plane, and what blocks the rest. Traces a grid of rays past the front of the
   * tube, the secondary (shadow and reflection) and the drawtube.
   */
  function traced(d, lay, hx, hy, nativeAt) {
    var R = d.aperture / 2, F = lay.F, a = d.secondary / 2, off = lay.offset;
    var L = lay.throwLen, zs = lay.zs, tube = d.tubeId / 2, bore = d.focuserBore / 2;
    var barrel = d.focuserHeight + 5; // drawtube length
    var bottom = nativeAt + barrel; // drawtube's lower end, measured back from the focal plane
    var n = 0, ok = 0, lost = { front: 0, secondary: 0, drawtube: 0 };
    for (var i = 0; i < GRID.length; i += 2) {
      var x = GRID[i] * R, y = GRID[i + 1] * R;
      // The secondary's shadow on the way in.
      var sx = x - (zs * hx) / F, sy = y - (zs * hy) / F + off;
      if (sx * sx + sy * sy < a * a) continue;
      n++;
      var fx = x - (lay.front * hx) / F, fy = y - (lay.front * hy) / F;
      if (d.solidTube && fx * fx + fy * fy > tube * tube) { lost.front++; continue; }
      // On the way back: meet the tilted flat z = zs + y.
      var my = (hy - y) / F, t = (zs + y) / (1 - my); // y + my*t = t - zs
      var px = x + ((hx - x) * t) / F, py = y + my * t + off;
      if (px * px + py * py > a * a) { lost.secondary++; continue; }
      var u = 1 - bottom / F, bx = x + (hx - x) * u, by = y + (hy - y) * u;
      var v = 1 - Math.max(0, nativeAt) / F, tx = x + (hx - x) * v, ty = y + (hy - y) * v;
      if (bottom < L && (bx * bx + by * by > bore * bore || tx * tx + ty * ty > bore * bore)) { lost.drawtube++; continue; }
      ok++;
    }
    return { share: n ? ok / n : 0, clear: n / (GRID.length / 2), lost: lost };
  }
  /** Average illumination at h mm from the centre, around the circle. */
  function lit(d, lay, h, nativeAt) {
    if (!h) return traced(d, lay, 0, 0, nativeAt).share;
    return (traced(d, lay, 0, h, nativeAt).share + traced(d, lay, 0, -h, nativeAt).share + 2 * traced(d, lay, h, 0, nativeAt).share) / 4;
  }
  /** Curve from the centre out to max, as [mm, share]. */
  function litCurve(d, lay, max, nativeAt, steps) {
    var out = [];
    for (var i = 0; i <= (steps || 24); i++) {
      var h = (max * i) / (steps || 24);
      out.push([h, lit(d, lay, h, nativeAt)]);
    }
    return out;
  }
  function sample(curve, h) {
    var last = curve[curve.length - 1];
    if (h >= last[0]) return last[1];
    var i = Math.floor((h / last[0]) * (curve.length - 1)), a = curve[i], b = curve[i + 1];
    return a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0]);
  }

  // ---- Aberrations and resolution ----

  /** Length of the coma flare (tangential) at h mm off axis, on the focal plane, in mm. */
  function coma(h, N) { return (3 * h) / (16 * N * N); }
  /** Radius within which coma stays at or under Strehl 0.8. */
  function comaFree(N) { return 19.4 * LAMBDA * N * N * N; }
  function airyDiameter(N) { return 2.44 * LAMBDA * N; }
  function rayleigh(D) { return (1.22 * LAMBDA) / D / ARCSEC; }
  function dawes(D) { return 116 / D; }
  /** How far focus can move, end to end, before the wavefront is off by a quarter wave. */
  function focusZone(N) { return 4 * LAMBDA * N * N; }
  /** Focus error at the edge of a flat sensor or field, from the curved focal surface. */
  function curvature(h, F) { return (h * h) / (2 * F); }

  /** Contrast passed at spatial frequency v (0..1 of the cutoff) with a central obstruction e. */
  function mtf(v, e) {
    if (v >= 1) return 0;
    var A = (2 / Math.PI) * (Math.acos(v) - v * Math.sqrt(1 - v * v)), B = 0, C;
    if (e <= 0) return A;
    if (v < e) { var r = v / e; B = ((2 * e * e) / Math.PI) * (Math.acos(r) - r * Math.sqrt(1 - r * r)); }
    if (v <= (1 - e) / 2) C = -2 * e * e;
    else if (v < (1 + e) / 2) {
      var phi = Math.acos((1 + e * e - 4 * v * v) / (2 * e));
      C = ((2 * e) / Math.PI) * Math.sin(phi) + ((1 + e * e) / Math.PI) * phi
        - ((2 * (1 - e * e)) / Math.PI) * Math.atan(((1 + e) / (1 - e)) * Math.tan(phi / 2)) - 2 * e * e;
    } else C = 0;
    return (A + B + C) / (1 - e * e);
  }
  function j1(x) {
    var s = 0, n = 40;
    for (var i = 0; i < n; i++) { var t = ((i + 0.5) * Math.PI) / n; s += Math.cos(t - x * Math.sin(t)); }
    return s / n;
  }
  /** Brightness of the star image at x = pi*r/(lambda*N), 1 at the centre. */
  function airy(x, e) {
    if (x < 1e-4) return 1;
    var amp = (2 * j1(x)) / x;
    if (e > 0) amp = (amp - (e * 2 * j1(e * x)) / x) / (1 - e * e);
    return amp * amp;
  }

  // ---- Focus: where each eyepiece or camera needs the focal plane ----

  /** Barlow acting on a sensor or field stop `beyond` mm past its top. */
  function barlowAt(b, beyond) {
    if (!b || !b.factor || b.factor === 1) return { factor: 1, need: beyond };
    if (b.telecentric) return { factor: b.factor, need: beyond / (b.factor * b.factor) };
    var nominal = b.body + b.depth, f = nominal / (b.factor - 1); // lens power from its rated factor
    var s2 = b.body + b.depth + beyond, M = 1 + s2 / f;
    return { factor: M, need: s2 / M - b.depth };
  }
  /**
   * Height above the top of the drawtube where the primary's own focal plane has to be
   * for this combination to focus, and the total magnification of the focal length.
   */
  function train(item, barlow, corrector) {
    var beyond = item.back || 0, factor = 1, need;
    var b = barlowAt(barlow, beyond);
    need = b.need; factor = b.factor;
    if (corrector && corrector.factor) {
      if (!barlow || barlow.factor === 1) {
        need = Math.max(need, corrector.back || 0);
        if (item.kind === "eyepiece") need = corrector.eyepieceNeed;
      }
      need -= corrector.shift || 0;
      factor *= corrector.factor;
    }
    return { need: need, factor: factor };
  }
  /** Rack position for a train, and how it fails when it can't focus. */
  function focus(d, need) {
    var rack = d.focusAbove - need - d.extension;
    var res = { rack: rack, ok: rack >= -0.05 && rack <= d.travel + 0.05, short: 0, long: 0 };
    if (rack < 0) res.short = -rack;
    if (rack > d.travel) res.long = rack - d.travel;
    return res;
  }

  // ---- Eyepieces ----

  function eyepiece(d, ep, factor) {
    var F = d.aperture * d.ratio * factor, mag = F / ep.f;
    var stop = ep.stop || ep.f * ep.afov * DEG;
    return { mag: mag, exit: d.aperture / mag, tfov: 2 * Math.atan(stop / 2 / F), stop: stop, F: F, N: F / d.aperture };
  }

  // ---- Seeing faint things. Model: A. Crumey, MNRAS 442, 2600 (2014) ----

  var R1 = 6.505e-4, R2 = -8.461e-4, K1 = 7.633e-3, K2 = -7.174e-3;
  function luminance(mpsas) { return 10.8e4 * Math.pow(10, -0.4 * mpsas); }
  /** Background brightness in the eyepiece, cd/m2. through = share of light transmitted. */
  function eyeBackground(sky, exit, pupil, through) {
    var s = Math.min(exit, pupil) / pupil;
    return luminance(sky) * s * s * through;
  }
  function ricco(B) { B = Math.max(B, 1e-5); var r = R1 * Math.pow(B, -0.25) + R2; return Math.max(r, 1e-5) * Math.max(r, 1e-5); }
  function cInf(B) { B = Math.max(B, 1e-5); return Math.max(K1 * Math.pow(B, -0.25) + K2, 0.0027); }
  /**
   * Smallest contrast that shows for a patch of this apparent area (steradians). The field factor scales the
   * whole threshold (Crumey's equations 53 and 56). Below 1e-5 cd/m2 the eye needs a fixed amount of light, so
   * the contrast needed keeps rising as the background gets darker, as it does for stars in starLimit().
   */
  function threshold(B, area, field) {
    return field * Math.max(1, 1e-5 / B) * Math.pow(Math.pow(ricco(B) / area, 0.6) + Math.pow(cInf(B), 0.6), 1 / 0.6);
  }
  /** Faintest star, by magnification-dependent sky brightness. field = observer factor (2 is typical). */
  function starLimit(D, exit, pupil, sky, through, field) {
    var B = eyeBackground(sky, exit, pupil, through), b = Math.max(B, 1e-5);
    var dI = Math.SQRT2 * field * ricco(b) * b; // at the eye
    var gather = Math.pow(D / Math.max(exit, pupil), 2) * through;
    return -2.5 * Math.log10(dI / gather / 2.54e-6);
  }
  /** The same, for whichever is easier to see: the whole object or its brighter middle. */
  function bestPart(o, mag, exit, pupil, sky, through, field) {
    if (o.see) return visibility(o.see, mag, exit, pupil, sky, through, field).ratio; // judged by one detail, not the whole
    var best = visibility(o, mag, exit, pupil, sky, through, field).ratio;
    if (["galaxy", "globular", "nebula"].indexOf(o.kind) >= 0) [[0.4, 0.75], [0.15, 2]].forEach(function (q) { // share of the width, magnitudes fainter than the total
      best = Math.max(best, visibility({ mag: o.mag + q[1], w: o.w * q[0], h: o.h * q[0] }, mag, exit, pupil, sky, through, field).ratio);
    });
    return best;
  }
  /** How far an extended object stands above the threshold: ratio of contrast to threshold contrast. */
  function visibility(o, mag, exit, pupil, sky, through, field) {
    var areaSec = (Math.PI / 4) * o.w * o.h * 3600; // arcsec^2
    var sb = o.mag + 2.5 * Math.log10(areaSec);
    var contrast = Math.pow(10, -0.4 * (sb - sky));
    var B = eyeBackground(sky, exit, pupil, through);
    var area = (Math.PI / 4) * o.w * o.h * ARCMIN * ARCMIN * mag * mag;
    return { ratio: contrast / threshold(B, area, Math.SQRT2 * field), contrast: contrast, sb: sb };
  }

  // ---- Cameras ----

  function camera(d, cam, factor) {
    var F = d.aperture * d.ratio * factor;
    return {
      F: F, N: F / d.aperture, scale: cam.px / 1000 / F / ARCSEC,
      w: 2 * Math.atan(cam.w / 2 / F), h: 2 * Math.atan(cam.h / 2 / F),
      diag: Math.hypot(cam.w, cam.h), nx: Math.round((cam.w * 1000) / cam.px), ny: Math.round((cam.h * 1000) / cam.px),
    };
  }
  /** Electrons per second per pixel from a surface of this brightness (mag/arcsec2). */
  function rate(d, cam, scale, sb, through, clear, band) {
    var area = (Math.PI / 4) * d.aperture * d.aperture * 0.01 * clear; // cm2
    return 1000 * (band || (cam.mono ? 3000 : 900)) * area * Math.pow(10, -0.4 * sb) * scale * scale * cam.qe * through;
  }
  /** Shortest exposure where camera noise adds only 5% to the sky's own noise. */
  function subExposure(cam, skyRate) { return (10 * cam.rn * cam.rn) / skyRate; }

  // ---- Shooting while the sky moves ----
  /** How fast the sky slides past a telescope that stands still, arcsec per second. */
  function drift(dec) { return 15.041 * Math.cos((dec || 0) * DEG); }
  /** Share of the ideal result a stack keeps when it is made of shots this long. The rest is lost to camera noise. */
  function stackValue(cam, skyRate, sub) { return 1 / (1 + (cam.rn * cam.rn) / (skyRate * sub)); }
  /** Faintest star that stands out (7 times the noise) in one shot. rate22: electrons/s/pixel from a 22 mag/arcsec2 surface. blur, trail in arcsec. */
  function shotLimit(o) {
    var across = Math.max(2, (1.5 * o.blur) / o.scale), px = (Math.PI / 4) * across * across + (across * o.trail) / o.scale;
    var noise = px * (o.skyRate * o.sub + o.rn * o.rn), need = (49 + Math.sqrt(49 * 49 + 4 * 49 * noise)) / 2; // electrons
    return 22 - 2.5 * Math.log10(need / (0.8 * o.sub * (o.rate22 / (o.scale * o.scale))));
  }

  // ---- Weight and balance ----

  function glass(d) {
    var v = (Math.PI / 4) * d.aperture * d.aperture * d.thickness - (Math.PI / 4) * d.aperture * d.aperture * sagitta(d) / 2;
    return (v / 1000) * d.glassDensity / 1000; // kg
  }
  function sagitta(d) { return d.aperture / (16 * d.ratio); }
  function balance(d, lay, payloadKg, tubeDensity) {
    var parts = [], a = d.secondary;
    function add(name, kg, z) { parts.push({ name: name, kg: kg, z: z }); }
    var m = glass(d);
    add("Primary mirror", m, -d.thickness / 2);
    add("Mirror cell", 0.25 * m + 0.5 * Math.pow(d.aperture / 200, 2), -d.thickness - 20);
    if (d.solidTube) {
      var vol = (Math.PI / 4) * (lay.od * lay.od - d.tubeId * d.tubeId) * lay.tubeLen;
      add("Tube", (vol / 1e6) * tubeDensity, (lay.front + lay.back) / 2);
    } else {
      var s = Math.pow(d.aperture / 300, 2);
      add("Mirror box", 5.5 * s, (0.35 * d.aperture + lay.back) / 2);
      add("Truss poles", (8 * 0.32 * Math.max(200, lay.zs - 0.5 * d.aperture)) / 1000 * Math.min(1.4, d.aperture / 300), lay.zs / 2 + d.aperture * 0.1);
      add("Upper cage", 1.5 * s, lay.zs + d.frontLen / 2 - 20);
    }
    add("Secondary and spider", ((Math.PI / 4) * a * a * Math.SQRT2 * a * 0.17 * 2.23) / 1e6 + 0.3 * (d.aperture / 200), lay.zs + 20);
    add("Focuser", d.focuserKg, lay.zs);
    add("Finder", d.finderKg, lay.zs - 80);
    if (payloadKg) add("Eyepiece or camera", payloadKg, lay.zs);
    var kg = 0, mz = 0;
    parts.forEach(function (p) { kg += p.kg; mz += p.kg * p.z; });
    var z = mz / kg;
    return { parts: parts, kg: kg, z: z, fromBack: z - lay.back };
  }
  /** Eyepiece height for a Dobsonian that swings on its balance point. alt in degrees. */
  function stance(d, lay, bal, alt) {
    var r = Math.hypot(bal.fromBack, lay.od / 2), pivot = r + 110;
    var reach = lay.zs - bal.z, side = lay.od / 2 + d.focuserHeight;
    return { pivot: pivot, eye: pivot + reach * Math.sin(alt * DEG) + side * 0.35 * Math.cos(alt * DEG), swing: r };
  }

  // ---- Making the mirror ----

  function figure(d) {
    var R = 2 * d.aperture * d.ratio, r = d.aperture / 2;
    var gap = Math.pow(r, 4) / (8 * R * R * R); // sphere against paraboloid at the edge, touching at the centre
    return { radius: R, sagitta: sagitta(d), knife: (r * r) / R, wave: (2 * gap) / 4 / LAMBDA };
  }
  /** Starting point for the mirror cell. */
  function cellPoints(d) {
    var s = Math.pow(d.aperture / 25.4, 4) / Math.pow(d.thickness / 25.4, 2);
    return s < 2200 ? 3 : s < 5500 ? 6 : s < 16000 ? 9 : s < 85000 ? 18 : 27;
  }
  function transmission(d) { return d.reflectivity * d.reflectivity; }

  return {
    DEG: DEG, ARCSEC: ARCSEC, ARCMIN: ARCMIN, LAMBDA: LAMBDA,
    layout: layout, secondaryFor: secondaryFor, fullField: fullField, traced: traced, lit: lit, litCurve: litCurve, sample: sample,
    coma: coma, comaFree: comaFree, airyDiameter: airyDiameter, rayleigh: rayleigh, dawes: dawes, focusZone: focusZone, curvature: curvature,
    mtf: mtf, airy: airy, train: train, focus: focus, eyepiece: eyepiece,
    luminance: luminance, eyeBackground: eyeBackground, ricco: ricco, cInf: cInf, threshold: threshold, starLimit: starLimit, visibility: visibility, bestPart: bestPart,
    camera: camera, rate: rate, subExposure: subExposure, drift: drift, stackValue: stackValue, shotLimit: shotLimit, glass: glass, balance: balance, stance: stance, figure: figure, cellPoints: cellPoints,
    transmission: transmission,
  };
})();

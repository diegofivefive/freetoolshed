// Eclipse geometry from Besselian elements (Meeus, Elements of Solar Eclipses; Espenak's data).
// Pure functions, no DOM. t is hours of Terrestrial Time from the eclipse's t0.
"use strict";
var ENGINE = (function () {
  var D = Math.PI / 180, FLAT = 0.99664719, RE = 6378.137;
  // Clocks show UTC. TT - UTC has been 69.184 s since 2017, so real clock times need this value rather
  // than the delta T forecast printed with each set of elements.
  var CLOCK_DT = 69.184;

  function poly(c, t) { var r = 0; for (var i = c.length - 1; i >= 0; i--) r = r * t + c[i]; return r; }
  function rev(a) { return ((a % 360) + 360) % 360; }
  function wrap(a) { return rev(a + 180) - 180; }

  function msOf(e, t) { return Date.UTC(e.date[0], e.date[1], e.date[2]) + (e.t0 + t) * 3600e3 - CLOCK_DT * 1000; }
  function tOf(e, ms) { return (ms + CLOCK_DT * 1000 - Date.UTC(e.date[0], e.date[1], e.date[2])) / 3600e3 - e.t0; }

  // Everything about one instant at one place. Angles in degrees.
  function at(e, t, lat, lon, dT) {
    var u = Math.atan(FLAT * Math.tan(lat * D)), rs = FLAT * Math.sin(u), rc = Math.cos(u);
    if (Math.abs(lat) > 89.999) { rs = lat > 0 ? FLAT : -FLAT; rc = 0; }
    var d = poly(e.d, t) * D, H = (poly(e.mu, t) + lon - 0.00417807 * (dT === undefined ? CLOCK_DT : dT)) * D;
    var sd = Math.sin(d), cd = Math.cos(d), sH = Math.sin(H), cH = Math.cos(H);
    var xi = rc * sH, eta = rs * cd - rc * cH * sd, zeta = rs * sd + rc * cH * cd;
    var px = poly(e.x, t) - xi, py = poly(e.y, t) - eta, m = Math.hypot(px, py);
    var L1 = poly(e.l1, t) - zeta * e.f1, L2 = poly(e.l2, t) - zeta * e.f2, sum = L1 + L2;
    var sl = Math.sin(lat * D), cl = Math.cos(lat * D);
    var alt = Math.asin(sl * sd + cl * cd * cH) / D;
    return {
      t: t, m: m, L1: L1, L2: L2, px: px, py: py, zeta: zeta,
      sep: 2 * m / sum,                    // distance between centers, in Sun radii
      k: (L1 - L2) / sum,                  // Moon radius, in Sun radii
      pa: rev(Math.atan2(px, py) / D),     // direction of the Moon from the Sun, east of north
      mag: Math.max(0, (L1 - m) / sum),
      alt: alt, az: rev(Math.atan2(-cd * sH, sd * cl - cd * cH * sl) / D),
      q: Math.atan2(sH, Math.tan(lat * D) * cd - sd * cH) / D, // parallactic angle
      dec: d / D, H: wrap(H / D)
    };
  }

  // Share of the Sun's disc still showing, for a uniform disc.
  function uncovered(sep, k) {
    if (sep >= 1 + k) return 1;
    if (sep <= Math.abs(k - 1)) return k >= 1 ? 0 : 1 - k * k;
    var a = Math.acos(clamp((sep * sep + 1 - k * k) / (2 * sep), -1, 1)), b = Math.acos(clamp((sep * sep + k * k - 1) / (2 * sep * k), -1, 1));
    var area = a + k * k * b - 0.5 * Math.sqrt(Math.max(0, (-sep + 1 + k) * (sep + 1 - k) * (sep - 1 + k) * (sep + 1 + k)));
    return clamp(1 - area / Math.PI, 0, 1);
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  function minimize(f, a, b) {
    var g = 0.618033988749895, c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
    for (var i = 0; i < 50; i++) {
      if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); }
      else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
    }
    return (a + b) / 2;
  }
  function root(f, a, b) {
    var fa = f(a) < 0;
    for (var i = 0; i < 48; i++) { var c = (a + b) / 2; if ((f(c) < 0) === fa) a = c; else b = c; }
    return (a + b) / 2;
  }

  // Contact times and circumstances for a place. kind: total | annular | partial | none
  function local(e, lat, lon, dT) {
    var dist = function (t) { return at(e, t, lat, lon, dT).m; };
    var best = -3.5, bv = 9;
    for (var t = -3.5; t <= 3.5; t += 0.1) { var v = dist(t); if (v < bv) { bv = v; best = t; } }
    var tm = minimize(dist, best - 0.1, best + 0.1), s = at(e, tm, lat, lon, dT);
    var r = { max: tm, atMax: s, mag: s.mag, kind: "none", obsc: 1 - uncovered(s.sep, s.k) };
    if (s.m >= s.L1) { r.mag = 0; r.obsc = 0; return r; }
    r.kind = "partial";
    var pen = function (t) { var q = at(e, t, lat, lon, dT); return q.m - q.L1; };
    r.c1 = root(pen, tm - 3, tm); r.c4 = root(pen, tm, tm + 3);
    if (s.m < Math.abs(s.L2)) {
      r.kind = s.L2 < 0 ? "total" : "annular";
      if (r.kind === "total") r.mag = s.k;   // conventional: ratio of diameters
      var umb = function (t) { var q = at(e, t, lat, lon, dT); return q.m - Math.abs(q.L2); };
      r.c2 = root(umb, tm - 0.25, tm); r.c3 = root(umb, tm, tm + 0.25);
      r.dur = (r.c3 - r.c2) * 3600;
    }
    // Is any of it above the horizon?
    var up = false;
    for (var i = 0; i <= 24; i++) if (at(e, r.c1 + (r.c4 - r.c1) * i / 24, lat, lon, dT).alt > -0.6) up = true;
    r.up = up; r.upAtMax = s.alt > -0.6;
    return r;
  }

  // Where the shadow's axis meets the ground, or null.
  function axis(e, t, dT) {
    var x = poly(e.x, t), y = poly(e.y, t), d = poly(e.d, t) * D;
    var e2 = 1 - FLAT * FLAT, om = 1 / Math.sqrt(1 - e2 * Math.cos(d) * Math.cos(d)), y1 = om * y;
    var b1 = om * Math.sin(d), b2 = FLAT * om * Math.cos(d), B2 = 1 - x * x - y1 * y1;
    if (B2 < 0) return null;
    var B = Math.sqrt(B2), sp = B * b1 + y1 * b2, H = Math.atan2(x, B * b2 - y1 * b1);
    var phi1 = Math.asin(clamp(sp, -1, 1)), lat = Math.atan(Math.tan(phi1) / FLAT) / D;
    return { lat: lat, lon: wrap(H / D - poly(e.mu, t) + 0.00417807 * (dT === undefined ? CLOCK_DT : dT)) };
  }

  function step(lat, lon, bearing, km) {
    var a = km / RE, b = bearing * D, p = lat * D;
    var s = Math.asin(clamp(Math.sin(p) * Math.cos(a) + Math.cos(p) * Math.sin(a) * Math.cos(b), -1, 1));
    return { lat: s / D, lon: wrap(lon + Math.atan2(Math.sin(b) * Math.sin(a) * Math.cos(p), Math.cos(a) - Math.sin(p) * Math.sin(s)) / D) };
  }
  function bearing(a, b) {
    var p = a.lat * D, q = b.lat * D, l = (b.lon - a.lon) * D;
    return Math.atan2(Math.sin(l) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(l)) / D;
  }

  // Center line with the two edges of the path of totality (or annularity).
  function path(e) {
    var out = [], n = 90, a = null, b = null;
    for (var t = -3; t <= 3; t += 1 / 120) if (axis(e, t)) { if (a === null) a = t; b = t; }
    if (a === null) return out; // partial everywhere: the axis misses Earth
    for (var i = 0; i <= n; i++) {
      var tt = a + (b - a) * i / n, c = axis(e, tt), c2 = axis(e, Math.min(b, tt + 0.004)), c1 = axis(e, Math.max(a, tt - 0.004));
      if (!c || !c1 || !c2) continue;
      var br = bearing(c1, c2), edge = function (side) {
        var inside = function (km) {
          var p = step(c.lat, c.lon, br + side * 90, km);
          var f = function (x) { return at(e, x, p.lat, p.lon).m; }, tm = minimize(f, tt - 0.12, tt + 0.12), s = at(e, tm, p.lat, p.lon);
          return s.m < Math.abs(s.L2);
        };
        var lo = 0, hi = 700;
        for (var j = 0; j < 14; j++) { var mid = (lo + hi) / 2; if (inside(mid)) lo = mid; else hi = mid; }
        return Object.assign({ km: lo }, step(c.lat, c.lon, br + side * 90, lo));
      };
      out.push({ t: tt, c: c, l: edge(-1), r: edge(1) });
    }
    return out;
  }

  // Greatest share of the Sun covered at a place, for mapping. Below 0 outside the penumbra, NaN
  // when the Sun is down at that moment.
  function cover(e, lat, lon) {
    var dist = function (t) { return at(e, t, lat, lon).m; }, best = 0, bv = 9;
    for (var t = -2.5; t <= 2.5; t += 0.5) { var v = dist(t); if (v < bv) { bv = v; best = t; } }
    [best - 0.25, best + 0.25].forEach(function (x) { var y = dist(x); if (y < bv) { bv = y; best = x; } });
    var a = dist(best - 0.25), b = dist(best + 0.25), s = at(e, best + 0.125 * (a - b) / (a - 2 * bv + b), lat, lon);
    return s.alt < -0.6 ? NaN : s.m >= s.L1 ? (s.L1 - s.m) / (s.L1 + s.L2) : 1 - uncovered(s.sep, s.k);
  }

  // ---- Planets (Schlyter's low-precision elements, good to a few arcminutes) -------------------------
  var EL = {
    Mercury: [48.3313, 3.24587e-5, 7.0047, 5e-8, 29.1241, 1.01444e-5, 0.387098, 0.205635, 168.6562, 4.0923344368],
    Venus: [76.6799, 2.4659e-5, 3.3946, 2.75e-8, 54.891, 1.38374e-5, 0.72333, 0.006773, 48.0052, 1.6021302244],
    Mars: [49.5574, 2.11081e-5, 1.8497, -1.78e-8, 286.5016, 2.92961e-5, 1.523688, 0.093405, 18.6021, 0.5240207766],
    Jupiter: [100.4542, 2.76854e-5, 1.303, -1.557e-7, 273.8777, 1.64505e-5, 5.20256, 0.048498, 19.895, 0.0830853001],
    Saturn: [113.6634, 2.3898e-5, 2.4886, -1.081e-7, 339.3939, 2.97661e-5, 9.55475, 0.055546, 316.967, 0.0334442282]
  };
  function kepler(M, e) { var E = M + e * Math.sin(M); for (var i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
  function planets(ms) {
    var d = ms / 864e5 + 2440587.5 - 2451543.5, ec = (23.4393 - 3.563e-7 * d) * D;
    var ws = (282.9404 + 4.70935e-5 * d) * D, es = 0.016709 - 1.151e-9 * d, Es = kepler(rev(356.047 + 0.9856002585 * d) * D, es);
    var xv = Math.cos(Es) - es, yv = Math.sqrt(1 - es * es) * Math.sin(Es), rs = Math.hypot(xv, yv), ls = Math.atan2(yv, xv) + ws;
    var xs = rs * Math.cos(ls), ys = rs * Math.sin(ls);
    return Object.keys(EL).map(function (n) {
      var c = EL[n], N = (c[0] + c[1] * d) * D, i = (c[2] + c[3] * d) * D, w = (c[4] + c[5] * d) * D, E = kepler(rev(c[8] + c[9] * d) * D, c[7]);
      var a = c[6] * (Math.cos(E) - c[7]), b = c[6] * Math.sqrt(1 - c[7] * c[7]) * Math.sin(E), r = Math.hypot(a, b), v = Math.atan2(b, a) + w;
      var x = r * (Math.cos(N) * Math.cos(v) - Math.sin(N) * Math.sin(v) * Math.cos(i)) + xs, y = r * (Math.sin(N) * Math.cos(v) + Math.cos(N) * Math.sin(v) * Math.cos(i)) + ys, z = r * Math.sin(v) * Math.sin(i);
      var R = Math.hypot(x, y, z), ph = Math.acos(clamp((r * r + R * R - rs * rs) / (2 * r * R), -1, 1)) / D, l5 = 5 * Math.log10(r * R);
      var mag = { Mercury: -0.36 + l5 + 0.027 * ph + 2.2e-13 * Math.pow(ph, 6), Venus: -4.34 + l5 + 0.013 * ph + 4.2e-7 * ph * ph * ph, Mars: -1.51 + l5 + 0.016 * ph, Jupiter: -9.25 + l5 + 0.014 * ph, Saturn: -9 + l5 + 0.044 * ph }[n];
      return { name: n, ra: rev(Math.atan2(y * Math.cos(ec) - z * Math.sin(ec), x) / D), dec: Math.asin((y * Math.sin(ec) + z * Math.cos(ec)) / R) / D, mag: mag };
    });
  }
  function gmst(ms) { return rev(280.46061837 + 360.98564736629 * (ms / 864e5 + 2440587.5 - 2451545)); }
  function altAz(ra, dec, lat, lon, ms) {
    var H = (gmst(ms) + lon - ra) * D, d = dec * D, p = lat * D;
    return { alt: Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H)) / D, az: rev(Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(H) * Math.sin(p)) / D) };
  }

  return { CLOCK_DT: CLOCK_DT, at: at, local: local, uncovered: uncovered, axis: axis, path: path, cover: cover, planets: planets, altAz: altAz, msOf: msOf, tOf: tOf, wrap: wrap, rev: rev, clamp: clamp, minimize: minimize };
})();

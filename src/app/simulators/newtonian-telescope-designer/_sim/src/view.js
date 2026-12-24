// Draws what the eye or a camera would get: the eyepiece view, the photo, star shapes.
"use strict";

var VIEW = (function () {
  var E = ENGINE, TAU = Math.PI * 2;

  // ---- Small helpers ----
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s + 0x6d2b79f5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /** Gaussian blur of a w*h plane, in place. Three box passes, so any width costs the same. */
  function blur(p, w, h, sigma) {
    if (!(sigma > 0.35)) return p;
    var q = new Float32Array(p.length);
    if (sigma < 2.2) { // small: true kernel
      var R = Math.ceil(sigma * 3), k = [], sum = 0, i;
      for (i = -R; i <= R; i++) { var v = Math.exp((-i * i) / (2 * sigma * sigma)); k.push(v); sum += v; }
      for (i = 0; i < k.length; i++) k[i] /= sum;
      conv(p, q, w, h, k, R, 1, w); conv(q, p, w, h, k, R, w, 1);
      return p;
    }
    var ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1), r0 = Math.max(1, Math.round((ideal - 1) / 2));
    for (var n = 0; n < 3; n++) { box(p, q, w, h, r0, true); box(q, p, w, h, r0, false); }
    return p;
  }
  function conv(a, b, w, h, k, R, step, stride) {
    var len = step === 1 ? w : h, lines = step === 1 ? h : w;
    for (var l = 0; l < lines; l++) for (var i = 0; i < len; i++) {
      var s = 0;
      for (var j = -R; j <= R; j++) s += a[l * stride + clamp(i + j, 0, len - 1) * step] * k[j + R];
      b[l * stride + i * step] = s;
    }
  }
  function box(a, b, w, h, r, across) {
    var len = across ? w : h, lines = across ? h : w, step = across ? 1 : w, stride = across ? w : 1, d = 1 / (2 * r + 1);
    for (var l = 0; l < lines; l++) {
      var o = l * stride, s = 0, i;
      for (i = -r; i <= r; i++) s += a[o + clamp(i, 0, len - 1) * step];
      for (i = 0; i < len; i++) {
        b[o + i * step] = s * d;
        s += a[o + Math.min(len - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step];
      }
    }
  }

  // ---- What is in the sky around each target ----
  // field: { n, half (arcmin), lum: brightness as a ratio to a 22 mag/arcsec2 surface, rgb: color or null, stars: [x, y, mag, warmth] }
  // x runs east (left on a north-up chart) and y runs north, both in arcminutes.
  var fields = {};

  function noise2(r) {
    var g = new Float32Array(65 * 65);
    for (var i = 0; i < g.length; i++) g[i] = r();
    for (i = 0; i < 65; i++) { g[i * 65 + 64] = g[i * 65]; g[64 * 65 + i] = g[i]; } // so the pattern repeats without a seam
    return function (x, y) {
      x = ((x % 64) + 64) % 64; y = ((y % 64) + 64) % 64;
      var a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      var o = b * 65 + a;
      return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + 65] * (1 - u) + g[o + 66] * u) * v;
    };
  }
  /** A drawn stand-in with the right size, tilt and total brightness, for targets with no picture. */
  function sketch(t) {
    var n = 256, half = Math.max(t.frame / 2, t.w * 0.75), lum = new Float32Array(n * n), r = rng(hash(t.id)), nz = noise2(r);
    var pa = t.pa * E.DEG, c = Math.cos(pa), s = Math.sin(pa), sum = 0;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x = (0.5 - (i + 0.5) / n) * 2 * half, y = (0.5 - (j + 0.5) / n) * 2 * half;
      var along = x * s + y * c, across = x * c - y * s, a = along / (t.w / 2), b = across / (t.h / 2), q = Math.hypot(a, b), v = 0;
      var f = 0, amp = 0.5, k = 5 / t.w;
      for (var o = 0; o < 4; o++) { f += amp * nz(x * k + 9 * o, y * k + 5 * o); k *= 2; amp /= 2; }
      if (t.kind === "galaxy") { v = Math.exp(-4.2 * q) + 6 * Math.exp(-28 * q); if (t.arms) v *= 1 + 0.55 * Math.sin(2 * Math.atan2(b, a) - 5 * Math.log(q + 0.05)); }
      else if (t.kind === "globular") v = Math.pow(Math.max(0, Math.pow(1 + 60 * q * q, -1.5) - 0.0021), 1.25);
      else if (t.kind === "planetary") v = Math.exp(-Math.pow((q - 0.72) / 0.22, 2)) + (q < 0.72 ? 0.35 : 0);
      else if (t.kind === "cluster") v = 0;
      else v = Math.exp(-2.6 * q * q) * Math.pow(f * 1.5, 3) + (t.id === "m42" ? 2 * Math.exp(-90 * q * q) : 0);
      lum[j * n + i] = v; sum += v;
    }
    var total = (t.kind === "globular" ? 0.3 : 1) * Math.pow(10, -0.4 * (t.mag - 22)), px = Math.pow((2 * half * 60) / n, 2);
    if (sum) for (i = 0; i < lum.length; i++) lum[i] *= total / (sum * px);
    var stars = [], faint = null;
    if (t.kind === "cluster" || t.kind === "globular") {
      var count = t.kind === "cluster" ? 130 : 900, bright = t.kind === "cluster" ? t.mag + 2.2 : t.mag + 6.2;
      for (i = 0; i < count; i++) {
        var rad = (t.kind === "cluster" ? 0.22 * Math.abs(gauss(r)) : 0.09 / Math.sqrt(Math.pow(r(), -0.8) - 0.98)) * t.w, th = r() * TAU;
        if (rad < half) stars.push([rad * Math.cos(th), rad * Math.sin(th), bright + 6 * Math.pow(i / count, 0.45), r()]);
      }
    }
    if (t.kind === "globular") { faint = stars.filter(function (q) { return q[2] > 14.8; }); for (i = 0; i < 1400; i++) { rad = (0.09 / Math.sqrt(Math.pow(r(), -0.8) - 0.98)) * t.w; th = r() * TAU; if (rad < half) faint.push([rad * Math.cos(th), rad * Math.sin(th), 15 + 2.5 * Math.sqrt(r()), 0.3 + 0.4 * r()]); } }
    for (i = 0; i < 420; i++) stars.push([(r() * 2 - 1) * half, (r() * 2 - 1) * half, 16 - 9 * Math.pow(r(), 3.2) * Math.min(1, half / 40), r()]);
    return { n: n, half: half, lum: lum, rgb: null, stars: stars, faint: faint, sketch: true };
  }
  /** Unpack a picture of the sky (format in README.md). */
  function load(id, done) {
    var src = typeof FIELDS !== "undefined" && FIELDS[id];
    if (!src) return;
    var st = [], u = src.stars, i; // flat list: x, y in hundredths of an arcminute, magnitude and color in hundredths
    for (i = 0; i < u.length; i += 4) st.push([u[i] / 100, u[i + 1] / 100, u[i + 2] / 100, clamp(u[i + 3] / 200, 0, 1)]);
    // A globular's brightest stars are in the catalog; the thousands below them are drawn.
    if (fields[id].faint) st = st.concat(fields[id].faint);
    fields[id].stars = st;
    if (!src.img) return;
    var im = new Image();
    im.onload = function () {
      var n = im.width, cv = document.createElement("canvas"); cv.width = cv.height = n;
      var g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
      var d = g.getImageData(0, 0, n, n).data, lum = new Float32Array(n * n), rgb = new Float32Array(n * n * 3), top = Math.asinh(src.max / src.soft);
      for (i = 0; i < n * n; i++) {
        var R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], m = Math.max(R, G, B, 1), y = (R + G + B) / 3 / 255;
        lum[i] = src.soft * Math.sinh(Math.max(0, y - (src.floor || 0)) * top);
        rgb[i * 3] = R / m; rgb[i * 3 + 1] = G / m; rgb[i * 3 + 2] = B / m;
      }
      fields[id] = { n: n, half: src.half, lum: lum, rgb: rgb, stars: st };
      done();
    };
    im.src = src.img;
  }
  function field(t, done) {
    if (!fields[t.id]) { fields[t.id] = sketch(t); load(t.id, done || function () {}); }
    return fields[t.id];
  }
  function pick(f, x, y) { // brightness at x, y arcminutes
    var u = (0.5 - x / (2 * f.half)) * f.n - 0.5, v = (0.5 - y / (2 * f.half)) * f.n - 0.5;
    if (u < 0 || v < 0 || u >= f.n - 1 || v >= f.n - 1) return 0;
    var a = u | 0, b = v | 0, p = u - a, q = v - b, o = b * f.n + a, L = f.lum;
    return (L[o] * (1 - p) + L[o + 1] * p) * (1 - q) + (L[o + f.n] * (1 - p) + L[o + f.n + 1] * p) * q;
  }
  /** Smaller copy of a field, so a wide view does not skip over detail. */
  function shrink(f, minPx) {
    while (f.n > 64 && (2 * f.half) / f.n < minPx * 0.6) {
      if (!f.small) {
        var m = f.n >> 1, l = new Float32Array(m * m), c = f.rgb && new Float32Array(m * m * 3);
        for (var j = 0; j < m; j++) for (var i = 0; i < m; i++) {
          var o = 2 * j * f.n + 2 * i;
          l[j * m + i] = (f.lum[o] + f.lum[o + 1] + f.lum[o + f.n] + f.lum[o + f.n + 1]) / 4;
          if (c) for (var k = 0; k < 3; k++) c[(j * m + i) * 3 + k] = (f.rgb[o * 3 + k] + f.rgb[(o + 1) * 3 + k] + f.rgb[(o + f.n) * 3 + k] + f.rgb[(o + f.n + 1) * 3 + k]) / 4;
        }
        f.small = { n: m, half: f.half, lum: l, rgb: c, stars: f.stars };
      }
      f = f.small;
    }
    return f;
  }

  // ---- Moon and planets ----
  var tex = {};
  function texture(name, done) {
    if (tex[name] === undefined) {
      tex[name] = null;
      var im = new Image();
      im.onload = function () {
        var cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height;
        var g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
        tex[name] = { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data };
        done();
      };
      im.src = TEXTURES[name];
    }
    return tex[name];
  }
  function texel(t, u, v, out) {
    u = clamp(u, 0, t.w - 1.001); v = clamp(v, 0, t.h - 1.001);
    var a = u | 0, b = v | 0, p = u - a, q = v - b, o = (b * t.w + a) * 4, e = o + t.w * 4, d = t.d;
    for (var k = 0; k < 3; k++) out[k] = (d[o + k] * (1 - p) + d[o + 4 + k] * p) * (1 - q) + (d[e + k] * (1 - p) + d[e + 4 + k] * p) * q;
  }
  var TILT = { jupiter: 2, saturn: 20, mars: 10 }, FLAT = { jupiter: 0.935, saturn: 0.902, mars: 0.994 };
  /** Saturn's rings: how solid and how bright at this distance from the planet, in planet radii. */
  function ring(r, out) {
    var a = 0, b = 0;
    if (r > 1.24 && r < 1.527) { a = 0.14; b = 0.35; } // C
    else if (r >= 1.527 && r < 1.951) { a = 0.97; b = 0.93 - 0.18 * smooth(1.7, 1.53, r); } // B
    else if (r >= 1.951 && r < 2.027) { a = 0.12; b = 0.25; } // Cassini Division
    else if (r >= 2.027 && r < 2.269) { a = r > 2.209 && r < 2.219 ? 0.1 : 0.72; b = 0.68; } // A, with the Encke gap
    out[0] = a; out[1] = b;
  }
  /**
   * Fill three planes with the disc. scale = arcsec per pixel, cx, cy = centre in pixels.
   * phase: Moon only, degrees from new (0) to full (180) and on. Values are 0..1.
   */
  function disc(t, planes, w, h, scale, cx, cy, flip, phase, done) {
    var T = texture(t.id, done); if (!T) return false;
    var R = t.arcsec / 2 / scale, moon = t.id === "moon", out = [0, 0, 0], rg = [0, 0], sg = flip ? -1 : 1;
    if (t.id === "saturn") R = t.arcsec / 2 / scale;
    var flat = FLAT[t.id] || 1, B = (TILT[t.id] || 0) * E.DEG, sB = Math.sin(B), cB = Math.cos(B), reach = R * (t.id === "saturn" ? 2.3 : 1.02);
    var x0 = Math.max(0, Math.floor(cx - reach)), x1 = Math.min(w, Math.ceil(cx + reach)), y0 = Math.max(0, Math.floor(cy - reach)), y1 = Math.min(h, Math.ceil(cy + reach));
    var sun = (phase || 0) * E.DEG, sx = Math.sin(sun), sz = -Math.cos(sun); // sunlight direction seen from here
    var LON = { jupiter: 0.42, mars: 0.82, saturn: 0.5 }[t.id];
    // Sample the texture more than once per pixel when the disc is small.
    var ss = Math.max(1, Math.min(4, Math.ceil(120 / R)));
    for (var j = y0; j < y1; j++) for (var i = x0; i < x1; i++) {
      var sr = 0, sgx = 0, sb = 0;
      for (var a = 0; a < ss; a++) for (var b = 0; b < ss; b++) {
        var X = (sg * (i + (a + 0.5) / ss - cx)) / R, Y = (-sg * (j + (b + 0.5) / ss - cy)) / R;
        var red = 0, gre = 0, blu = 0, yy = Y / flat, r2 = X * X + yy * yy;
        if (r2 < 1) {
          var Z = Math.sqrt(1 - r2);
          if (moon) {
            texel(T, (X * 0.5 + 0.5) * T.w - 0.5, (0.5 - Y * 0.5) * T.h - 0.5, out);
            var mu0 = X * sx + Z * sz, m = mu0 <= 0 ? 0 : (2 * mu0) / (mu0 + Math.max(Z, 0.05)) * 0.5 + 0.5 * mu0;
            if (TEXTURES.moonNormals && mu0 > -0.12) m = relief(X, Y, Z, sx, sz, done, m);
            red = gre = blu = Math.pow(out[0] / 255, 1.5) * 2.1 * Math.min(1, m) + 0.004; red *= 1.0; gre *= 0.985; blu *= 0.95;
          } else {
            var ny = yy * cB + Z * sB, nz = -yy * sB + Z * cB; // tip the pole toward us
            texel(T, (((Math.atan2(X, nz) / TAU + LON) % 1) + 1) % 1 * T.w - 0.5, (0.5 - Math.asin(clamp(ny, -1, 1)) / Math.PI) * T.h - 0.5, out);
            var limb = 0.35 + 0.65 * Math.pow(Z, t.id === "mars" ? 0.5 : 0.75);
            if (t.id !== "saturn") { var gray = (out[0] + out[1] + out[2]) / 3, keep = t.id === "mars" ? 0.6 : 0.8; for (var q = 0; q < 3; q++) out[q] = gray + (out[q] - gray) * keep; } // the maps are more colorful than the eye sees
            red = Math.pow(out[0] / 255, 1.6) * limb * 1.05; gre = Math.pow(out[1] / 255, 1.6) * limb * (t.id === "mars" ? 1.1 : 1); blu = Math.pow(out[2] / 255, 1.6) * limb * 0.86;
          }
        }
        if (t.id === "saturn") {
          var rr = Math.hypot(X, Y / sB); ring(rr, rg);
          var front = Y < 0; // the near side of the rings passes in front of the ball
          if (rg[0] && (r2 >= 1 || front)) {
            var shade = !front && Math.abs(X - 0.12) < 0.98 && rr < 2.1 && r2 < 1.5 && X > 0 ? 0.25 : 1;
            red = red * (1 - rg[0]) + rg[0] * rg[1] * 0.86 * shade; gre = gre * (1 - rg[0]) + rg[0] * rg[1] * 0.78 * shade; blu = blu * (1 - rg[0]) + rg[0] * rg[1] * 0.62 * shade;
          }
        }
        sr += red; sgx += gre; sb += blu;
      }
      var o = j * w + i, d = 1 / (ss * ss);
      planes[0][o] += sr * d; planes[1][o] += sgx * d; planes[2][o] += sb * d;
    }
    return true;
  }
  /** Shade the Moon with its real slopes. */
  function relief(X, Y, Z, sx, sz, done, plain) {
    var N = texture("moonNormals", done); if (!N) return plain;
    var o = [0, 0, 0]; texel(N, (X * 0.5 + 0.5) * N.w - 0.5, (0.5 - Y * 0.5) * N.h - 0.5, o);
    var dx = (o[0] - 128) / 64, dy = (o[1] - 128) / 64, nx = X + dx, ny = Y + dy, nz = Z, l = Math.hypot(nx, ny, nz);
    var mu0 = (nx * sx + nz * sz) / l, day = smooth(-0.05, 0.03, X * sx + Z * sz);
    if (mu0 <= 0) return 0;
    return day * ((mu0 / (mu0 + Math.max(Z, 0.05))) + 0.5 * mu0);
  }
  /** Blur from the air and the mirror, as [core sigma, halo sigma, halo share], arcsec. */
  function psf(D, e, seeing) {
    var airy = (1.03 * E.LAMBDA) / D / E.ARCSEC, halo = 0.16 + 0.9 * e * e;
    return [Math.hypot(airy, seeing) / 2.355, (airy * 2.6 + seeing) / 2.355, halo];
  }
  function blurPsf(p, w, h, P, scale) {
    var wide = blur(new Float32Array(p), w, h, P[1] / scale); blur(p, w, h, P[0] / scale);
    for (var i = 0; i < p.length; i++) p[i] = p[i] * (1 - P[2]) + wide[i] * P[2];
  }

  // ---- Eyepiece ----
  var temp = document.createElement("canvas");
  function starColor(c) { return c < 0.3 ? "190,212,255" : c < 0.55 ? "240,243,255" : c < 0.75 ? "255,238,214" : "255,214,170"; }

  /**
   * s: { target, D, e, mag, tfov, exit, pupil, through, sky, observer, seeing, N, corrected, vanes, litAt(mmFrac), stopMm, focal, flip, phase, limit }
   * Bigger apparent fields draw a bigger circle, as they look at the eyepiece.
   */
  function eyepiece(cv, s, done) {
    var S = cv.width, g = cv.getContext("2d"), afov = clamp((s.tfov / E.DEG) * s.mag, 20, 115), radius = (S / 2 - 4) * Math.min(1, afov / 88);
    var whole = s.tfov / E.ARCMIN / 2, close = s.closer || 1, perPx = whole / (radius * close); // arcmin per canvas pixel
    radius = Math.min(radius * close, S / 2 - 4); var half = radius * perPx, part = half / whole; // the part of the field in the window
    var n = Math.min(460, Math.round(radius * 2)), step = (2 * half) / n, t = s.target, sg = s.flip ? -1 : 1, i, j, o;
    g.fillStyle = "#000"; g.fillRect(0, 0, S, S);
    var B = E.eyeBackground(s.sky, s.exit, s.pupil, s.through), ct = E.threshold(B, 1e9, Math.SQRT2 * s.observer); // for something large
    var bg = 0.035 + 0.17 * smooth(-5, -1.6, Math.log10(Math.max(B, 1e-5)));
    var im = new ImageData(n, n), px = im.data, solar = t.kind === "moon" || t.kind === "planet", edge = [];
    for (i = 0; i <= 64; i++) edge.push(s.litAt(i / 64));
    function vign(x, y) { return edge[Math.min(64, Math.round(Math.hypot(x, y) * part * 64))]; }

    if (solar) {
      var N = Math.min(700, Math.round(radius * 2)), P = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
      var sc = (2 * half * 60) / N, ok = disc(t, P, N, N, sc, N / 2, N / 2, s.flip, s.phase, done), K = psf(s.D, s.e, s.seeing * 0.55);
      im = new ImageData(N, N); px = im.data; n = N;
      if (ok) for (i = 0; i < 3; i++) blurPsf(P[i], N, N, K, sc);
      var dim = clamp(1.05 + 0.28 * Math.log10(Math.pow(Math.min(s.exit, s.pupil) / 1.6, 2)), 0.42, 1.25) * (t.id === "saturn" ? 0.92 : 1);
      for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
        o = j * N + i; var v0 = vign((2 * i) / N - 1, (2 * j) / N - 1);
        for (var c = 0; c < 3; c++) px[o * 4 + c] = 255 * Math.pow(clamp(P[c][o] * v0 * dim, 0, 1), 0.72) + 255 * bg * 0.35;
        px[o * 4 + 3] = 255;
      }
    } else {
      var f = shrink(field(t, done), step), L = new Float32Array(n * n), sky22 = Math.pow(10, -0.4 * (s.sky - 22));
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) L[j * n + i] = pick(f, sg * (half - (i + 0.5) * step), sg * (half - (j + 0.5) * step));
      // The dark-adapted eye trades detail for sensitivity: blur by a share of its summing area.
      var eyeBlur = 0.11 * Math.sqrt((4 * E.ricco(B)) / Math.max(E.cInf(B), 1e-3) / Math.PI) / s.mag / E.ARCMIN;
      blur(L, n, n, Math.hypot(eyeBlur, (s.seeing / 60) / 2.355) / step);
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
        o = j * n + i; var V = L[o] / sky22 / ct, vv = vign((2 * i) / n - 1, (2 * j) / n - 1);
        var a = bg * vv + smooth(0.5, 2.2, V) * 0.088 * Math.log(1 + V) * Math.sqrt(vv);
        a = 0.93 * (1 - Math.exp(-a * 1.25));
        px[o * 4] = 255 * a * 0.93; px[o * 4 + 1] = 255 * a * 0.985; px[o * 4 + 2] = 255 * a; px[o * 4 + 3] = 255;
      }
    }
    temp.width = temp.height = n; temp.getContext("2d").putImageData(im, 0, 0);
    g.save(); g.beginPath(); g.arc(S / 2, S / 2, radius, 0, TAU); g.clip();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(temp, S / 2 - radius, S / 2 - radius, radius * 2, radius * 2);
    var seen = 0;
    if (!solar) {
      var dpr = S / (cv.clientWidth || S), F0 = field(t, done), airy = (1.03 * E.LAMBDA) / s.D / E.ARCMIN;
      var spot = Math.hypot(airy, (s.seeing * 0.8) / 60) / perPx; // star disc on the canvas
      g.globalCompositeOperation = "lighter";
      F0.stars.forEach(function (q) {
        var over = s.limit - q[2]; if (over <= 0) return;
        var x = (-sg * q[0]) / half, y = (-sg * q[1]) / half, h = Math.hypot(x, y); if (h > 1) return;
        over += 2.5 * Math.log10(Math.max(0.05, edge[Math.round(h * part * 64)])); if (over <= 0) return;
        seen++;
        var X = S / 2 + x * radius, Y = S / 2 + y * radius, col = starColor(q[3]);
        var size = Math.max(spot * 0.6, (0.5 + 0.2 * Math.pow(over, 0.95)) * dpr), alpha = clamp(0.22 + over * 0.24, 0, 1);
        var tail = s.corrected ? 0 : E.coma(h * part * s.stopMm, s.N) / s.focal / E.ARCMIN / perPx;
        if (tail > size * 1.3 && over > 0.8) comet(g, X, Y, Math.atan2(y, x), tail, size, col, alpha); else dot(g, X, Y, size, col, alpha);
        if (over > 6.5) spikes(g, X, Y, (over - 6) * 5 * dpr, s.vanes, col, 0.35 * dpr);
      });
      g.globalCompositeOperation = "source-over";
    }
    g.restore();
    g.strokeStyle = "rgba(0,0,0,.8)"; g.lineWidth = 2; g.beginPath(); g.arc(S / 2, S / 2, radius, 0, TAU); g.stroke();
    return { stars: seen, sketch: !solar && !!field(t).sketch };
  }
  function dot(g, x, y, r, col, a) {
    var G = g.createRadialGradient(x, y, 0, x, y, r * 2.2);
    G.addColorStop(0, "rgba(255,255,255," + a + ")"); G.addColorStop(0.35, "rgba(" + col + "," + a * 0.75 + ")"); G.addColorStop(1, "rgba(" + col + ",0)");
    g.fillStyle = G; g.beginPath(); g.arc(x, y, r * 2.2, 0, TAU); g.fill();
  }
  /** A coma flare: rings of light, each larger and farther out than the last. */
  function comet(g, x, y, ang, len, size, col, a) {
    var steps = 9;
    for (var i = 0; i < steps; i++) {
      var q = (i + 0.5) / steps, r = (q * q * len) / 3, off = 2 * r;
      dot(g, x + Math.cos(ang) * off, y + Math.sin(ang) * off, Math.max(size * 0.8, r * 0.75), col, (a * 1.2 * (1 - 0.75 * q)) / Math.max(1.6, Math.pow(Math.max(size, r) / size, 1.4) * 1.6));
    }
  }
  function spikes(g, x, y, len, vanes, col, w) {
    if (!vanes) return;
    var n = vanes === 3 ? 6 : 4;
    for (var i = 0; i < n; i++) {
      var a = (i * TAU) / n + (vanes === 4 ? Math.PI / 4 : 0), G = g.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
      G.addColorStop(0, "rgba(" + col + ",.7)"); G.addColorStop(1, "rgba(" + col + ",0)");
      g.strokeStyle = G; g.lineWidth = Math.max(1, w); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
  }

  // ---- Camera ----
  /**
   * s: { target, D, e, scale (arcsec/pixel), nx, ny, zoom, minutes, rate22 (electrons/s/pixel from a 22 mag surface), sky, sub, rn, mono,
   *      seeing, focal, N, corrected, circle, vanes, litAt(mm), px (um), flat, flip, phase }
   */
  function camera(cv, s, done) {
    var W = cv.width, H = cv.height, g = cv.getContext("2d"), t = s.target, solar = t.kind === "moon" || t.kind === "planet";
    var viewW = s.nx / s.zoom, n = Math.max(24, Math.min(Math.round(viewW), W, 1000)), m = Math.max(16, Math.round((n * H) / W)), bin = viewW / n; // sensor pixels per drawn pixel
    var sc = s.scale * bin, sg = s.flip ? -1 : 1, P = [new Float32Array(n * m), new Float32Array(n * m), new Float32Array(n * m)], i, j, o, c;
    var im = new ImageData(n, m), px = im.data, r = rng(7);
    if (solar) {
      if (!disc(t, P, n, m, sc, n / 2, m / 2, s.flip, s.phase, done)) return {};
      var K = psf(s.D, s.e, s.seeing * 0.38);
      for (c = 0; c < 3; c++) {
        blurPsf(P[c], n, m, K, sc);
        var low = blur(new Float32Array(P[c]), n, m, (K[0] * 1.7) / sc); // the sharpening every planet photo gets
        for (i = 0; i < low.length; i++) { var v = P[c][i] + 1.1 * (P[c][i] - low[i]); px[i * 4 + c] = 255 * Math.pow(clamp(v, 0, 1), 0.68); px[i * 4 + 3] = 255; }
      }
    } else {
      var f = shrink(field(t, done), sc / 60), secs = s.minutes * 60, per = s.rate22 * bin * bin * secs, bgE = per * Math.pow(10, -0.4 * (s.sky - 22));
      var rn2 = s.rn * s.rn * bin * bin * Math.max(1, secs / s.sub), hx = n / 2, hy = m / 2, k = sc / 60, tint = f.rgb;
      for (j = 0; j < m; j++) for (i = 0; i < n; i++) {
        var x = -sg * (i + 0.5 - hx) * k, y = -sg * (j + 0.5 - hy) * k, L = pick(f, x, y) * per; o = j * n + i;
        if (!L) continue;
        if (tint) {
          var q = (clamp(((0.5 - y / (2 * f.half)) * f.n) | 0, 0, f.n - 1) * f.n + clamp(((0.5 - x / (2 * f.half)) * f.n) | 0, 0, f.n - 1)) * 3, mean = (tint[q] + tint[q + 1] + tint[q + 2]) / 3 || 1;
          P[0][o] = (L * tint[q]) / mean; P[1][o] = (L * tint[q + 1]) / mean; P[2][o] = (L * tint[q + 2]) / mean;
        } else P[0][o] = P[1][o] = P[2][o] = L;
      }
      var fwhm = Math.hypot(s.seeing, (1.03 * E.LAMBDA) / s.D / E.ARCSEC, 0.6), sig = Math.max(0.42, fwhm / sc / 2.355);
      if (fwhm / 60 > (3 * f.half) / f.n) for (c = 0; c < 3; c++) blur(P[c], n, m, sig);
      // A telescope that stands still smears everything along east and west, which is across this picture.
      var smear = (s.trail || 0) / sc, dash = Math.max(1, Math.min(120, Math.ceil(smear / Math.max(0.8, sig * 0.8)))), half = Math.round((smear - 1) / 2);
      if (half >= 1) for (c = 0; c < 3; c++) { var sm = new Float32Array(n * m); box(P[c], sm, n, m, half, true); P[c].set(sm); }
      var bright = [];
      f.stars.forEach(function (q) {
        var X = (-sg * q[0]) / k + hx, Y = (-sg * q[1]) / k + hy; if (X < -9 - smear || Y < -9 || X > n + 9 + smear || Y > m + 9) return;
        var flux = (s.rate22 / (s.scale * s.scale)) * secs * Math.pow(10, -0.4 * (q[2] - 22)), w = q[3], col = [0.82 + 0.45 * w, 1, 1.3 - 0.62 * w];
        var mm = (Math.hypot(X - hx, Y - hy) * bin * s.px) / 1000, bad = s.corrected && mm < s.circle / 2 ? 0 : (E.coma(mm, s.N) / s.focal / E.ARCSEC / sc) * (s.corrected ? 0.4 : 1);
        for (c = 0; c < dash; c++) splat(P, n, m, X + (dash > 1 ? ((c + 0.5) / dash - 0.5) * smear : 0), Y, flux / dash, col, Math.max(sig, (smear / dash) * 0.5), bad, Math.atan2(Y - hy, X - hx));
        if (q[2] < 9 && smear < 12) bright.push([X, Y, q[2], w]);
      });
      // Without dark frames the sensor's own pattern adds up instead of averaging out. Typical size, for illustration.
      var pat = null;
      if (!s.darks) {
        var shots = Math.max(1, secs / s.sub), r2 = rng(11), reach = Math.round((s.slide || 0) / sc / 2); pat = new Float32Array(n * m);
        for (i = 0; i < pat.length; i++) pat[i] = s.rn * shots * (0.3 * bin * gauss(r2) + (r2() < 0.0004 ? 40 * (0.3 + r2()) : 0));
        if (reach >= 1) { var run = new Float32Array(n * m); box(pat, run, n, m, Math.min(reach, n), true); pat = run; } // lining up drifting shots drags it into streaks
      }
      // A color sensor gives half its pixels to green and a quarter each to red and blue, so those are noisier.
      // Noise, falloff toward the corners, then the stretch every deep-sky photo gets.
      var noise = Math.sqrt(bgE + rn2), soft = Math.max(3.2 * noise, 1e-6), top = Math.asinh(Math.max(250, (peak(P[1]) / soft) * 1.6)), full = s.full * bin * bin * Math.max(1, secs / s.sub);
      for (j = 0; j < m; j++) for (i = 0; i < n; i++) {
        o = j * n + i; var vv = s.litAt((Math.hypot(i + 0.5 - hx, j + 0.5 - hy) * bin * s.px) / 1000), one = gauss(r);
        for (c = 0; c < 3; c++) {
          var sgn = Math.min(P[c][o], full) * vv, sd = Math.sqrt(sgn + bgE * vv + rn2) * (s.mono ? 1 : c === 1 ? 1.41 : 2), e1 = sgn + sd * (s.mono ? one : gauss(r)) + (pat ? pat[o] : 0), val;
          if (s.flat) val = e1 / Math.max(vv, 0.05); else val = e1 - bgE * (1 - vv);
          px[o * 4 + c] = 255 * clamp(0.085 + (0.93 * Math.asinh(Math.max(-0.35, val / soft))) / top, 0, 1);
        }
        if (s.mono) { var gy = (px[o * 4] + px[o * 4 + 1] + px[o * 4 + 2]) / 3; px[o * 4] = px[o * 4 + 1] = px[o * 4 + 2] = gy; }
        px[o * 4 + 3] = 255;
      }
    }
    temp.width = n; temp.height = m; temp.getContext("2d").putImageData(im, 0, 0);
    g.imageSmoothingEnabled = W / n < 3; g.imageSmoothingQuality = "high"; g.drawImage(temp, 0, 0, W, H);
    if (!solar && s.vanes) {
      g.globalCompositeOperation = "lighter";
      bright.forEach(function (b) { spikes(g, (b[0] * W) / n, (b[1] * H) / m, ((9.5 - b[2]) * 7 * W) / 900 * Math.sqrt(s.zoom), s.vanes, starColor(b[3]), W / 800); });
      g.globalCompositeOperation = "source-over";
    }
    return { sketch: !solar && !!field(t).sketch };
  }
  /** Brightness near the top of the range, ignoring the few brightest points (stars). */
  function peak(p) { var a = []; for (var i = 0; i < p.length; i += 37) a.push(p[i]); a.sort(function (x, y) { return x - y; }); return a[Math.floor(a.length * 0.985)] || 0; }
  function splat(P, w, h, x, y, flux, col, sig, tail, ang) {
    var steps = tail > sig * 1.5 ? 7 : 1;
    for (var q = 0; q < steps; q++) {
      var u = (q + 0.5) / steps, rr = steps > 1 ? (u * u * tail) / 3 : 0, X = x + 2 * rr * Math.cos(ang), Y = y + 2 * rr * Math.sin(ang), s = Math.hypot(sig, rr * 0.7);
      var amp = flux / steps / (TAU * s * s), R = Math.ceil(s * Math.min(6, 2.6 + 0.35 * Math.log(1 + amp))), x0 = Math.max(0, Math.floor(X - R)), x1 = Math.min(w - 1, Math.ceil(X + R)), y0 = Math.max(0, Math.floor(Y - R)), y1 = Math.min(h - 1, Math.ceil(Y + R));
      for (var j = y0; j <= y1; j++) for (var i = x0; i <= x1; i++) {
        var d2 = ((i + 0.5 - X) * (i + 0.5 - X) + (j + 0.5 - Y) * (j + 0.5 - Y)) / (s * s); if (d2 * s * s > R * R) continue; var v = amp * (Math.exp(-d2 / 2) + 0.004 / (1 + d2 * d2 * 0.05)), o = j * w + i;
        P[0][o] += v * col[0]; P[1][o] += v * col[1]; P[2][o] += v * col[2];
      }
    }
  }

  // ---- Star shapes ----
  /** One star, hugely magnified. span = arcsec across. Mixes the coma flare with the blur from air and mirror. */
  function star(cv, o) {
    var n = cv.width, g = cv.getContext("2d"), p = new Float32Array(n * n), per = o.span / n, tail = o.coma / per, i, j;
    if (tail > 1) {
      var R = 28, A = 72;
      for (i = 0; i < R; i++) for (j = 0; j < A; j++) {
        var q = Math.sqrt((i + 0.5) / R), th = (j / A) * TAU, rr = (q * q * tail) / 3;
        if (q < o.e) continue;
        var x = n / 2 + rr * (2 + Math.cos(2 * th)) * Math.cos(o.ang) - rr * Math.sin(2 * th) * Math.sin(o.ang), y = n / 2 + rr * (2 + Math.cos(2 * th)) * Math.sin(o.ang) + rr * Math.sin(2 * th) * Math.cos(o.ang);
        x -= (tail / 3) * Math.cos(o.ang); y -= (tail / 3) * Math.sin(o.ang);
        if (x > 0 && y > 0 && x < n - 1 && y < n - 1) p[(y | 0) * n + (x | 0)] += 1;
      }
      blur(p, n, n, o.blur / per / 2.355);
    } else for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
      var d = Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2) * per;
      p[j * n + i] = o.airy ? E.airy((Math.PI * d * E.ARCSEC * o.D) / E.LAMBDA, o.e) : Math.exp((-d * d) / (2 * Math.pow(o.blur / 2.355, 2)));
    }
    if (o.pixel > per * 1.5) { // sampled by camera pixels
      var k = o.pixel / per, z = new Float32Array(n * n), sum = {}, key, off = n / 2 - k / 2;
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) { key = Math.floor((i - off) / k) + "," + Math.floor((j - off) / k); (sum[key] = sum[key] || [0, 0]); sum[key][0] += p[j * n + i]; sum[key][1]++; }
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) { key = Math.floor((i - off) / k) + "," + Math.floor((j - off) / k); z[j * n + i] = sum[key][0] / sum[key][1]; }
      p = z;
    }
    var max = 0; for (i = 0; i < p.length; i++) max = Math.max(max, p[i]);
    var im = new ImageData(n, n);
    for (i = 0; i < p.length; i++) { var v = 255 * Math.pow(p[i] / max, o.gamma || 0.6); im.data[i * 4] = v; im.data[i * 4 + 1] = v * 0.97; im.data[i * 4 + 2] = v * 0.9; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
  }

  return { eyepiece: eyepiece, camera: camera, star: star, field: field };
})();

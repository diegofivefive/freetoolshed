// Turns the geometry at one moment into the scene the renderer draws.
"use strict";
var SKY = (function () {
  var D = Math.PI / 180, SUN_AU = 0.26656; // the Sun's angular radius in degrees at 1 au (959.63 arcseconds)
  function refraction(alt) { return alt < -1.5 ? 0 : 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D) / 60; }
  function airmass(alt) { var a = Math.max(alt, -0.5); return 1 / (Math.sin(a * D) + 0.50572 * Math.pow(a + 6.07995, -1.6364)); }
  function sunRadius(ms) { var g = (357.529 + 0.98560028 * (ms / 864e5 + 2440587.5 - 2451545)) * D; return SUN_AU / (1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g)); }
  function starColor(bv) { return bv < 0 ? [0.8, 0.88, 1] : bv < 0.6 ? [1, 0.98, 0.95] : bv < 1.2 ? [1, 0.88, 0.7] : [1, 0.75, 0.52]; }
  function scene(e, place, t) {
    var a = ENGINE.at(e, t, place.lat, place.lon), ms = ENGINE.msOf(e, t), alt = a.alt + refraction(a.alt), X = airmass(alt);
    var pa = a.pa * D, mx = a.sep * Math.sin(pa), my = a.sep * Math.cos(pa);
    var stars = ENGINE.planets(ms).map(function (p) { return { name: p.name, planet: true, ra: p.ra, dec: p.dec, mag: p.mag, c: p.name === "Mars" ? [1, 0.7, 0.5] : [1, 0.96, 0.88] }; });
    DATA.stars.forEach(function (s) { if (s[2] < 2.2) stars.push({ name: s[4], ra: s[0], dec: s[1], mag: s[2], c: starColor(s[3]) }); });
    stars = stars.map(function (s) {
      var h = ENGINE.altAz(s.ra, s.dec, place.lat, place.lon, ms); s.alt = h.alt + refraction(h.alt); s.az = h.az;
      s.d = GL.dirOf(s.az, s.alt); s.ext = Math.pow(10, -0.4 * 0.16 * (airmass(s.alt) - 1)); return s;
    }).filter(function (s) { return s.alt > 2; }).sort(function (x, y) { return x.mag - y.mag; });
    return {
      at: a, ms: ms, lat: place.lat, alt: alt, az: a.az, sun: GL.dirOf(a.az, alt), sd: sunRadius(ms), k: a.k, mx: mx, my: my,
      px: a.px, py: a.py, sum: a.L1 + a.L2, unc: ENGINE.uncovered(a.sep, a.k), left: GL.slivers(mx, my, a.k), look: e.look, stars: stars,
      sunUp: ENGINE.clamp((alt + 7) / 9, 0.02, 1),
      tsun: [0.0464, 0.108, 0.265].map(function (b) { return Math.exp(-(b * 0.6 + 0.045) * (X - 1)); }).map(function (x) { return x * ENGINE.clamp((alt + 1.2) / 0.8, 0, 1); })
    };
  }
  return { scene: scene, refraction: refraction, sunRadius: sunRadius };
})();

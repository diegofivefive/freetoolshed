// Exposure and framing math. Brightness is a power of two, "Q", as in NASA's Solar Eclipse Exposure
// Guide (Espenak, NASA/TP-2004-212762, table 23): shutter = f^2 / (ISO * 2^Q).
"use strict";
var PHOTO = (function () {
  var D = Math.PI / 180;
  var SUN_Q = 24.5;           // the bare Sun: the table's filtered values with the filter's stops added back
  var FILTERS = { none: 0, nd4: 13.3, nd5: 16.6 };
  var CORONA = [[0.1, 7], [0.2, 5], [0.5, 3], [1, 1], [2, 0], [4, -1], [8, -3]];
  // Subjects a photographer aims for. filter: whether the solar filter is on.
  var SUBJECTS = [
    { id: "partial", name: "Partial Sun", q: SUN_Q - FILTERS.nd5, filter: true },
    { id: "beads", name: "Baily's beads", q: 12, filter: false },
    { id: "chromo", name: "Chromosphere", q: 11, filter: false },
    { id: "prom", name: "Prominences", q: 9, filter: false },
    { id: "c01", name: "Inner corona (0.1 radius out)", q: 7, filter: false },
    { id: "c02", name: "Diamond ring, corona at 0.2", q: 5, filter: false },
    { id: "c05", name: "Corona at 0.5", q: 3, filter: false },
    { id: "c1", name: "Corona at 1 radius", q: 1, filter: false },
    { id: "c2", name: "Corona at 2 radii", q: 0, filter: false },
    { id: "c4", name: "Corona at 4 radii", q: -1, filter: false },
    { id: "land", name: "Landscape in totality", q: -3, filter: false }
  ];
  var SENSORS = {
    ff: { name: "Full frame", w: 36, h: 24, px: 6000 },
    apsc: { name: "APS-C (Nikon, Sony, Fuji)", w: 23.5, h: 15.6, px: 6000 },
    apscc: { name: "APS-C (Canon)", w: 22.3, h: 14.9, px: 6000 },
    mft: { name: "Micro Four Thirds", w: 17.3, h: 13, px: 5184 },
    one: { name: "1-inch", w: 13.2, h: 8.8, px: 5472 },
    phone: { name: "Phone (equivalent focal length)", w: 34.6, h: 26, px: 4032 }
  };
  var SHUTTERS = [30, 15, 8, 4, 2, 1, 1 / 2, 1 / 4, 1 / 8, 1 / 15, 1 / 30, 1 / 60, 1 / 125, 1 / 250, 1 / 500, 1 / 1000, 1 / 2000, 1 / 4000, 1 / 8000];

  function shutter(q, f, iso) { return f * f / (iso * Math.pow(2, q)); }
  // Stops above (+) or below (-) the table's exposure for something of brightness q.
  function stops(q, s) { return Math.log2(s.t * s.iso / (s.f * s.f)) + q - FILTERS[s.filter]; }
  function nearest(t) { return SHUTTERS.reduce(function (a, b) { return Math.abs(Math.log2(b / t)) < Math.abs(Math.log2(a / t)) ? b : a; }); }
  function fmtShutter(t) { return t >= 0.75 ? (t >= 10 ? Math.round(t) : +t.toFixed(1)) + " s" : "1/" + Math.round(1 / t) + " s"; }
  function fov(mm, focal) { return 2 * Math.atan(mm / 2 / focal) / D; }
  // Sun on the sensor; sd is its angular radius in degrees.
  function sunSize(sensor, focal, sd) {
    var mm = 2 * focal * Math.tan(sd * D);
    return { mm: mm, px: mm / sensor.w * sensor.px, ofHeight: mm / Math.min(sensor.w, sensor.h) };
  }
  // Drift in pixels when the camera doesn't track.
  function drift(sensor, focal, dec, t) { return focal * Math.tan(15.041 / 3600 * D * t * Math.cos(dec * D)) / sensor.w * sensor.px; }
  function maxShutter(sensor, focal, dec, px) { return px / drift(sensor, focal, dec, 1); }
  // Longest lens that keeps an arc of `deg` plus a margin inside the long side.
  function focalForArc(sensor, deg) { return deg >= 170 ? 0 : sensor.w / 2 / Math.tan(deg / 2 * D); }
  function coronaQ(r) { // r: distance from the limb in Sun radii
    if (r <= CORONA[0][0]) return 7 + (0.1 - Math.max(r, 0)) * 15;
    for (var i = 1; i < CORONA.length; i++) if (r <= CORONA[i][0]) {
      var a = CORONA[i - 1], b = CORONA[i], u = Math.log(r / a[0]) / Math.log(b[0] / a[0]);
      return a[1] + (b[1] - a[1]) * u;
    }
    return -3 - 2.2 * Math.log2(r / 8);
  }
  function verdict(st) { return st > 3 ? "blown" : st > 1.5 ? "bright" : st >= -1.5 ? "good" : st >= -3.5 ? "dim" : "dark"; }
  return { SUN_Q: SUN_Q, FILTERS: FILTERS, SUBJECTS: SUBJECTS, SENSORS: SENSORS, SHUTTERS: SHUTTERS, shutter: shutter, stops: stops, nearest: nearest, fmtShutter: fmtShutter, fov: fov, sunSize: sunSize, drift: drift, maxShutter: maxShutter, focalForArc: focalForArc, coronaQ: coronaQ, verdict: verdict };
})();

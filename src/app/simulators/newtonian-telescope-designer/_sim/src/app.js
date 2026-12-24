// State, controls and panels.
"use strict";

(function () {
  var E = ENGINE, $ = function (id) { return document.getElementById(id); };
  function by(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // ---- State ----
  var BASE = {
    preset: "dob8", unit: "in", tab: "scope", hold: "ratio",
    aperture: 203.2, ratio: 6, thickness: 30, glass: "boro", reflectivity: 0.91,
    secondary: 47, offset: true, vanes: 4,
    focuser: "std2", focuserBore: 50.8, focuserHeight: 70, travel: 45, focusAbove: 22, extension: 0,
    tube: "steel", tubeId: 230, wall: 0.8, frontLen: 170, backLen: 90,
    corrector: "none", barlow: "none", eyepieces: [], eyepiece: "", custom: [], camera: "asi585", myCam: { w: 23.5, h: 15.7, px: 3.76, back: 17.5 },
    sky: 20.5, seeing: 2, pupil: 6.5, observer: 2, target: "m31", phase: 95, flip: false,
    mount: "none", minutes: 20, sub: 1, subAuto: true, oneShot: false, zoom: 1, flat: true, darks: true, alt: 60, closer: 1, person: 1750, finderKg: 0.5,
  };
  var S = {}, pinned = null, C = null, P = null; // current design, pinned design, and what was worked out for each

  function applyPreset(st, id) {
    var p = by(DATA.PRESETS, id), k; if (!p) return;
    st.corrector = "none"; st.barlow = "none"; st.extension = 0; st.zoom = st.closer = 1;
    ["glass", "reflectivity", "vanes", "offset"].forEach(function (q) { st[q] = BASE[q]; });
    for (k in p) if (["id", "name", "note", "mode"].indexOf(k) < 0) st[k] = Array.isArray(p[k]) ? p[k].slice() : p[k];
    setFocuser(st, st.focuser); setTube(st, st.tube); st.preset = id; st.mount = p.mount || "none"; st.subAuto = true; st.oneShot = false; st.minutes = st.mount === "none" ? 20 : 180;
  }
  function setFocuser(st, id) { var f = by(DATA.FOCUSERS, id); st.focuser = id; if (f) { st.focuserBore = f.bore; st.focuserHeight = f.height; st.travel = f.travel; } }
  function setTube(st, id) { var t = by(DATA.TUBES, id); st.tube = id; st.wall = t.wall; }

  function pack(st) { var o = {}; for (var k in BASE) if (JSON.stringify(st[k]) !== JSON.stringify(BASE[k])) o[k] = st[k]; return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  /** Read a saved or shared design. Only known names with the right type and a sane size get in. */
  function unpack(s) {
    try {
      var o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))))), st = JSON.parse(JSON.stringify(BASE)), k;
      for (k in BASE) {
        if (!(k in o) || typeof o[k] !== typeof BASE[k] || Array.isArray(o[k]) !== Array.isArray(BASE[k])) continue;
        if (typeof o[k] === "number" && !(LIMITS[k] ? isFinite(o[k]) : Math.abs(o[k]) < 1e5)) continue;
        st[k] = LIMITS[k] ? Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], o[k])) : o[k];
      }
      st.custom = st.custom.filter(function (e) { return e && e.f > 0 && e.afov > 0; }).slice(0, 20).map(function (e) { return customEyepiece(+e.f, +e.afov, +e.barrel === 2 ? 2 : 1.25, +e.stop || 0); });
      st.eyepieces = st.eyepieces.filter(function (id) { return findEyepiece(st, id); }).slice(0, 12);
      st.secondary = Math.min(st.secondary, 0.8 * st.aperture);
      for (k in CAM_LIMITS) st.myCam[k] = +st.myCam[k] > 0 ? Math.min(CAM_LIMITS[k][1], Math.max(CAM_LIMITS[k][0], +st.myCam[k])) : BASE.myCam[k];
      [["glass", "GLASS"], ["tube", "TUBES"], ["corrector", "CORRECTORS"], ["barlow", "BARLOWS"], ["target", "TARGETS"], ["mount", "MOUNTS"]].forEach(function (q) { if (!by(DATA[q[1]], st[q[0]])) st[q[0]] = BASE[q[0]]; });
      if (["scope", "eye", "cam", "perf", "sheet"].indexOf(st.tab) < 0) st.tab = "scope";
      return st.eyepieces.length ? st : null;
    } catch (e) { return null; }
  }
  var LIMITS = {
    aperture: [60, 1016], ratio: [2.5, 12], thickness: [8, 120], reflectivity: [0.8, 0.99], secondary: [12, 420], focuserHeight: [15, 200], travel: [5, 150], focusAbove: [-20, 200], extension: [0, 120],
    tubeId: [70, 1200], frontLen: [40, 700], backLen: [20, 400], sky: [16.5, 22], seeing: [0.5, 6], pupil: [3, 8], phase: [10, 180], minutes: [1, 1200], sub: [0.02, 600], zoom: [1, 12], closer: [1, 8], alt: [0, 90], person: [1000, 2100],
    observer: [1, 4], wall: [0.3, 30], focuserBore: [25, 110], finderKg: [0, 5],
  };
  var CAM_LIMITS = { w: [1, 60], h: [1, 60], px: [0.5, 30], back: [0.5, 150] };
  /** The barrel limits the field: about 27 mm in 1.25-inch and 46 mm in 2-inch. */
  function customEyepiece(f, afov, barrel, stop) { stop = Math.min(stop || f * afov * E.DEG, barrel === 2 ? 46 : 27); return { id: "my-" + f + "-" + afov + "-" + barrel, brand: "Custom", name: "My eyepiece", f: f, afov: afov, barrel: barrel, stop: stop, kg: 0.3, kind: "eyepiece" }; }
  function findEyepiece(st, id) { return by(DATA.EYEPIECES, id) || by(st.custom, id); }
  function epName(e) { return e.f + " mm " + (e.brand === "Zoom" || e.brand === "Custom" ? (e.brand === "Zoom" ? "zoom" : "custom") : e.brand + (e.name === "Standard" ? "" : " " + e.name)); }

  // ---- Working everything out ----
  function design(st) {
    var t = by(DATA.TUBES, st.tube), f = by(DATA.FOCUSERS, st.focuser), d = {};
    ["aperture", "ratio", "thickness", "reflectivity", "secondary", "offset", "vanes", "focuserBore", "focuserHeight", "travel", "focusAbove", "extension", "tubeId", "wall", "frontLen", "backLen", "finderKg"].forEach(function (k) { d[k] = st[k]; });
    d.solidTube = t.solid; d.tubeDensity = t.density; d.glassDensity = by(DATA.GLASS, st.glass).density; d.focuserKg = f ? f.kg : 0.8;
    return d;
  }
  function work(st) {
    var d = design(st), c = { st: st, d: d, lay: E.layout(d) };
    c.corr = by(DATA.CORRECTORS, st.corrector); c.barlow = by(DATA.BARLOWS, st.barlow); c.cc = c.corr.factor ? c.corr : null;
    c.cam = st.camera === "my" ? Object.assign({ id: "my", name: "My camera", rn: 2, qe: 0.7, kg: 0.5, kind: "camera" }, st.myCam) : by(DATA.CAMERAS, st.camera) || DATA.CAMERAS[0];
    c.eps = st.eyepieces.map(function (id) { return findEyepiece(st, id); }).filter(Boolean);
    c.ep = findEyepiece(st, st.eyepiece) || c.eps[0];
    c.e = d.secondary / d.aperture; c.through = E.transmission(d) * (1 - c.e * c.e) * 0.95;
    c.full = E.fullField(d, c.lay.throwLen);
    var b = c.barlow.factor > 1 ? c.barlow : null;
    c.camCC = c.cc && Math.hypot(c.cam.w, c.cam.h) > 15 ? c.cc : null; // small planet cameras go in without the corrector
    function row(item, bar) { var t = E.train(item, bar, item.kind === "camera" ? c.camCC : c.cc); return { item: item, barlow: bar, t: t, f: E.focus(d, t.need) }; }
    c.rows = c.eps.map(function (e) { return row(e, null); });
    if (b) c.rows.push(row(c.ep, b));
    c.rows.push(row(c.cam, null)); if (b) c.rows.push(row(c.cam, b));
    c.epTrain = row(c.ep, b); c.camTrain = row(c.cam, b);
    c.mainN = c.d.ratio * (c.cc ? c.cc.factor : 1);
    var reach = Math.max(24, Math.hypot(c.cam.w, c.cam.h) / 2 / c.camTrain.t.factor + 1);
    c.curve = E.litCurve(d, c.lay, reach, c.epTrain.t.need + d.extension, 22); c.camCurve = E.litCurve(d, c.lay, reach, c.camTrain.t.need + d.extension, 22);
    c.view = E.eyepiece(d, c.ep, c.epTrain.t.factor);
    c.photo = E.camera(d, c.cam, c.camTrain.t.factor);
    c.limit = E.starLimit(d.aperture, c.view.exit, st.pupil, st.sky, c.through, st.observer) - Math.max(0, 0.25 * Math.log2(st.seeing / 2));
    c.best = E.starLimit(d.aperture, 1, st.pupil, st.sky, c.through, st.observer);
    c.bal = E.balance(d, c.lay, c.ep.kg + (c.cc ? c.cc.kg : 0), d.tubeDensity);
    c.stand = E.stance(d, c.lay, c.bal, st.alt); c.zenith = E.stance(d, c.lay, c.bal, 90);
    c.target = by(DATA.TARGETS, st.target); c.shot = shooting(c, st.subAuto ? 0 : st.sub);
    return c;
  }
  /** Everything about single shots and stacking for the camera, target and mount. sub = 0 picks the length. */
  function shooting(c, sub) {
    var st = c.st, t = c.target, p = c.photo, m = by(DATA.MOUNTS, st.mount), clear = 1 - c.e * c.e, o = { mount: m };
    o.sky = E.rate(c.d, c.cam, p.scale, st.sky, E.transmission(c.d) * 0.95, clear);
    o.rate22 = E.rate(c.d, c.cam, p.scale, 22, E.transmission(c.d) * 0.95, clear);
    o.move = t.id === "moon" ? E.drift(0) - 0.55 : E.drift(t.dec); // the Moon's own motion takes a little off
    o.slip = o.move * m.error;
    o.blur = Math.hypot(st.seeing, E.rayleigh(c.d.aperture), 2 * p.scale);
    o.sharp = o.slip ? Math.min(m.max, o.blur / o.slip) : m.max; // a trail as long as the star is wide
    var enough = Math.max(1, E.subExposure(c.cam, o.sky));
    o.best = Math.min(o.sharp, m.id === "none" ? m.max : Math.max(enough, m.id === "eq" ? 30 : 5));
    o.sub = Math.min(m.max, sub || o.best); o.trail = o.slip * o.sub; o.trailPx = o.trail / p.scale;
    o.frames = Math.max(1, Math.round((st.minutes * 60) / o.sub)); o.value = E.stackValue(c.cam, o.sky, o.sub);
    o.limit = E.shotLimit({ blur: o.blur, trail: o.trail, scale: p.scale, skyRate: o.sky, rate22: o.rate22, rn: c.cam.rn, sub: o.sub });
    var F = typeof FIELDS !== "undefined" && FIELDS[t.id], hw = (p.w / E.ARCMIN) * 50, hh = (p.h / E.ARCMIN) * 50, n = 0;
    if (F) { for (var i = 0; i < F.stars.length; i += 4) if (Math.abs(F.stars[i]) < hw && Math.abs(F.stars[i + 1]) < hh && F.stars[i + 2] / 100 < o.limit) n++; o.guide = n; for (i = 2, n = 0; i < F.stars.length; i += 4) n = Math.max(n, F.stars[i] / 100); o.more = o.limit > n; } // more: the catalog stops before the shot does
    o.cross = p.w / E.ARCSEC / o.move; // seconds to cross the frame
    var size = t.arcsec || Math.min(t.w * 60, 0.7 * (p.w / E.ARCSEC)); o.pass = Math.max(0.2 * o.cross, o.cross - size / o.move);
    return o;
  }
  /** Light left at h mm from the centre of a field, after a Barlow or corrector has spread it out. The drawtube cuts more when the focus sits higher, so cameras have their own curve. */
  function litAt(c, h, factor, curve) { curve = curve || c.curve; return E.sample(curve, h / factor) / (curve[0][1] || 1); }

  // ---- Numbers as text ----
  function r(x, k) { x = Number(x); return (x + (x < 0 ? -1e-9 : 1e-9)).toFixed(k === undefined ? 0 : k); } // the nudge makes 4.35 round up, as people expect
  function len(mm, st) { var u = (st || S).unit; if (u === "in") { var v = mm / 25.4; return r(v, Math.abs(v) < 10 ? 2 : 1) + " in"; } return r(mm, Math.abs(mm) < 60 && Math.abs(mm - Math.round(mm)) > 0.049 ? 1 : 0) + " mm"; }
  function big(mm) { return S.unit === "in" ? r(mm / 25.4, 1) + " in" : mm > 1500 ? r(mm / 1000, 2) + " m" : r(mm) + " mm"; }
  function angle(rad) { var m = rad / E.ARCMIN; return m >= 60 ? r(m / 60, 2) + "°" : m >= 1.5 ? r(m, m < 10 ? 1 : 0) + "′" : r(m * 60, 0) + "″"; }
  function kg(x) { return S.unit === "in" ? r(x * 2.2046, x < 5 ? 1 : 0) + " lb" : r(x, x < 10 ? 1 : 0) + " kg"; }
  function pc(x, k) { return r(x * 100, k || 0) + "%"; }
  function secs(t) { return t < 1 ? r(t, 2) + " s" : t < 100 ? r(t) + " s" : r(t / 60) + " min"; }

  // ---- Checks ----
  function nextSize(mm) { for (var i = 0; i < DATA.SECONDARIES.length; i++) if (DATA.SECONDARIES[i] >= mm - 0.3) return DATA.SECONDARIES[i]; return Math.ceil(mm / 5) * 5; }
  /** Set the focus height so every eyepiece and the camera reach focus. Returns the extension still needed. */
  function planFocus(c) {
    var need = c.rows.map(function (q) { return q.t.need; }), hi = Math.max.apply(0, need), lo = Math.min.apply(0, need);
    var above = Math.ceil(hi + 4); // a little spare inward travel
    return { above: above, spread: hi - lo, fits: above - lo <= c.d.travel };
  }
  /** Would a secondary this size leave the photo's corners too dark? */
  function cornerNeeds(c, size) {
    var d = Object.assign({}, c.d, { secondary: size }), lay = E.layout(d), up = c.camTrain.t.need + d.extension;
    return E.lit(d, lay, Math.hypot(c.cam.w, c.cam.h) / 2 / c.camTrain.t.factor, up) / (E.lit(d, lay, 0, up) || 1) < 0.6;
  }
  /** Move the focus and keep the field that was lit. */
  function raiseFocus(c, above) {
    S.focusAbove = above; S.extension = 0;
    var d = design(S), w = E.secondaryFor(d, Math.max(8, Math.min(c.full, 20)), E.layout(d).throwLen); if (S.secondary < w - 0.3) S.secondary = nextSize(w);
  }
  function checks(c) {
    var out = [], d = c.d, st = c.st, L = c.lay.throwLen;
    function add(level, title, text, label, fix) { out.push({ level: level, title: title, text: text, label: label, fix: fix }); }
    var bad = c.rows.filter(function (q) { return !q.f.ok; }), plan = planFocus(c), x0 = d.extension;
    var stuck = x0 ? bad.filter(function (q) { return q.f.short && q.f.rack + x0 >= 0; }) : [], short = bad.filter(function (q) { return q.f.short && stuck.indexOf(q) < 0; }); // stuck: fine once the extension is off
    if (short.length) {
      add("bad", short.map(nameRow).join(", ") + (short.length > 1 ? " can't" : " can't") + " reach focus", "Focus falls " + len(Math.max.apply(0, short.map(function (q) { return q.f.short; }))) + " too low. Moving the primary mirror up the tube brings focus out, which also needs a slightly larger secondary.",
        "Move the mirror up", function () { raiseFocus(c, plan.above); });
    }
    var long = bad.filter(function (q) { return q.f.long; });
    if (long.length && !short.length) {
      // Rack position each one would have with no extension: a tube of length t works while that less t stays within the travel.
      var racks = long.map(function (q) { return q.f.rack + x0; }), least0 = Math.max.apply(0, racks) - d.travel, most = Math.min.apply(0, racks), size = Math.ceil((least0 + 3) / 5) * 5; if (size > most) size = Math.ceil(least0);
      var one = size <= most, all = one && c.rows.every(function (q) { return q.f.rack + x0 - size >= 0; }), these = long.length > 1 ? "these" : "this one";
      add("warn", "An extension tube is needed for " + long.map(nameRow).join(", "), "Focus sits " + len(Math.max.apply(0, long.map(function (q) { return q.f.long; }))) + " beyond the focuser's travel. " + (one ? "Use " + len(size) + " of extension" + (x0 ? " in all, in place of the " + len(x0) + " fitted now," : "") + " for " + these + (all ? "." : ", and take it off for the rest.") : "No single length suits them all. The longest needs at least " + len(Math.ceil(least0)) + "."),
        one && size <= LIMITS.extension[1] && size !== x0 ? "Fit " + len(size) + " of extension" : "", function () { S.extension = size; });
    }
    if (stuck.length) {
      // Taking the extension off can overshoot the other way: then a shorter one is the answer, one that suits every row if there is one.
      var fits = function (rows) { var q = rows.map(function (o) { return o.f.rack + x0; }), lo = Math.max(0, Math.max.apply(0, q) - d.travel), hi = Math.min.apply(0, q), t = lo ? Math.ceil((lo + 3) / 5) * 5 : 0; if (t > hi) t = Math.ceil(lo); return t <= hi ? t : -1; };
      var swap = fits(c.rows), many = stuck.length > 1; if (swap < 0) swap = fits(stuck);
      add("warn", stuck.map(nameRow).join(", ") + (many ? " need" : " needs") + (swap > 0 ? " a shorter extension" : swap ? " a different extension each" : " the extension taken off"), "With the " + len(x0) + " extension fitted, focus falls below the focuser. " + (swap > 0 ? "With " + len(swap) + " in its place, " + (many ? "they reach" : "it reaches") + " focus." : swap ? "No single length suits them all." : "Without it, " + (many ? "they reach" : "it reaches") + " focus."),
        swap < 0 || long.length ? "" : swap ? "Fit " + len(swap) + " of extension" : "Remove the extension", function () { S.extension = swap; });
    }
    if (!bad.length) add("ok", "Everything reaches focus", "Each eyepiece and the camera focus within the " + len(d.travel) + " of travel.");

    var least = E.secondaryFor(d, 0, L);
    if (d.secondary < least) add("bad", "The secondary is too small", "It cuts off part of the main mirror even in the middle of the view, so this works like a " + len(d.aperture * d.secondary / least) + " telescope.", "Use " + len(nextSize(E.secondaryFor(d, 10, L))), function () { S.secondary = nextSize(E.secondaryFor(d, 10, L)); });
    else if (c.e > 0.36) {
      var less = nextSize(E.secondaryFor(d, 10, L));
      add("warn", "The secondary shades " + pc(c.e) + " of the mirror's width", "Fine detail on planets loses contrast. A longer focal ratio, a lower focuser or a smaller lit field would let you shrink it." + (less >= d.secondary ? " It can't go much smaller here." : cornerNeeds(c, less) ? " Your camera's corners need this size, though." : ""),
        less < d.secondary && !cornerNeeds(c, less) ? "Shrink it to " + len(less) : "", function () { S.secondary = less; });
    }
    else add("ok", "The secondary suits the mirror", "It shades " + pc(c.e) + " of the width and " + pc(c.e * c.e, 1) + " of the light, and fully lights the middle " + len(Math.max(0, c.full)) + " of the view.");

    var half = Math.hypot(c.cam.w, c.cam.h) / 2, corner = litAt(c, half, c.camTrain.t.factor, c.camCurve);
    if (corner < 0.6) {
      var want = d.secondary, dd = design(S), base = c.camTrain.t.factor, up = c.camTrain.t.need + d.extension;
      while (want < d.aperture * 0.5) { want = nextSize(want + 1); dd.secondary = want; var lay = E.layout(dd); if (E.lit(dd, lay, half / base, up) / (E.lit(dd, lay, 0, up) || 1) >= 0.7) break; }
      var works = want < d.aperture * 0.5;
      add("warn", "Photo corners get " + pc(corner) + " of the light", "With the " + c.cam.name.replace(/ \(.*/, "") + ". Flat frames even it out, but the corners stay noisier." + (works ? " A larger secondary helps, at the cost of a little contrast on planets." : "") + (works ? "" : " A larger secondary alone won't fix it: the tube or focuser is in the way, or the sensor is too big."), works ? "Use " + len(want) + " secondary" : "", works ? function () { S.secondary = want; } : null);
    }
    var edge = E.traced(d, c.lay, 0, Math.min(23, c.view.stop / 2 / c.epTrain.t.factor), 0);
    if (edge.lost.front > 60) add("warn", "The front of the tube clips the view", "Light for the edge of the field is blocked by the tube's rim. A wider or shorter front end fixes it.", "Widen the tube to " + len(d.tubeId + 20), function () { S.tubeId = d.tubeId + 20; });
    if (d.tubeId < d.aperture + 12) add("warn", "The tube is tight around the mirror", "Leave about " + len(12) + " on each side for the mirror cell and for warm air to escape.", "Use " + len(Math.ceil(d.aperture + 26)) + " inside", function () { S.tubeId = Math.ceil(S.aperture + 26); });
    if (d.frontLen < d.tubeId * 0.45) add("warn", "Little tube in front of the focuser", "Street light can reach the focuser directly. Lengthen the front, or line it with a dark shield.", "Lengthen to " + len(Math.round(d.tubeId * 0.6)), function () { S.frontLen = Math.round(S.tubeId * 0.6); });
    var bigEp = c.eps.filter(function (e) { return e.barrel > 1.5; });
    if (d.focuserBore < 45 && bigEp.length) add("bad", "2-inch eyepieces won't fit this focuser", bigEp.map(epName).join(", ") + (bigEp.length > 1 ? " need" : " needs") + " a 2-inch focuser.", "Fit a 2-inch focuser", function () { setFocuser(S, "low2"); });

    if (d.focuserBore < 45 && c.cc) add("bad", "The coma corrector won't fit this focuser", "Coma correctors are made for 2-inch focusers.", "Fit a 2-inch focuser", function () { setFocuser(S, "low2"); });
    if (d.ratio < 5.05 && !c.cc) add("warn", "Stars will flare toward the edge", "At f/" + r(d.ratio, 1) + ", coma stays hidden only within " + len(2 * E.comaFree(d.ratio)) + " at the center. " + (d.focuserBore < 45 ? "Coma correctors need a 2-inch focuser, so on a small telescope most people accept the flare." : "A coma corrector fixes the rest."), d.focuserBore < 45 ? "" : "Add a corrector", function () { S.corrector = c.st.tab === "cam" ? "cc1" : "cc115"; });
    if (c.cc && d.ratio < c.cc.minN) add("warn", "Faster than the corrector likes", "This type is usually rated for f/" + c.cc.minN + " and slower.");
    if (c.camCC && Math.hypot(c.cam.w, c.cam.h) > c.cc.circle + 1 && c.camTrain.t.factor <= c.cc.factor) add("warn", "The sensor is wider than the corrected circle", "The corrector cleans up about " + len(c.cc.circle) + ". This sensor measures " + len(Math.hypot(c.cam.w, c.cam.h)) + " corner to corner.");
    var waste = c.eps.filter(function (e) { return E.eyepiece(d, e, c.cc ? c.cc.factor : 1).exit > st.pupil + 0.3; });
    if (waste.length) { var ex = E.eyepiece(d, waste[0], c.cc ? c.cc.factor : 1).exit; add("warn", epName(waste[0]) + " wastes light", "Its beam is " + r(ex, 1) + " mm wide and your pupil opens to " + r(st.pupil, 1) + " mm, so you use only " + len(d.aperture * st.pupil / ex) + " of the mirror. The view is still bright and wide."); }
    if (c.zenith.eye > S.person * 0.935) add("warn", "You need a step to reach the eyepiece", "Pointing straight up, it is " + big(c.zenith.eye) + " off the ground, about " + big(c.zenith.eye - S.person * 0.935) + " above your eyes.");
    return out.sort(function (a, b) { var o = { bad: 0, warn: 1, ok: 2 }; return o[a.level] - o[b.level]; });
  }
  function nameRow(q) { return (q.item.kind === "camera" ? q.item.name.replace(/ \(.*/, "") : q.item.f + " mm eyepiece") + (q.barlow ? " with Barlow" : ""); }

  // ---- Controls ----
  function mm(k, label, step, hint) { return { k: k, label: label, step: step || 1, len: true, hint: hint }; }
  function field(o) {
    var L = o.range || LIMITS[o.k], unit = o.len ? (S.unit === "in" ? "in" : "mm") : o.unit || "", v = S[o.k];
    var lo = L[0], hi = L[1]; if (o.max) hi = o.max; if (o.k === "secondary") hi = Math.round(Math.min(hi, 0.6 * S.aperture)); if (o.min !== undefined) lo = o.min;
    return '<div class="f"><div class="top"><label for="n-' + o.k + '">' + o.label + '</label><span class="num"><input type="number" id="n-' + o.k + '" data-num="' + o.k + '"' + (o.len ? ' data-len="1"' : "") + ' data-dec="' + (o.dec || 0) + '" step="any" value="' + show(o.k, o.len, o.dec) + '">' + unit + '</span></div>' +
      '<input type="range" data-range="' + o.k + '" min="' + lo + '" max="' + hi + '" step="' + (o.step || 1) + '" value="' + v + '" aria-label="' + o.label + '">' + (o.hint ? '<p class="hint">' + o.hint + "</p>" : "") + "</div>";
  }
  function show(k, isLen, dec) { var v = k === "focal" ? S.aperture * S.ratio : S[k]; return isLen ? (S.unit === "in" ? String(+(v / 25.4).toFixed(2)) : String(+v.toFixed(1))) : String(+v.toFixed(dec === undefined ? 2 : dec)); }
  function choose(k, label, list, value) {
    var groups = {}, html = "";
    list.forEach(function (o) { var g = o.group || o.brand || ""; (groups[g] = groups[g] || []).push('<option value="' + esc(o.id) + '"' + (o.id === value ? " selected" : "") + ">" + esc(o.label || o.name) + "</option>"); });
    for (var g in groups) html += g ? '<optgroup label="' + esc(g) + '">' + groups[g].join("") + "</optgroup>" : groups[g].join("");
    return '<label class="f"><span class="top">' + label + '</span><select data-pick="' + k + '">' + html + "</select></label>";
  }
  function chips(k, vals, fmt) { return '<div class="chips">' + vals.map(function (v) { return '<button type="button" data-set="' + k + '" data-v="' + v + '" aria-pressed="' + (Math.abs(S[k] - v) < 0.6) + '">' + fmt(v) + "</button>"; }).join("") + "</div>"; }
  function toggle(k, label) { return '<label class="sw"><input type="checkbox" data-check="' + k + '"' + (S[k] ? " checked" : "") + "><span>" + label + "</span></label>"; }

  var open = { primary: true, secondary: true };
  function controls() {
    var c = C, inch = function (v) { return Math.round(v / 25.4 * 10) / 10 + ""; };
    var pre = by(DATA.PRESETS, S.preset);
    function sec(id, title, sum, body) { return "<details data-sec=\"" + id + "\"" + (open[id] ? " open" : "") + "><summary><span>" + title + '</span><small data-sum="' + id + '">' + sum + '</small></summary><div class="in">' + body + "</div></details>"; }
    var skyName = DATA.SKIES.reduce(function (a, b) { return Math.abs(b[0] - S.sky) < Math.abs(a[0] - S.sky) ? b : a; });
    var html = '<div class="start">' + choose("preset", "Start from a design", (pre ? [] : [{ id: "", name: "Your own design" }]).concat(DATA.PRESETS), S.preset) + '<p class="hint">' + (pre ? pre.note : "Your own design") + "</p></div>";
    html += sec("primary", "Main mirror", sums().primary,
      field(mm("aperture", "Diameter", 1)) + chips("aperture", [114.3, 152.4, 203.2, 254, 304.8, 406.4, 508], function (v) { return S.unit === "in" ? inch(v) + " in" : Math.round(v); }) +
      field({ k: "ratio", label: "Focal ratio", step: 0.05, dec: 2, unit: "f/", min: 2.8, max: 10 }) +
      '<div class="f"><div class="top"><label for="n-focal">Focal length</label><span class="num"><input type="number" id="n-focal" data-num="focal" data-len="1" step="any" value="' + show("focal", true) + '">' + S.unit + '</span></div></div>' +
      choose("hold", "Changing the diameter keeps", [{ id: "ratio", name: "the focal ratio" }, { id: "focal", name: "the focal length" }], S.hold) +
      field(mm("thickness", "Thickness", 1)) + '<div class="two">' + choose("glass", "Glass", DATA.GLASS, S.glass) + field({ k: "reflectivity", label: "Coating", step: 0.01, dec: 2, min: 0.85, max: 0.98 }) + "</div>");
    html += sec("secondary", "Secondary mirror", sums().secondary,
      field(mm("secondary", "Width (minor axis)", 0.5)) + '<p class="hint" data-live="sechint"></p>' +
      '<div class="chips">' + [10, 15, 20, 28].map(function (v) { return '<button type="button" data-lit="' + v + '">Light ' + (S.unit === "in" ? r(v / 25.4, 1) + " in" : v + " mm") + "</button>"; }).join("") + "</div>" +
      choose("vanes", "Spider", [{ id: "4", name: "4 straight vanes" }, { id: "3", name: "3 straight vanes" }, { id: "0", name: "Curved (no spikes)" }], String(S.vanes)) + toggle("offset", "Offset away from the focuser"));
    html += sec("focuser", "Focuser and extension", sums().focuser,
      choose("focuser", "Type", DATA.FOCUSERS.concat(by(DATA.FOCUSERS, S.focuser) ? [] : [{ id: S.focuser, name: "My focuser" }]), S.focuser) + field(mm("focuserHeight", "Height, racked in", 1)) + field(mm("travel", "Travel", 1)) +
      field({ k: "focusAbove", label: "Focus above the racked-in focuser", step: 1, len: true, min: -10, max: 120, hint: "Set by how far up the tube the main mirror sits. Cameras need more, eyepieces less." }) + field({ k: "extension", label: "Extension tube", step: 1, len: true, max: 100 }) +
      '<button type="button" class="btn wide-btn" data-act="plan">Set it so everything focuses</button>');
    html += sec("path", "Barlow and coma corrector", sums().path, choose("barlow", "Barlow or doubler", DATA.BARLOWS, S.barlow) + choose("corrector", "Coma corrector or reducer", DATA.CORRECTORS, S.corrector) + '<p class="hint" data-live="pathhint"></p>');
    html += sec("eyes", "Eyepieces", sums().eyes, '<ul class="kit">' + c.eps.map(function (e) { return '<li><button type="button" class="go" data-ep="' + esc(e.id) + '" aria-pressed="' + (e === c.ep) + '">' + esc(epName(e)) + '</button><button type="button" class="x" data-del="' + esc(e.id) + '" aria-label="Remove ' + esc(epName(e)) + '">✕</button></li>'; }).join("") + "</ul>" +
      choose("addEp", "Add an eyepiece", [{ id: "", name: "Choose…" }].concat(DATA.EYEPIECES.map(function (e) { return { id: e.id, brand: e.brand, label: e.f + " mm" + (e.name === "Standard" ? "" : " " + e.name) + ", " + e.afov + "°" }; })), "") +
      '<div class="two"><label class="f"><span class="top">Or its focal length, mm</span><input class="txt" id="myF" type="number" min="1" max="60" step="any"></label><label class="f"><span class="top">and apparent field, °</span><input class="txt" id="myA" type="number" min="20" max="120" step="any"></label></div><button type="button" class="btn wide-btn" data-act="addMy">Add custom eyepiece</button>');
    html += sec("cam", "Camera", sums().cam, choose("camera", "Sensor", DATA.CAMERAS.concat([{ id: "my", name: "Enter my own…", group: "Custom" }]), S.camera) +
      (S.camera === "my" ? '<div class="two">' + [["w", "Sensor width, mm"], ["h", "Sensor height, mm"], ["px", "Pixel size, µm"], ["back", "Sensor depth, mm"]].map(function (q) { return '<label class="f"><span class="top">' + q[1] + '</span><input class="txt" type="number" step="any" data-my="' + q[0] + '" value="' + S.myCam[q[0]] + '"></label>'; }).join("") + "</div>" : '<p class="hint">' + c.cam.w + " × " + c.cam.h + " mm, " + c.cam.px + " µm pixels, sensor " + c.cam.back + " mm deep." + (c.cc && !c.camCC ? " Small planet cameras are taken to go in without the coma corrector." : "") + "</p>"));
    html += sec("tube", "Tube", sums().tube, choose("tube", "Built from", DATA.TUBES, S.tube) + field(mm("tubeId", "Inside diameter", 1)) + field(mm("frontLen", "Focuser to the front", 1)) + field(mm("backLen", "Mirror face to the back", 1)) + field({ k: "person", label: "Your height", len: true, step: 10 }));
    html += sec("sky", "Sky and eyes", sums().sky, field({ k: "sky", label: "Sky darkness", step: 0.1, dec: 1, unit: "mag/arcsec²", min: 17 }) + '<p class="hint" data-live="skyname">' + skyName[1] + ", about Bortle " + skyName[2] + "</p>" + field({ k: "seeing", label: "Air steadiness (seeing)", step: 0.1, dec: 1, unit: "″", max: 5, hint: "Under 1.5 is excellent, 2 to 3 is typical." }) + field({ k: "pupil", label: "Your pupil in the dark", step: 0.1, dec: 1, unit: "mm", hint: "About 7 mm when young, often 5 mm past sixty." }) +
      choose("observer", "Observer", [{ id: "2.8", name: "Beginner" }, { id: "2", name: "Some practice" }, { id: "1.4", name: "Experienced" }], String(S.observer)));
    $("controls").innerHTML = html;
  }
  function sums() {
    var c = C;
    return { primary: len(S.aperture) + " f/" + r(S.ratio, 1), secondary: len(S.secondary) + ", " + pc(c.e), focuser: (by(DATA.FOCUSERS, S.focuser) || { name: "My focuser" }).name, path: [c.barlow.factor > 1 ? c.barlow.name + " Barlow" : "", c.cc ? r(c.cc.factor, 2) + "× corrector" : ""].filter(Boolean).join(", ") || "None",
      eyes: c.eps.length + ", using " + c.ep.f + " mm", cam: c.cam.name.replace(/[,(].*/, ""), tube: by(DATA.TUBES, S.tube).name, sky: "SQM " + r(S.sky, 1) + ", seeing " + r(S.seeing, 1) + "″" };
  }
  /** Refresh numbers and summaries without rebuilding, so a slider being dragged is left alone. */
  function syncControls() {
    var box = $("controls"), sm = sums();
    box.querySelectorAll("[data-sum]").forEach(function (n) { n.textContent = sm[n.dataset.sum]; });
    box.querySelectorAll("[data-num]").forEach(function (n) { if (n !== document.activeElement) n.value = show(n.dataset.num, !!n.dataset.len, +n.dataset.dec || undefined); });
    box.querySelectorAll("[data-range]").forEach(function (n) { if (n !== document.activeElement) n.value = S[n.dataset.range]; });
    box.querySelectorAll("[data-set]").forEach(function (n) { n.setAttribute("aria-pressed", Math.abs(S[n.dataset.set] - n.dataset.v) < 0.6); });
    var L = C.lay.throwLen, live = { sechint: C.full > 0 ? "Fully lights the middle " + len(C.full) + ". The smallest that works here is " + len(E.secondaryFor(C.d, 0, L)) + "." : "Too small: the smallest that works here is " + len(E.secondaryFor(C.d, 0, L)) + ".",
      pathhint: "Total with the eyepiece: " + r(C.view.F) + " mm focal length, f/" + r(C.view.N, 1) + ". With the camera it is " + r(C.camTrain.t.factor, 2) + "×" + (C.barlow.telecentric ? "" : ", because a Barlow's strength grows with distance") + (C.cc && !C.camCC ? ". This small camera goes in without the corrector" : "") + ".",
      skyname: (function () { var q = DATA.SKIES.reduce(function (a, b) { return Math.abs(b[0] - S.sky) < Math.abs(a[0] - S.sky) ? b : a; }); return q[1] + ", about Bortle " + q[2]; })() };
    if (C.barlow.factor <= 1) live.pathhint = C.cc ? "Total: " + r(C.view.F) + " mm focal length, f/" + r(C.view.N, 1) + "." + (C.camCC ? "" : " This small camera goes in without the corrector, at " + r(C.photo.F) + " mm.") + (C.cc.factor < 1 ? " Some reducers need more inward travel than this type, so check yours." : "") : "Nothing in the light path. A Barlow raises the power of every eyepiece. A corrector sharpens the edges of fast mirrors.";
    for (var k in live) { var n = box.querySelector('[data-live="' + k + '"]'); if (n) n.textContent = live[k]; }
  }

  // ---- Key numbers ----
  function vitals() {
    var c = C, p = P;
    function v(label, val, note, old, cls) { return "<div><dt>" + label + '</dt><dd class="' + (cls || "") + '">' + val + "<small>" + (p ? "was " + old : note) + "</small></dd></div>"; }
    var all = c.rows.length, ok = c.rows.filter(function (q) { return q.f.ok; }).length;
    $("vitals").innerHTML = [
      v("Focal length", r(c.lay.F) + " mm", "f/" + r(c.d.ratio, 2), p && r(p.lay.F) + " mm"),
      v("Secondary shades", pc(c.e), pc(c.e * c.e, 1) + " of the light", p && pc(p.e)),
      v("Fully lit field", len(Math.max(0, c.full)), angle(Math.max(0, c.full) / c.lay.F) + " of sky", p && len(Math.max(0, p.full)), c.full <= 0 ? "bad" : ""),
      v("Reach focus", ok + " of " + all, "eyepieces and camera", p && p.rows.filter(function (q) { return q.f.ok; }).length + " of " + p.rows.length, ok < all ? "bad" : ""),
      v("Faintest star", "mag " + r(c.best, 1), "by eye, at high power", p && r(p.best, 1)),
      v("Eyepiece height", big(c.zenith.eye), "pointing straight up", p && big(p.zenith.eye)),
      v("Tube weight", kg(c.bal.kg), "estimate, no base", p && kg(p.bal.kg)),
    ].join("");
  }

  // ---- Panels ----
  function checkList(c) { var list = checks(c); lastChecks = list; return '<div><h2>Design check</h2><ul class="checks">' + list.map(function (q, i) { return '<li class="' + q.level + '"><div><b>' + esc(q.title) + "</b><span>" + esc(q.text) + "</span></div>" + (q.label ? '<button type="button" class="btn" data-fix="' + i + '">' + esc(q.label) + "</button>" : "") + "</li>"; }).join("") + "</ul></div>"; }
  var lastChecks = [];
  function focusChart(c) {
    var lo = Math.min(-10, Math.min.apply(0, c.rows.map(function (q) { return q.f.rack; })) - 6), hi = Math.max(c.d.travel + 10, Math.max.apply(0, c.rows.map(function (q) { return q.f.rack; })) + 6);
    function X(v) { return ((v - lo) / (hi - lo)) * 100; }
    return '<div><h2>Where everything focuses</h2><p class="sub">The band is the focuser\'s travel. A square outside it can\'t focus.</p><div class="rack">' + c.rows.map(function (q) {
      var x = X(q.f.rack), msg = q.f.ok ? "" : q.f.short ? len(q.f.short) + " more inward" : len(q.f.long) + " extension", right = x > 55;
      return '<div class="r"><span class="nm" title="' + esc(nameRow(q)) + '">' + esc(nameRow(q)) + '</span><div class="bar"><span class="zone" style="left:' + X(0) + "%;right:" + (100 - X(c.d.travel)) + '%"></span><span class="pt' + (q.f.ok ? "" : " bad") + '" style="left:' + x + '%"></span>' + (msg ? '<span class="say" style="' + (right ? "right:" + (100 - x) + "%;margin-right:12px" : "left:" + x + "%;margin-left:12px") + '">' + msg + "</span>" : "") + "</div></div>";
    }).join("") + '<div class="r"><span></span><div class="ends"><span>Racked in</span><span>Racked out</span></div></div></div></div>';
  }
  function litChart(c, w) {
    var max = c.curve[c.curve.length - 1][0], lines = [{ pts: c.curve.map(function (q) { return [q[0], q[1] / (c.curve[0][1] || 1)]; }), c: "" }], step = max > 30 ? 10 : 5, xt = [], apart = c.curve.some(function (q, i) { return Math.abs(q[1] - c.camCurve[i][1]) > 0.01; });
    if (apart) lines.push({ pts: c.camCurve.map(function (q) { return [q[0], q[1] / (c.camCurve[0][1] || 1)]; }), c: "b" });
    if (P) lines.unshift({ pts: P.curve.filter(function (q) { return q[0] <= max; }).map(function (q) { return [q[0], q[1] / (P.curve[0][1] || 1)]; }), c: "p" });
    for (var i = 0; i <= max; i += step) xt.push([i, i]);
    var ep = c.view.stop / 2 / c.epTrain.t.factor, cm = Math.hypot(c.cam.w, c.cam.h) / 2 / c.camTrain.t.factor;
    return '<div><h2>Light across the view</h2><p class="sub">Brightness from the center outward. Your eye rarely notices a drop to 70%.' + (apart ? " The blue line is for the camera, which focuses higher up, so the drawtube cuts more light." : "") + "</p>" + DRAW.chart({ w: w, h: 210, label: "Illumination from the centre of the field to the edge", x: [0, max], y: [0, 1.04], xt: xt, yt: [[0, "0%"], [0.5, "50%"], [0.7, "70%"], [1, "100%"]], xl: "mm from the center of the field", lines: lines,
      marks: [{ x: ep, label: "eyepiece edge", c: "a" }, { x: cm, label: "sensor corner", row: 1 }] }) + "</div>";
  }
  function groundCard(c, w) {
    return '<div><h2>At the eyepiece</h2><p class="sub">On a Dobsonian base, pointing ' + r(S.alt) + "° up, the eyepiece is " + big(c.stand.eye) + " off the ground.</p>" + DRAW.ground({ d: c.d, lay: c.lay, bal: c.bal, stance: c.stand, alt: S.alt, person: S.person, w: w, h: 260 }) +
      '<input type="range" data-range="alt" min="0" max="90" step="1" value="' + S.alt + '" aria-label="How high the telescope points">' + '<p class="hint">Balance point: ' + len(c.bal.fromBack) + " from the back of the tube. Weights are estimates.</p></div>";
  }
  function colW() { var w = $("more").clientWidth - 36, n = Math.max(1, Math.floor((w + 28) / 358)); n = Math.min(n, 3); return Math.floor((w - 28 * (n - 1)) / n); }

  function scopeStage() {
    var w = $("stage").clientWidth || 800, h = Math.max(230, Math.min(430, Math.round(w * 0.42), Math.round((window.innerHeight || 800) * 0.46)));
    var item = S.show === "cam" ? C.cam : C.ep, q = S.show === "cam" ? C.camTrain : C.epTrain;
    var dr = DRAW.cutaway(cutOpts(w, h, item, q, false)); scale = dr.scale;
    $("stage").innerHTML = dr.svg + '<div class="legend"><span><i></i>Light to the center</span><span><i class="fld"></i>Edge of the fully lit field</span>' + (w > 560 ? "<span>Drag the circles to reshape it</span>" : "") + "</div>";
  }
  function cutOpts(w, h, item, q, close) { var stack = q.barlow && !q.barlow.telecentric ? q.barlow.body : C.cc && item.kind === "eyepiece" ? 15 : 0; if (item.kind === "camera") stack = C.camCC && !q.barlow ? Math.max(0, C.camCC.back - (item.back || 0)) : q.barlow && !q.barlow.telecentric ? q.barlow.body : 0; return { d: C.d, lay: C.lay, rack: q.f.rack, need: q.t.need, reach: q.f, field: C.full, item: item, stack: stack, w: w, h: h, close: close, handles: w > 560, len: len, ratio: r(C.d.ratio, 1) }; }
  function scopeMore() {
    var w = colW(), item = S.show === "cam" ? C.cam : C.ep, q = S.show === "cam" ? C.camTrain : C.epTrain;
    $("more").innerHTML = checkList(C) + '<div><h2>Focuser close-up</h2><div class="chips"><button type="button" data-show="ep" aria-pressed="' + (S.show !== "cam") + '">Eyepiece</button><button type="button" data-show="cam" aria-pressed="' + (S.show === "cam") + '">Camera</button></div>' + DRAW.cutaway(cutOpts(w, 290, item, q, true)).svg + "</div>" + focusChart(C) + litChart(C, w) + groundCard(C, w);
  }

  function targetSelect() { return choose("target", "Looking at", DATA.TARGETS.map(function (t) { return { id: t.id, name: t.name, group: { moon: "Solar system", planet: "Solar system", galaxy: "Galaxies", nebula: "Nebulae", planetary: "Nebulae", remnant: "Nebulae", globular: "Star clusters", cluster: "Star clusters" }[t.kind] }; }), S.target); }
  function eyeScene(c) {
    var v = c.view, st = c.st;
    return { target: C.target, D: c.d.aperture, e: c.e, mag: v.mag, tfov: v.tfov, exit: v.exit, pupil: S.pupil, through: c.through, sky: S.sky, observer: S.observer, seeing: S.seeing, N: c.d.ratio, corrected: !!c.cc, vanes: c.d.vanes, stopMm: v.stop / 2 / c.epTrain.t.factor,
      focal: c.lay.F, flip: S.flip, phase: S.phase, limit: c.limit, closer: S.closer, litAt: function (u) { return litAt(c, (u * v.stop) / 2, c.epTrain.t.factor); } };
  }
  function moonSize(k) { return k > 1.25 ? r(k, k < 10 ? 1 : 0) + " times as wide as the Moon looks" : k > 0.8 ? "about as wide as the Moon looks" : k > 0.4 ? "about half as wide as the Moon looks" : k > 0.28 ? "about a third as wide as the Moon looks" : k > 0.2 ? "about a quarter as wide as the Moon looks" : "much smaller than the Moon looks"; }
  function verdict(c) {
    var t = C.target, v = c.view;
    if (t.kind === "moon" || t.kind === "planet") {
      var app = (t.arcsec * v.mag) / 3600, res = Math.max(E.rayleigh(c.d.aperture), S.seeing * 0.6);
      return { title: app < 0.35 ? "Tiny at this power" : v.exit < 0.45 ? "Big but dim and soft" : app > c.ep.afov * 1.05 && t.id !== "moon" ? "Overflows the view" : "Easy to see", text: "It looks " + r(app, app < 3 ? 1 : 0) + "° wide, " + moonSize(app / 0.52) + " to your bare eye. " + (t.id === "saturn" ? "The rings are 2.3 times wider. " : "") + "The finest detail is about " + r(res, 1) + "″" + (S.seeing * 0.6 > E.rayleigh(c.d.aperture) ? ", limited by the air." : ", limited by the mirror."), level: 1 };
    }
    if (t.kind === "cluster") { var fits = v.tfov / E.ARCMIN > t.w; return { title: fits ? "Easy to see" : "Too big for this view", text: fits ? "The whole cluster fits, with sky around it." : "The cluster spans " + r(t.w / 60, 1) + "° and this view shows " + angle(v.tfov) + ". Use a longer eyepiece.", level: 1 }; }
    var q = { ratio: E.bestPart(t, v.mag, v.exit, S.pupil, S.sky, c.through, S.observer) }, g = Math.log10(q.ratio), title = q.ratio < 0.45 ? "Not visible" : q.ratio < 1 ? "Only its brightest part, if anything" : q.ratio < 2 ? "Barely there" : q.ratio < 5 ? "Faint but visible" : q.ratio < 15 ? "Clearly visible" : "Bright";
    var room = v.tfov / E.ARCMIN < t.w ? " It is wider than this view." : "";
    return { title: title, text: (t.see ? "Its outline" : t.kind === "planetary" || t.kind === "remnant" ? "Its glow" : "Its brighter part") + " is " + (q.ratio >= 1.95 ? r(q.ratio, q.ratio < 10 ? 1 : 0) + " times" : pc(q.ratio) + " of") + " what your eye needs under this sky." + room, level: Math.min(1, Math.max(0.02, (g + 1) / 2.6)), deep: true };
  }
  function eyeStage() {
    var w = $("stage").clientWidth, narrow = window.matchMedia("(max-width: 900px)").matches, side = w > 900 ? (window.matchMedia("(max-width: 1250px)").matches ? 260 : 300) : narrow ? 0 : 260, n = P ? 2 : 1;
    var size = Math.min(Math.floor((w - side - 24 - 14 * (n - 1)) / (narrow ? 1 : n)), Math.max(300, Math.min(600, (window.innerHeight || 800) - 190))), v = C.view, q = verdict(C), solar = C.target.kind === "moon" || C.target.kind === "planet";
    var html = '<div class="sky"><div class="pics"><figure><canvas id="eye" role="img" aria-label="Simulated view of ' + esc(C.target.name) + '"></canvas>' + (P ? "<figcaption>This design</figcaption>" : "") + "</figure>" + (P ? '<figure><canvas id="eye2" role="img" aria-label="The pinned design\'s view"></canvas><figcaption>Pinned: ' + len(P.d.aperture) + " f/" + r(P.d.ratio, 1) + ", " + r(P.view.mag) + "×</figcaption></figure>" : "") + '</div><div class="say-box">' +
      targetSelect() + '<p class="verdict">' + q.title + "</p><p>" + q.text + "</p>" + (q.deep ? '<div class="meter"><i style="width:' + q.level * 100 + '%"></i></div><div class="scale"><span>Hidden</span><span>Limit</span><span>Bright</span></div>' : "") +
      "<table class=\"facts\"><tbody><tr><th>Power</th><td class=\"n\">" + r(v.mag) + "×</td></tr><tr><th>True field</th><td class=\"n\">" + angle(v.tfov) + "</td></tr><tr><th>Exit pupil</th><td class=\"n\">" + r(v.exit, 1) + " mm</td></tr>" + (solar ? "" : '<tr><th>Faintest star here</th><td class="n">mag ' + r(C.limit, 1) + "</td></tr>") + '<tr><th>Light at the edge</th><td class="n">' + pc(litAt(C, v.stop / 2, C.epTrain.t.factor)) + "</td></tr></tbody></table>" +
      '<p class="hint" style="margin-top:10px">' + C.target.text + "</p>" + (C.target.id === "moon" ? '<label class="f"><span class="top">Moon phase</span><input type="range" data-range="phase" min="15" max="180" step="1" value="' + S.phase + '"></label>' : "") + '<div class="f"><div class="top"><label for="cl">Look closer</label><output>' + r(S.closer, 1) + '×</output></div><input id="cl" type="range" data-log="closer" min="0" max="' + Math.log(8) + '" step="0.01" value="' + Math.log(S.closer) + '"></div>' + toggle("flip", "Upside down, as a Newtonian shows it") + '<p class="hint" id="note"></p></div></div>';
    $("stage").innerHTML = html; paintEye("eye", C, size); if (P) paintEye("eye2", P, size);
  }
  function paintEye(id, c, size) {
    var cv = $(id), dpr = Math.min(2, window.devicePixelRatio || 1); if (!cv) return;
    cv.style.width = cv.style.height = size + "px"; cv.width = cv.height = Math.round(size * dpr);
    var info = VIEW.eyepiece(cv, eyeScene(c), again);
    if (id === "eye") $("note").innerHTML = C.target.kind === "moon" || C.target.kind === "planet" ? "Simulated view. Steady moments of air show the most. The mapped surface is real, the lighting is calculated." : info.sketch ? "Simulated view. The stars are real, from the Gaia catalog. Any glow is drawn from the object's size, tilt and brightness." : "Simulated view, brightened so a screen can show it. At the eyepiece the view is dimmer, and takes 20 minutes in the dark to appreciate." + credit();
  }
  function credit() {
    var F = typeof FIELDS !== "undefined" && FIELDS[C.target.id], q = F && F.credit; if (!q) return "";
    return ' <span class="credit">Image: <a href="' + q[2] + '" target="_blank" rel="noopener">' + q[0] + "</a>" + (q[1] ? ", " + q[1] : "") + ". Stars removed and brightness recalibrated. Stars: ESA/Gaia/DPAC.</span>";
  }
  function again() { queue(true); }
  function eyeMore() {
    var f = C.cc ? C.cc.factor : 1, rows = [], b = C.barlow.factor > 1 ? C.barlow : null;
    C.eps.slice().sort(function (a, z) { return z.f - a.f; }).forEach(function (e) { rows.push([e, null]); if (b) rows.push([e, b]); });
    var body = rows.map(function (q) {
      var e = q[0], t = E.train(e, q[1], C.cc), v = E.eyepiece(C.d, e, t.factor), fo = E.focus(C.d, t.need), up = t.need + C.d.extension, edge = E.lit(C.d, C.lay, v.stop / 2 / t.factor, up) / (E.lit(C.d, C.lay, 0, up) || 1), blurAt = C.cc ? 0 : (E.coma(v.stop / 2 / t.factor, C.d.ratio) / C.lay.F / E.ARCMIN) * v.mag;
      var use = v.exit > S.pupil + 0.3 ? "Widest, some light wasted" : v.exit > 4 ? "Finding, large nebulae" : v.exit > 2.2 ? "Galaxies, clusters" : v.exit > 1.2 ? "Small galaxies, globulars" : v.exit > 0.65 ? "Planets, planetary nebulae" : v.exit > 0.45 ? "Double stars, steady nights" : "Too much power";
      return '<tr class="pick" data-ep="' + esc(e.id) + '" data-bar="' + (q[1] ? 1 : 0) + '" tabindex="0" aria-selected="' + (e === C.ep && (!!q[1] === !!b)) + '"><td>' + esc(epName(e)) + (q[1] ? " + " + q[1].name : "") + '</td><td class="n">' + r(v.mag) + '×</td><td class="n">' + angle(v.tfov) + '</td><td class="n">' + r(v.exit, 1) + ' mm</td><td class="n">' + pc(edge) + '</td><td class="n">' + (blurAt < 1 ? "Clean" : r(blurAt) + "′ flare") + "</td><td>" + (fo.ok ? "Yes" : fo.short ? "No" : "With extension") + "</td><td>" + use + "</td></tr>";
    }).join("");
    var w = colW(), D = C.d.aperture;
    $("more").innerHTML = '<div class="full scroll"><h2>Your eyepieces in this telescope</h2><table><thead><tr><th>Eyepiece</th><th class="n">Power</th><th class="n">True field</th><th class="n">Exit pupil</th><th class="n">Light at edge</th><th class="n">Coma at edge</th><th>Focuses</th><th>Best for</th></tr></thead><tbody>' + body + "</tbody></table></div>" + powerCard(C) + seenCard(C) + '<div><h2>Limits of this mirror</h2><table class="facts"><tbody>' + [["Lowest useful power", r(D / S.pupil) + "× (" + r(S.pupil * C.d.ratio * f) + " mm eyepiece)"], ["Best for faint fuzzies", r(D / 2.2) + "× (" + r(2.2 * C.d.ratio * f, 1) + " mm)"], ["Highest useful power", r(D * 2 > 400 ? Math.min(D * 2, 500) : D * 2) + "×, air permitting"], ["Splits double stars to", r(E.dawes(D), 2) + "″"], ["Gathers", r(Math.pow(D / S.pupil, 2) * (1 - C.e * C.e)) + " times your eye's light"]].map(function (q) { return "<tr><th>" + q[0] + '</th><td class="n">' + q[1] + "</td></tr>"; }).join("") + "</tbody></table></div>";
  }
  function powerCard(c) {
    var D = c.d.aperture, f = c.cc ? c.cc.factor : 1, lo = Math.log(D / 9), hi = Math.log(D * 2.6), X = function (m) { return ((Math.log(m) - lo) / (hi - lo)) * 100; }, used = c.eps.map(function (e) { return E.eyepiece(c.d, e, f).mag; }).sort(function (a, b) { return a - b; });
    var zones = [[D / S.pupil, D / 4, "Wide"], [D / 4, D / 1.8, "Deep sky"], [D / 1.8, D / 0.7, "Planets"], [D / 0.7, D * 2, "Highest"]], gap = 0, at = 0;
    for (var i = 1; i < used.length; i++) if (used[i] / used[i - 1] > gap) { gap = used[i] / used[i - 1]; at = Math.sqrt(used[i] * used[i - 1]); }
    return '<div><h2>Gaps in the set</h2><p class="sub">' + (gap > 2.1 ? "The biggest jump is " + r(gap, 1) + " times. About " + r(c.lay.F * f / at, 0) + " mm would fill it." : "Steps between powers are comfortable.") + '</p><div class="rack">' + zones.map(function (z) {
      return '<div class="r"><span class="nm">' + z[2] + '</span><div class="bar"><span class="zone" style="left:' + X(z[0]) + "%;right:" + (100 - X(z[1])) + '%"></span>' + used.filter(function (m) { return m >= z[0] * 0.999 && m < z[1] || (z[2] === "Wide" && m < z[0]) || (z[2] === "Highest" && m >= z[1]); }).map(function (m) { return '<span class="pt" style="left:' + Math.max(1, Math.min(99, X(m))) + '%" title="' + r(m) + '×"></span>'; }).join("") + "</div></div>";
    }).join("") + '<div class="r"><span></span><div class="ends"><span>' + r(Math.exp(lo)) + "×</span><span>" + r(Math.exp(hi)) + "×</span></div></div></div></div>";
  }
  function seenCard(c) {
    var v = c.view, list = DATA.TARGETS.filter(function (t) { return t.ra !== undefined && t.kind !== "cluster"; }).map(function (t) { return [t, E.bestPart(t, v.mag, v.exit, S.pupil, S.sky, c.through, S.observer)]; }).sort(function (a, b) { return b[1] - a[1]; });
    return '<div><h2>What shows with this eyepiece</h2><p class="sub">' + r(v.mag) + "× under this sky. Select one to look.</p><table><tbody>" + list.map(function (q) { return '<tr class="pick" data-target="' + q[0].id + '" tabindex="0" aria-selected="' + (q[0].id === S.target) + '"><td>' + esc(q[0].name) + '</td><td class="n">' + (q[1] < 0.45 ? "Hidden" : q[1] < 1 ? "Doubtful" : q[1] < 2 ? "Barely" : q[1] < 5 ? "Faint" : q[1] < 15 ? "Clear" : "Bright") + "</td></tr>"; }).join("") + "</tbody></table></div>";
  }

  function camScene(c) {
    var cam = c.cam, p = c.photo, f = c.camTrain.t.factor;
    return { target: C.target, D: c.d.aperture, e: c.e, scale: p.scale, nx: p.nx, ny: p.ny, zoom: S.zoom, minutes: S.oneShot ? c.shot.sub / 60 : S.minutes, sub: c.shot.sub, trail: S.oneShot || c.shot.slip ? c.shot.trail : 0, rn: cam.rn, mono: cam.mono, full: 50000 * Math.pow(cam.px / 3.76, 2), rate22: E.rate(c.d, cam, p.scale, 22, E.transmission(c.d) * 0.95, 1 - c.e * c.e),
      sky: S.sky, darks: S.darks, slide: S.oneShot ? 0 : c.shot.slip * Math.min(S.minutes * 60, c.shot.pass), seeing: S.seeing, focal: p.F, N: c.d.ratio, corrected: !!c.camCC || f > 1.4, circle: c.camCC ? c.camCC.circle : 99, vanes: c.d.vanes, px: cam.px, flat: S.flat, flip: S.flip, phase: S.phase, litAt: function (h) { return litAt(c, h, f, c.camCurve); } };
  }
  /** Frames needed across and up to cover a target with a 10% margin and 15% overlap, their number, and the share of one frame it fills. */
  function mosaic(t, p) {
    var a = t.arcsec ? t.arcsec / 60 : t.w, b = t.arcsec ? t.arcsec / 60 : t.h, fw = p.w / E.ARCMIN, fh = p.h / E.ARCMIN; if (t.id === "saturn") a *= 2.28;
    var nx = Math.max(1, Math.ceil((a * 1.1 - 0.15 * fw) / (0.85 * fw))), ny = Math.max(1, Math.ceil((b * 1.1 - 0.15 * fh) / (0.85 * fh)));
    return [nx, ny, nx * ny, Math.max(a / fw, b / fh)];
  }
  function camStage() {
    var w = $("stage").clientWidth, narrow = window.matchMedia("(max-width: 900px)").matches, side = narrow ? 0 : window.matchMedia("(max-width: 1250px)").matches ? 260 : 300, p = C.photo, t = C.target, solar = t.kind === "moon" || t.kind === "planet", asp = C.cam.w / C.cam.h;
    var W = Math.min(w - side - 24, Math.max(260, Math.min(620, (window.innerHeight || 800) - 190)) * asp), H = W / asp, size = solar ? t.arcsec * E.ARCSEC : t.w * E.ARCMIN, samp = S.seeing / p.scale;
    var fit = Math.max(size / p.w, (solar ? size : t.h * E.ARCMIN) / p.h), best = (5 * C.cam.px) / 1, title = solar ? (mosaic(t, p)[2] > 1 ? "Needs a mosaic" : r(size / E.ARCSEC / p.scale) + " pixels wide" + (t.id === "saturn" ? ", " + r(2.28 * size / E.ARCSEC / p.scale) + " with the rings" : "")) : mosaic(t, p)[2] > 1 ? "Too big for one frame" : fit > 0.35 ? "Fills the frame well" : fit > 0.12 ? "Sits small in the frame" : "Tiny in the frame";
    var text = solar ? (t.kind === "planet" ? "Fine detail needs about f/" + r(best) + " with these pixels. You are at f/" + r(p.N, 1) + (p.N < best * 0.7 ? ", so a stronger Barlow would help." : p.N > best * 1.5 ? ", which is more than needed." : ", which is about right.") : "") : "Stars cover " + r(samp, 1) + " pixels in this air. " + (samp < 1.3 ? "That is coarse, fine for wide views." : samp > 4.5 ? "That is more than needed. Binning or a shorter focal length loses nothing." : "A good match.");
    $("stage").innerHTML = '<div class="sky"><div class="pics"><figure><canvas id="shot" role="img" aria-label="Simulated photo of ' + esc(t.name) + '"></canvas><figcaption>' + angle(p.w) + " × " + angle(p.h) + (S.zoom > 1 ? ", zoomed " + r(S.zoom, 1) + "×" : "") + '</figcaption></figure></div><div class="say-box">' + targetSelect() + '<p class="verdict">' + title + "</p><p>" + text + "</p>" +
      choose("mount", "Mount", DATA.MOUNTS, S.mount) + '<table class="facts"><tbody id="shotfacts">' + shotFacts(C) + "</tbody></table>" +
      (solar ? "" : '<div class="f"><div class="top"><label for="sub">Each shot</label><output>' + shotLen(C.shot.sub) + '</output></div><input id="sub" type="range" data-log="sub" min="' + Math.log(0.02) + '" max="' + Math.log(C.shot.mount.max) + '" step="0.01" value="' + Math.log(C.shot.sub) + '">' +
        (S.subAuto ? "" : '<div class="chips"><button type="button" data-act="autosub">Use ' + shotLen(shooting(C, 0).sub) + (C.shot.slip && shooting(C, 0).sub >= C.shot.sharp * 0.999 ? ", the longest sharp shot" : "") + "</button></div>") + "</div>" +
        '<div class="f"><div class="top"><label for="mins">Total exposure</label><output>' + totalLen() + '</output></div><input id="mins" type="range" data-log="minutes" min="0" max="' + Math.log(1200) + '" step="0.01" value="' + Math.log(S.minutes) + '"></div>' + toggle("oneShot", "Show a single shot, before stacking") + toggle("darks", "Dark frames: remove specks and streaks") + toggle("flat", "Flat frames: even out dark corners")) +
      '<div class="f"><div class="top"><label for="zm">Zoom in</label><output>' + r(S.zoom, 1) + '×</output></div><input id="zm" type="range" data-log="zoom" min="0" max="' + Math.log(solar ? 12 : 8) + '" step="0.01" value="' + Math.log(S.zoom) + '"></div>' + (t.id === "moon" ? '<label class="f"><span class="top">Moon phase</span><input type="range" data-range="phase" min="15" max="180" step="1" value="' + S.phase + '"></label>' : "") + '<p class="hint" id="note"></p></div></div>';
    var cv = $("shot"), dpr = Math.min(1.6, window.devicePixelRatio || 1); cv.style.width = Math.round(W) + "px"; cv.style.height = Math.round(H) + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var info = VIEW.camera(cv, camScene(C), again);
    $("note").innerHTML = "<b>Simulated result.</b> It shows what is possible in good conditions. Your own photo may come out better or worse. " + (solar ? "Shown as a stack of the sharpest video frames." : info.sketch ? "The stars are real, from the Gaia catalog. Any glow is drawn from the object's size, tilt and brightness." : (S.oneShot ? "One shot, brightened as far as it will go. " : "Stretched the way deep-sky photos usually are. ") + (S.mount === "none" ? "Assumes good focus and stacking software that lines up every shot." : "Assumes good focus.") + credit());
  }
  function shotLen(t) { return t < 10 ? r(t, t < 1 ? 2 : 1) + " s" : t < 100 ? r(t) + " s" : r(t / 60, 1) + " min"; }
  function totalLen() { return S.minutes < 60 ? r(S.minutes) + " min" : r(S.minutes / 60, 1) + " h"; }
  function many(n) { return n >= 1000 ? Number(n.toPrecision(2)).toLocaleString("en-US") : String(n); }
  function shotFacts(c) {
    var p = c.photo, o = c.shot, solar = c.target.arcsec, q = [["Focal length", r(p.F) + " mm, f/" + r(p.N, 1)], ["Each pixel covers", r(p.scale, 2) + "″"], ["Corner light", pc(litAt(c, p.diag / 2, c.camTrain.t.factor, c.camCurve))]];
    if (o.mount.error === 1) q.push(["Crosses the frame in", span(o.cross)]);
    if (!solar) {
      if (o.slip) q.push(["Star trails in each shot", o.trailPx < 0.1 ? "None" : r(o.trail, 1) + "″, " + r(o.trailPx, 1) + " pixels"]);
      if (o.mount.error === 1) q.push(["Point it again every", span(o.pass)]);
      q.push(["Shots to stack", many(o.frames)], ["Stacking cuts random noise", o.frames < 2 ? "No" : r(Math.sqrt(o.frames), o.frames < 100 ? 1 : 0) + " times"], ["Faint parts match one tracked shot of", span(S.minutes * 60 * o.value)]);
      if (o.guide !== undefined) q.push(["Stars to line shots up by", o.guide < 1 ? "None" : o.guide > 200 ? "Over 200" : (o.more ? "At least " : "") + o.guide]);
    }
    return q.map(function (z) { return "<tr><th>" + z[0] + '</th><td class="n">' + z[1] + "</td></tr>"; }).join("");
  }
  function span(t) { return t < 100 ? r(t, t < 10 ? 1 : 0) + " s" : t < 5400 ? r(t / 60, t < 600 ? 1 : 0) + " min" : r(t / 3600, 1) + " h"; }
  /** What each shot length gives and costs. */
  function shotCard(c) {
    var o = c.shot, list = o.mount.id === "none" ? [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 15] : o.mount.id === "platform" ? [1, 2, 5, 10, 20, 40, 90] : [5, 15, 30, 60, 120, 300], near = list.reduce(function (a, b) { return Math.abs(Math.log(b / o.sub)) < Math.abs(Math.log(a / o.sub)) ? b : a; });
    var text = o.mount.id === "none" ? "The sky moves " + r(o.move, 1) + "″ a second here, so shots must be short. Stacking them brings back the brightness. Very short shots waste light to camera noise, so the best length is a compromise." : o.mount.id === "platform" ? "Assumes the platform runs within 1% of the right speed. Yours may do better or worse." : "Past a certain length, longer shots gain almost nothing.";
    return '<div><h2>' + (o.mount.id === "none" ? "Shooting without tracking" : "How long each shot should be") + '</h2><p class="sub">' + text + '</p><table><thead><tr><th>Each shot</th>' + (o.slip ? '<th class="n">Trail</th>' : "") + '<th class="n">Shots in ' + totalLen() + '</th><th class="n">Light put to use</th></tr></thead><tbody>' + list.map(function (t) {
      var q = shooting(c, t); return '<tr class="pick" data-sub="' + t + '" tabindex="0" aria-selected="' + (t === near) + '"><td>' + shotLen(t) + "</td>" + (o.slip ? '<td class="n">' + (q.trail <= q.blur * 1.05 ? "Sharp" : r(q.trailPx) + " px") + "</td>" : "") + '<td class="n">' + many(q.frames) + '</td><td class="n">' + pc(q.value) + "</td></tr>";
    }).join("") + "</tbody></table>" + (o.mount.id === "none" ? '<p class="sub" style="margin-top:10px">A shorter focal length, larger or binned pixels, and targets near the celestial pole all allow longer shots.' + (c.cam.group === "Mirrorless and DSLR" && o.frames > 1000 ? " With this camera, thousands of shots wear the shutter, so use an electronic shutter or fewer, longer ones." : "") + "</p>" : "") + "</div>";
  }
  /** Averaging, calibration frames and programs that do it. All four are open source; checked December 2026. */
  function stackCard(c) {
    var solar = c.target.arcsec, link = function (u, n, t) { return '<li><a href="' + u + '" target="_blank" rel="noopener">' + n + "</a> " + t + "</li>"; };
    return '<div><h2>Stack and clean up</h2>' + (solar ? '<p class="sub">Record a short video, and let the software keep and combine only the sharpest frames.</p>' :
      '<p class="sub">Stacking averages the shots, so random noise shrinks with the square root of their number: 4 times the shots, half the noise. Two extra sets of shots remove what averaging can\'t.</p><ul class="plain"><li><b>Dark frames</b> (black shots): put the cap on and take 20 to 50 with the same exposure, gain and temperature. They remove hot pixels and the sensor\'s fixed pattern.</li><li><b>Flat frames</b> (white shots): point at an evenly lit white surface and take 20 to 50, without moving the camera or focus. They remove dark corners and dust spots.</li></ul><p class="sub">Aim slightly differently each time the target drifts out, so leftover pattern doesn\'t build into streaks. The specks and streaks in the picture are a typical amount, not a measurement of your camera.</p>') +
      '<h3 style="margin-top:16px">Free, open source software</h3><ul class="plain">' + (solar ? "" : link("https://siril.org/", "Siril", "stacks, calibrates and finishes deep-sky photos. Windows, Mac and Linux.") + link("https://github.com/deepskystacker/DSS", "DeepSkyStacker", "lines up and stacks with darks and flats. Windows, Mac and Linux.") + link("https://www.hnsky.org/astap.htm", "ASTAP", "stacks and identifies star fields. Windows, Mac and Linux.")) +
      link("https://github.com/Rolf-Hempel/PlanetarySystemStacker", "PlanetarySystemStacker", "picks and stacks the sharpest video frames of the Moon and planets. Windows, Mac and Linux.") + "</ul></div>";
  }
  function camMore() {
    var p = C.photo, w = colW(), sky = function (s) { return E.rate(C.d, C.cam, p.scale, s, E.transmission(C.d) * 0.95, 1 - C.e * C.e); };
    var rows = DATA.TARGETS.map(function (t) { var q = mosaic(t, p), nx = q[0], ny = q[1]; return '<tr class="pick" data-target="' + t.id + '" tabindex="0" aria-selected="' + (t.id === S.target) + '"><td>' + esc(t.name) + '</td><td class="n">' + (nx * ny === 1 ? pc(q[3]) + " of the frame" : nx + " × " + ny + " mosaic") + "</td></tr>"; }).join("");
    $("more").innerHTML = (C.target.arcsec ? "" : shotCard(C)) + stackCard(C) + shapesCard(C, w) + focusChart(C) + '<div><h2>Where longer shots stop helping</h2><p class="sub">' + (S.mount === "none" ? "For when you add tracking. " : "") + "Past this length, each shot gains almost nothing.</p>" + '<table><thead><tr><th>Sky</th><th class="n">Broadband</th><th class="n">7 nm narrowband</th></tr></thead><tbody>' + [21.6, 20.8, 19.8, 18.4].map(function (s) { var n = DATA.SKIES.filter(function (q) { return q[0] === s; })[0]; return "<tr><td>" + n[1] + '</td><td class="n">' + secs(E.subExposure(C.cam, sky(s))) + '</td><td class="n">' + secs(E.subExposure(C.cam, sky(s) * 70 / (C.cam.mono ? 3000 : 900))) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<div><h2>Focus and spacing</h2><table class="facts"><tbody>' + [["Focus must hold within", "±" + r(E.focusZone(p.N) * 500) + " µm"], ["Star's light spreads over", r(E.airyDiameter(p.N) * 1000, 1) + " µm"], ["Corner focus error, no corrector", C.camCC ? "Corrected" : r(E.curvature(p.diag / 2 / C.camTrain.t.factor, C.lay.F) * Math.pow(C.camTrain.t.factor, 2) * 1000) + " µm"], ["Sensor to corrector", C.camCC ? len(C.camCC.back) : "No corrector"], ["Spacer behind the corrector", C.camCC ? len(Math.max(0, C.camCC.back - C.cam.back)) : "None"]].map(function (q) { return "<tr><th>" + q[0] + '</th><td class="n">' + q[1] + "</td></tr>"; }).join("") + "</tbody></table></div><div><h2>How targets fit</h2><table><tbody>" + rows + "</tbody></table></div>";
    paintShapes(C);
  }
  function shapesCard(c, w) { return '<div><h2>Star shapes on the sensor</h2><p class="sub">Each box is ' + r(shapeSpan(c)) + "″ across, with your air and mirror.</p><div class=\"shapes\">" + ["Center", "Edge", "Corner"].map(function (n, i) { return '<figure><canvas width="180" height="180" data-star="' + i + '" role="img" aria-label="Star at the ' + n.toLowerCase() + '"></canvas>' + n + "</figure>"; }).join("") + "</div></div>"; }
  function shapeSpan(c) { return Math.max(14, S.seeing * 6, c.camCC ? 0 : (E.coma(c.photo.diag / 2 / c.camTrain.t.factor, c.d.ratio) / c.lay.F / E.ARCSEC) * 1.25); }
  function paintShapes(c) {
    document.querySelectorAll("[data-star]").forEach(function (cv) {
      var i = +cv.dataset.star, h = [0, c.cam.w / 2, c.photo.diag / 2][i] / c.camTrain.t.factor, co = c.camCC ? 0 : E.coma(h, c.d.ratio) / c.lay.F / E.ARCSEC;
      VIEW.star(cv, { span: shapeSpan(c), coma: co, blur: Math.hypot(S.seeing, E.rayleigh(c.d.aperture)), e: c.e, ang: i === 2 ? 0.6 : 0, pixel: c.photo.scale, D: c.d.aperture, gamma: 0.6 });
    });
  }

  function perfStage() {
    var c = C, w = $("stage").clientWidth, D = c.d.aperture, cut = D / (E.LAMBDA / E.ARCSEC), pts = function (e, air) { var o = []; for (var i = 0; i <= 80; i++) { var v = i / 80, f = v * cut, a = air ? Math.exp(-3.44 * Math.pow((f * air) / 0.98, 5 / 3)) : 1; o.push([v * cut, E.mtf(v, e) * a]); } return o; };
    var lines = [{ pts: pts(0), c: "p" }, { pts: pts(c.e), c: "" }, { pts: pts(c.e, S.seeing), c: "b" }], xt = []; for (var i = 0; i <= 4; i++) xt.push([cut * i / 4, i ? r(1 / (cut * i / 4), 2) + "″" : "coarse"]);
    $("stage").innerHTML = '<div style="padding:16px 18px"><h2>How much contrast survives</h2><p class="sub">From broad features on the left to the finest detail the mirror can show on the right.</p>' + DRAW.chart({ w: w - 36, h: Math.min(320, Math.max(220, (window.innerHeight || 800) * 0.36)), label: "Contrast against fineness of detail", x: [0, cut], y: [0, 1.02], xt: xt, yt: [[0, "0%"], [0.5, "50%"], [1, "100%"]], xl: "Spacing of the detail", lines: lines }) + '<p class="key"><span><i></i>This telescope in still air</span><span><i class="b"></i>With ' + r(S.seeing, 1) + '″ seeing, long exposure</span><span><i class="p"></i>Same mirror with no secondary</span></p></div>';
  }
  function perfMore() {
    var c = C, D = c.d.aperture, N = c.d.ratio, w = colW(), h = c.view.stop / 2 / c.epTrain.t.factor;
    var facts = [["Resolution (Rayleigh)", r(E.rayleigh(D), 2) + "″"], ["Double stars (Dawes)", r(E.dawes(D), 2) + "″"], ["Airy disc at the focus", r(E.airyDiameter(N) * 1000, 1) + " µm"], ["Contrast like an unobstructed", len(D - c.d.secondary)], ["Coma hidden within", len(2 * E.comaFree(N)) + (c.cc ? " (corrector extends it)" : "")], ["Coma at the eyepiece's edge", c.cc ? "Corrected" : r(E.coma(h, N) / c.lay.F / E.ARCSEC, 1) + "″"], ["Focus must hold within", "±" + r(E.focusZone(N) * 500) + " µm, mirror alone"], ["Light reaching the focus", pc(E.transmission(c.d) * (1 - c.e * c.e))], ["Aim the mirrors within", r(E.comaFree(N), 1) + " mm at the focus"]];
    $("more").innerHTML = '<div><h2>Star test</h2><p class="sub">A star at very high power in perfect air. Light moves into the rings as the secondary grows.</p><div class="shapes"><figure><canvas width="220" height="220" id="airyA" role="img" aria-label="Star image with the secondary"></canvas>This telescope, ' + pc(c.e) + '</figure><figure><canvas width="220" height="220" id="airyB" role="img" aria-label="Star image with no secondary"></canvas>No secondary</figure></div></div>' +
      '<div><h2>Sharpness in numbers</h2><table class="facts"><tbody>' + facts.map(function (q) { return "<tr><th>" + q[0] + '</th><td class="n">' + q[1] + "</td></tr>"; }).join("") + "</tbody></table></div>" + shapesCard(c, w) + litChart(c, w);
    [["airyA", c.e], ["airyB", 0]].forEach(function (q) { VIEW.star($(q[0]), { span: 7.5 * E.rayleigh(D), coma: 0, blur: 1, e: q[1], ang: 0, pixel: 0, D: D, airy: true, gamma: 0.38 }); });
    paintShapes(c);
  }

  function sheetRows(c) {
    var d = c.d, L = c.lay, fg = E.figure(d), pre = c.cc ? c.cc.name : "None";
    return [
      ["Optics", [["Main mirror", len(d.aperture) + " diameter, " + len(d.thickness) + " thick"], ["Focal length", r(L.F) + " mm (" + r(L.F / 25.4, 1) + " in), f/" + r(d.ratio, 2)], ["Secondary, minor axis", len(d.secondary)], ["Secondary offset", d.offset ? r(L.offset, 1) + " mm toward the mirror and " + r(L.offset, 1) + " mm away from the focuser" : "None"], ["Fully lit field", len(Math.max(0, c.full))], ["Coma corrector", pre]]],
      ["Tube, measured from the center of the mirror's face", [["The mirror's rim stands higher by", r(fg.sagitta, 1) + " mm"], ["To the focuser hole's center", len(L.zs)], ["To the front of the tube", len(L.front)], ["To the back of the tube", len(d.backLen)], ["Total length", len(L.tubeLen)], ["Inside / outside diameter", len(d.tubeId) + " / " + len(L.od)], ["Secondary to focus", len(L.throwLen)], ["Front opening that clears every ray", len(d.aperture + (2 * L.front * Math.min(23, c.view.stop / 2 / c.epTrain.t.factor)) / L.F)]]],
      ["Focuser", [["Type", (by(DATA.FOCUSERS, S.focuser) || { name: "My focuser" }).name], ["Height, racked in", len(d.focuserHeight)], ["Travel", len(d.travel)], ["Focus above the racked-in top", len(d.focusAbove)], ["Extension tube", d.extension ? len(d.extension) : "None"]]],
      ["Balance and height", [["Tube weight, estimated", kg(c.bal.kg)], ["Balance point from the back", len(c.bal.fromBack)], ["Clearance to swing", len(c.bal.fromBack > 0 ? c.stand.swing : 0)], ["Eyepiece height, straight up", big(c.zenith.eye)], ["Mirror weight", kg(E.glass(d))], ["Mirror cell to start from", E.cellPoints(d) + " support points"]]],
      ["If you grind the mirror", [["Radius of curvature", len(fg.radius)], ["Depth at the center", r(fg.sagitta, 2) + " mm"], ["Knife-edge travel, center to edge", r(fg.knife, 2) + " mm (moving source " + r(fg.knife / 2, 2) + ")"], ["A sphere would be off by", r(fg.wave, 2) + " waves" + (fg.wave < 0.25 ? ", so a sphere is good enough" : "")]]],
      ["Equipment", [["Eyepieces", c.eps.map(epName).join(", ")], ["Barlow", c.barlow.factor > 1 ? c.barlow.name : "None"], ["Camera", c.cam.name]]],
    ];
  }
  function sheetStage() {
    $("stage").innerHTML = '<div class="sheet"><h2>' + len(S.aperture) + " f/" + r(S.ratio, 1) + ' Newtonian</h2><p class="sub">Check every figure against the parts in your hands before you cut anything. Focuser and glass sizes vary from maker to maker.</p><div class="cols">' + sheetRows(C).map(function (g) { return "<div><h3>" + g[0] + "</h3><table><tbody>" + g[1].map(function (q) { return "<tr><th>" + q[0] + '</th><td class="n">' + esc(q[1]) + "</td></tr>"; }).join("") + "</tbody></table></div>"; }).join("") + '</div><div class="row noprint"><button type="button" class="btn" data-act="print">Print</button><button type="button" class="btn" data-act="copy">Copy as text</button></div></div>';
  }

  // ---- Drawing the page ----
  var due = 0, scale = 1, rebuild = true;
  function render() {
    due = 0; C = work(S); P = pinned ? work(pinned) : null;
    if (rebuild) { controls(); rebuild = false; }
    syncControls(); vitals();
    document.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.tab === S.tab); });
    document.querySelectorAll("[data-unit]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.unit === S.unit); });
    $("pin").setAttribute("aria-pressed", !!pinned); $("pin").textContent = pinned ? "Stop comparing" : "Compare";
    if (held()) { liveUpdate(); return; }
    ({ scope: scopeStage, eye: eyeStage, cam: camStage, perf: perfStage, sheet: sheetStage })[S.tab]();
    ({ scope: scopeMore, eye: eyeMore, cam: camMore, perf: perfMore, sheet: function () { $("more").innerHTML = ""; } })[S.tab]();
    if (peek) { placePeek(); fillPeek(); }
    try { localStorage.setItem("telescope-designer", pack(S)); } catch (e) { /* storage blocked */ }
  }
  /** A slider inside the main area is being used: replace everything around it, but not the slider itself. */
  function held() { var a = document.activeElement; return a && a.type === "range" && dragging && !!a.closest("main"); }
  function liveUpdate() {
    var a = document.activeElement, key = a.dataset.range || a.dataset.log, sel = a.dataset.range ? '[data-range="' + key + '"]' : '[data-log="' + key + '"]';
    if (S.tab === "scope") { // the ground drawing
      var card = a.parentNode, box = document.createElement("div"); box.innerHTML = groundCard(C, colW()); var fresh = box.firstChild;
      card.querySelector("svg").replaceWith(fresh.querySelector("svg")); card.querySelector(".sub").textContent = fresh.querySelector(".sub").textContent; return;
    }
    var cv = $("shot"); if (cv) { VIEW.camera(cv, camScene(C), again); if ($("shotfacts")) $("shotfacts").innerHTML = shotFacts(C); } else if ($("eye")) { VIEW.eyepiece($("eye"), eyeScene(C), again); if (P) VIEW.eyepiece($("eye2"), eyeScene(P), again); }
    var out = $("stage").querySelector(sel).closest(".f").querySelector("output"); if (out) out.textContent = key === "zoom" || key === "closer" ? r(S[key], 1) + "×" : key === "sub" ? shotLen(C.shot.sub) : totalLen();
  }
  function queue(full) { if (!due) due = requestAnimationFrame(render); }
  function restructure() { rebuild = true; queue(); }

  var grown = null; // the design a change of diameter started from
  function set(k, v) {
    if (LIMITS[k]) v = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
    if (k === "secondary") v = Math.min(v, 0.8 * S.aperture);
    if (k === "aperture") {
      // Keep the rest of the telescope in proportion. Always scale from the design the change started from, so rounding can't build up while dragging.
      var parts = ["aperture", "ratio", "tubeId", "thickness", "frontLen", "secondary", "focuserHeight", "focusAbove", "wall", "hold"], now = function () { return parts.map(function (p) { return S[p]; }).join(); };
      if (!grown || grown.after !== now()) { grown = { full: E.fullField(design(S), E.layout(design(S)).throwLen) }; parts.forEach(function (p) { grown[p] = S[p]; }); }
      var q = v / grown.aperture, F = grown.aperture * grown.ratio, fit = function (p, x) { S[p] = Math.min(LIMITS[p][1], Math.max(LIMITS[p][0], x)); };
      S.aperture = v; S.ratio = S.hold === "focal" ? Math.min(12, Math.max(2.5, F / v)) : grown.ratio;
      if (S.hold === "focal" && Math.abs(S.ratio * v - F) > 1) toast("f/" + r(S.ratio, 1) + " is the limit, so the focal length changed");
      if (q === 1) ["tubeId", "thickness", "frontLen", "secondary"].forEach(function (p) { S[p] = grown[p]; });
      else {
        fit("tubeId", Math.round(v + (grown.tubeId - grown.aperture) * Math.sqrt(q))); fit("thickness", Math.round(grown.thickness * Math.pow(q, 0.8))); fit("frontLen", Math.round(Math.max(60, grown.frontLen * Math.pow(q, 0.6))));
        var d = design(S); fit("secondary", Math.round(Math.min(0.8 * v, Math.max(18, E.secondaryFor(d, Math.max(6, Math.min(22, grown.full)), E.layout(d).throwLen))) * 2) / 2);
      }
      grown.after = now();
    } else if (k === "focal") S.ratio = Math.min(12, Math.max(2.5, v / S.aperture));
    else S[k] = v;
    if (k === "sub") S.subAuto = false;
    if (["focuserHeight", "travel"].indexOf(k) >= 0 && by(DATA.FOCUSERS, S.focuser)) { /* keeps its type, with your measurements */ }
    if (["alt", "phase", "minutes", "sub", "zoom", "closer", "sky", "seeing", "pupil", "person"].indexOf(k) < 0 && S.preset) changed();
    queue();
  }
  /** The design no longer matches its starting point. */
  function changed() {
    if (S.preset) { S.preset = ""; var sel = document.querySelector('[data-pick="preset"]'); if (sel && !sel.querySelector('option[value=""]')) { var o = new Option("Your own design", ""); sel.add(o, 0); sel.value = ""; sel.closest(".start").querySelector(".hint").textContent = "Changed from the starting design"; } }
  }
  function toast(s) { var t = $("toast"); t.textContent = s; t.style.bottom = Math.max(20, window.innerHeight - onScreen()[1] + 20) + "px"; t.className = "on"; clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = ""; }, 2600); }
  function copy(s, msg) {
    function old() { var a = document.createElement("textarea"); a.value = s; document.body.appendChild(a); a.select(); var ok = document.execCommand("copy"); a.remove(); toast(ok ? msg : "Your browser blocked copying"); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { toast(msg); }, old); else old();
  }
  function site() { try { return window.parent !== window && window.parent.location.href ? window.parent : window; } catch (e) { return window; } }

  // ---- Events ----
  var dragging = false;
  document.addEventListener("pointerdown", function (e) { if (e.target.type === "range") dragging = true; });
  ["pointerup", "pointercancel"].forEach(function (n) { document.addEventListener(n, function () { if (dragging) { dragging = false; queue(); } }); });
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.dataset.range) set(t.dataset.range, +t.value);
    else if (t.dataset.log) set(t.dataset.log, Math.exp(+t.value));
  });
  document.addEventListener("change", function (e) {
    var t = e.target, k;
    if (t.dataset.num) { var v = parseFloat(t.value); if (isFinite(v)) set(t.dataset.num, t.dataset.len && S.unit === "in" ? v * 25.4 : v); t.blur(); queue(); }
    else if (t.dataset.check) { S[t.dataset.check] = t.checked; if (t.dataset.check === "offset") changed(); queue(); }
    else if (t.dataset.my) { if (+t.value > 0) S.myCam[t.dataset.my] = Math.min(CAM_LIMITS[t.dataset.my][1], Math.max(CAM_LIMITS[t.dataset.my][0], +t.value)); queue(); }
    else if ((k = t.dataset.pick)) {
      if (k === "preset") { if (t.value) applyPreset(S, t.value); }
      else if (k === "focuser") setFocuser(S, t.value); else if (k === "tube") setTube(S, t.value);
      else if (k === "addEp") { if (t.value && S.eyepieces.indexOf(t.value) < 0) S.eyepieces.push(t.value); if (t.value) S.eyepiece = t.value; }
      else if (k === "vanes" || k === "observer") S[k] = +t.value;
      else { S[k] = t.value; if (k === "mount") { S.subAuto = true; } if (k === "target") S.zoom = S.closer = 1; }
      if (["glass", "vanes", "focuser", "tube", "barlow", "corrector", "camera", "addEp"].indexOf(k) >= 0) S.preset = "";
      restructure();
    }
  });
  document.addEventListener("toggle", function (e) { if (e.target.dataset && e.target.dataset.sec) open[e.target.dataset.sec] = e.target.open; }, true);
  function act(t) {
    var b = t.closest("button, tr.pick"); if (!b) return; var q = b.dataset;
    if (q.tab) { S.tab = q.tab; $("app").querySelector("main").scrollTop = 0; queue(); }
    else if (q.unit) { S.unit = q.unit; restructure(); }
    else if (q.set) { set(q.set, +q.v); }
    else if (q.lit) { set("secondary", nextSize(E.secondaryFor(C.d, +q.lit, C.lay.throwLen))); }
    else if (q.show) { S.show = q.show; queue(); }
    else if (q.fix) { var f = lastChecks[+q.fix]; if (f && f.fix) { f.fix(); S.preset = ""; restructure(); } }
    else if (q.del) { if (S.eyepieces.length > 1) { S.eyepieces = S.eyepieces.filter(function (x) { return x !== q.del; }); if (S.eyepiece === q.del) S.eyepiece = S.eyepieces[0]; restructure(); } else toast("Keep at least one eyepiece"); }
    else if (q.ep) { S.eyepiece = q.ep; if (q.bar === "0") S.barlow = "none"; restructure(); }
    else if (q.sub) { set("sub", +q.sub); }
    else if (q.act === "autosub") { S.subAuto = true; queue(); }
    else if (q.target) { S.target = q.target; S.zoom = S.closer = 1; queue(); }
    else if (q.act === "plan") { var p = planFocus(C); raiseFocus(C, p.above); restructure(); toast(p.fits ? "Focus now sits " + len(p.above) + " above the focuser" : "Set for the camera or Barlow. The rest need an extension tube, see Design check."); }
    else if (q.act === "addMy") { var f1 = +$("myF").value, a1 = +$("myA").value; if (f1 >= 1 && f1 <= 60 && a1 >= 20 && a1 <= 120) { var e = customEyepiece(f1, a1, f1 * a1 * E.DEG > 28 ? 2 : 1.25, 0); if (!by(S.custom, e.id)) S.custom.push(e); if (S.eyepieces.indexOf(e.id) < 0) S.eyepieces.push(e.id); S.eyepiece = e.id; restructure(); } else toast("Enter a focal length of 1 to 60 mm and a field of 20 to 120°"); }
    else if (q.act === "print") window.print();
    else if (q.act === "copy") copy(len(S.aperture) + " f/" + r(S.ratio, 1) + " Newtonian\n\n" + sheetRows(C).map(function (g) { return g[0] + "\n" + g[1].map(function (z) { return "  " + z[0] + ": " + z[1]; }).join("\n"); }).join("\n\n"), "Build sheet copied");
    else if (b.id === "pin") { pinned = pinned ? null : JSON.parse(JSON.stringify(S)); queue(); if (pinned) toast("This design is pinned. Change anything to compare."); }
    else if (b.id === "share") { var w = site(); copy(w.location.origin + w.location.pathname + w.location.search + "#design=" + pack(S), "Link to this design copied"); }
  }
  document.addEventListener("click", function (e) { act(e.target); });
  document.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("tr.pick")) { e.preventDefault(); act(e.target); } });

  // Dragging the circles on the drawing
  var grab = null;
  $("stage").addEventListener("pointerdown", function (e) { var g = e.target.closest("[data-grip]"); if (!g) return; e.preventDefault(); grab = { k: g.dataset.grip, x: e.clientX, y: e.clientY, s: scale, v: { ratio: S.aperture * S.ratio, aperture: S.aperture, secondary: S.secondary, frontLen: S.frontLen, focusAbove: S.focusAbove }[g.dataset.grip] }; });
  window.addEventListener("pointermove", function (e) {
    if (!grab) return; var dx = (e.clientX - grab.x) / grab.s, dy = (e.clientY - grab.y) / grab.s;
    if (grab.k === "ratio") set("focal", Math.round(grab.v + dx)); else if (grab.k === "aperture") set("aperture", Math.round(grab.v - 2 * dy)); else if (grab.k === "secondary") set("secondary", Math.round((grab.v + 2 * dy) * 2) / 2); else if (grab.k === "frontLen") set("frontLen", Math.round(grab.v - dx)); else set("focusAbove", Math.round(grab.v - dy));
  });
  ["pointerup", "pointercancel"].forEach(function (n) { window.addEventListener(n, function () { grab = null; }); });

  // Light or dark, following the site
  function theme() {
    var w = site(), root = w !== window ? w.document.documentElement : null, dark, saved = null;
    try { saved = localStorage.getItem("theme"); } catch (e) { /* storage blocked */ }
    if (root && /(^|\s)(dark|light)(\s|$)/.test(root.className)) dark = root.classList.contains("dark"); else dark = saved === "dark" || (saved !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }
  theme(); if (site() !== window) new MutationObserver(theme).observe(site().document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", theme);

  // Start: a shared link, then the last design, then the first preset
  var m = /[#&]design=([\w-]+)/.exec(site().location.hash) || /[#&]design=([\w-]+)/.exec(location.hash), got = m && unpack(m[1]);
  if (!got) try { var old = localStorage.getItem("telescope-designer"); got = old && unpack(old); } catch (e) { /* storage blocked */ }
  if (got) S = got; else { S = JSON.parse(JSON.stringify(BASE)); applyPreset(S, "dob8"); }
  // On a phone the controls sit far below the drawing, so a small copy of the view follows along.
  // On the site the frame is as tall as this page and the outer page scrolls, so its position comes from the outer window.
  var peek = $("peek"), peekOn = false;
  /** Top and bottom of the part of this page that is on screen, measured from the top of the window. */
  function onScreen() {
    var w = site(), top = 0, end = window.innerHeight;
    if (w !== window && window.frameElement) { var f = window.frameElement.getBoundingClientRect(); top = Math.max(0, -f.top); end = Math.min(end, w.innerHeight - f.top); }
    return [top, end];
  }
  function placePeek() {
    var narrow = document.documentElement.clientWidth <= 900, see = onScreen(), top = see[0], tall = see[1];
    top += window.scrollY; var end = window.scrollY + tall, y0 = window.scrollY, st = $("stage").getBoundingClientRect().bottom + y0, ct = $("controls").getBoundingClientRect();
    var on = narrow && st < top + 90 && ct.top + y0 < end - 170 && ct.bottom + y0 > top + 160;
    if (on) peek.style.top = Math.round(end - peek.offsetHeight - 10) + "px";
    if (on !== peekOn) { peekOn = on; peek.className = on ? "on" : ""; if (on) { fillPeek(); peek.style.top = Math.round(end - peek.offsetHeight - 10) + "px"; } }
  }
  function fillPeek() {
    if (!peekOn) return;
    var cv = $("shot") || $("eye"), sv = $("stage").querySelector("svg"), pic = "";
    if (S.tab !== "sheet" && !cv && sv) pic = '<div class="pic">' + sv.outerHTML + "</div>"; else if (cv && S.tab !== "sheet") pic = '<div class="pic"><canvas></canvas></div>';
    var b = '<b>' + len(S.aperture) + " f/" + r(S.ratio, 1) + "</b><span>" + Array.prototype.slice.call($("vitals").children, 1, 4).map(function (d) { return "<i>" + d.children[0].textContent + "</i> " + d.children[1].firstChild.textContent; }).join("<br>") + "</span>";
    peek.innerHTML = pic + '<div class="txts">' + b + "</div>";
    var small = peek.querySelector("canvas"); if (small) { small.width = 260; small.height = Math.round((260 * cv.height) / cv.width); small.getContext("2d").drawImage(cv, 0, 0, small.width, small.height); }
  }
  peek.addEventListener("click", function () { $("stage").scrollIntoView({ behavior: "smooth", block: "center" }); });
  [window, site()].forEach(function (w) { w.addEventListener("scroll", placePeek, { passive: true }); w.addEventListener("resize", placePeek); });
  var lastW = 0; new ResizeObserver(function () { var w = document.documentElement.clientWidth; if (w !== lastW) { lastW = w; queue(); } }).observe(document.documentElement);
  C = work(S); render();
})();

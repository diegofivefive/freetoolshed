// Orthographic globe with the eclipse path, for choosing a place. Draws on a 2D canvas.
"use strict";
var GLOBE = (function () {
  var D = Math.PI / 180, cv, g, G = { lat: 25, lon: 15, zoom: 2.2 }, land, borders, cb, cache = {}, drag = null, moved = false, last = null, maps = {};
  function decode(s) {
    var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    var a = new Int16Array(u.buffer), out = [], cur = [];
    for (i = 0; i < a.length; i += 2) if (a[i] === 32767) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push([a[i] / 100, a[i + 1] / 100]);
    return out;
  }
  function init(canvas, onPick) {
    cv = canvas; g = cv.getContext("2d"); land = decode(DATA.land); borders = decode(DATA.borders); cb = onPick;
    gestures(cv, zoomAt, function () { drag = null; moved = true; });
    cv.addEventListener("pointerdown", function (e) { if (!e.isPrimary) return; drag = { x: e.clientX, y: e.clientY, lat: G.lat, lon: G.lon }; moved = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) {
      if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return; var k = 180 / Math.PI / radius(); G.lon = ENGINE.wrap(drag.lon - dx * k / Math.max(0.25, Math.cos(G.lat * D))); G.lat = ENGINE.clamp(drag.lat + dy * k, -88, 88); redraw();
    });
    cv.addEventListener("pointerup", function (e) {
      if (drag && !moved) { var r = cv.getBoundingClientRect(), p = inverse((e.clientX - r.left - r.width / 2) / radius(), -(e.clientY - r.top - r.height / 2) / radius()); if (p) cb(p.lat, p.lon); }
      drag = null;
    });
    cv.addEventListener("pointercancel", function () { drag = null; });
    cv.addEventListener("keydown", function (e) {
      var m = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
      if (m) { e.preventDefault(); G.lat = ENGINE.clamp(G.lat + m[0] * 8 / G.zoom, -88, 88); G.lon = ENGINE.wrap(G.lon + m[1] * 8 / G.zoom); redraw(); }
      if (e.key === "+" || e.key === "=") zoom(1.25); if (e.key === "-") zoom(0.8); if (e.key === "Enter") cb(G.lat, G.lon);
    });
  }
  function radius() { return Math.min(cv.clientWidth, cv.clientHeight) * 0.45 * G.zoom; }
  function zoom(f) { G.zoom = ENGINE.clamp(G.zoom * f, 0.9, 24); redraw(); }
  // Zoom while keeping the ground under (x, y) in place. dx, dy: how far that point has moved since
  // the last call. Returns false at the zoom limit.
  function zoomAt(f, x, y, dx, dy) {
    var was = G.zoom, R = radius(), w = cv.clientWidth / 2, h = cv.clientHeight / 2, hold = inverse((x - (dx || 0) - w) / R, -(y - (dy || 0) - h) / R);
    G.zoom = ENGINE.clamp(G.zoom * f, 0.9, 24); R = radius(); var X = (x - w) / R, Y = -(y - h) / R;
    if (hold && Math.hypot(X, Y) < 0.9) for (var i = 0; i < 8; i++) { var p = inverse(X, Y); G.lat = ENGINE.clamp(G.lat + hold.lat - p.lat, -88, 88); G.lon = ENGINE.wrap(G.lon + ENGINE.wrap(hold.lon - p.lon)); }
    redraw(); return G.zoom !== was;
  }
  // Mouse wheel, trackpad and pinch zoom for a canvas inside a page that scrolls. The wheel zooms only
  // once the mouse has really moved over the canvas, so a page scrolling past underneath a still
  // mouse keeps scrolling. At the zoom limit the wheel goes back to the page.
  function gestures(el, zoomBy, onPinch) {
    var mouse = null, armed = false, until = 0, pinch = null;
    el.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; if (mouse && (mouse[0] !== e.screenX || mouse[1] !== e.screenY)) armed = true; mouse = [e.screenX, e.screenY]; });
    el.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") armed = true; });
    el.addEventListener("pointerleave", function () { armed = false; mouse = null; });
    el.addEventListener("wheel", function (e) {
      var key = e.ctrlKey || e.metaKey; if (!key && !armed && !document.fullscreenElement) return;
      var r = el.getBoundingClientRect(), d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), f = Math.exp(-ENGINE.clamp(d * (e.ctrlKey && Math.abs(d) < 50 ? 0.01 : 0.0018), -0.4, 0.4));
      if (d && zoomBy(f, e.clientX - r.left, e.clientY - r.top)) until = e.timeStamp + 350;
      if (key || e.timeStamp < until) e.preventDefault();
    }, { passive: false });
    var read = function (e) { var a = e.touches[0], b = e.touches[1], r = el.getBoundingClientRect(); return { d: Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top }; };
    el.addEventListener("touchstart", function (e) { if (e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); pinch = read(e); onPinch(); }, { passive: false });
    el.addEventListener("touchmove", function (e) { if (!pinch || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); var q = read(e); zoomBy(q.d / pinch.d, q.x, q.y, q.x - pinch.x, q.y - pinch.y); pinch = q; }, { passive: false });
    ["touchend", "touchcancel"].forEach(function (n) { el.addEventListener(n, function (e) { if (e.touches.length < 2) pinch = null; }); });
    el.addEventListener("gesturestart", function (e) { e.preventDefault(); }); // Safari's own page zoom
  }
  function lookAt(lat, lon, z) { G.lat = lat; G.lon = lon; if (z) G.zoom = z; }
  function proj(lat, lon) {
    var p0 = G.lat * D, l = (lon - G.lon) * D, p = lat * D;
    return [Math.cos(p) * Math.sin(l), Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l), Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)];
  }
  function inverse(x, y) {
    var r = Math.hypot(x, y); if (r > 1) return null; if (r < 1e-9) return { lat: G.lat, lon: G.lon };
    var c = Math.asin(r), p0 = G.lat * D;
    return { lat: Math.asin(Math.cos(c) * Math.sin(p0) + y * Math.sin(c) * Math.cos(p0) / r) / D, lon: ENGINE.wrap(G.lon + Math.atan2(x * Math.sin(c), r * Math.cos(c) * Math.cos(p0) - y * Math.sin(c) * Math.sin(p0)) / D) };
  }
  function pathOf(e) { return cache[e.id] || (cache[e.id] = ENGINE.path(e)); }
  // Lines of equal coverage: how much of the Sun is covered at the deepest point. Found once on a 3 degree grid.
  var LEVELS = [0, 0.2, 0.4, 0.6, 0.8];
  function coverOf(e) {
    if (maps[e.id]) return maps[e.id]; var grid = [], la, lo, st = 3, out = LEVELS.map(function () { return []; });
    for (la = -87; la <= 87; la += st) { var row = []; for (lo = -180; lo <= 180; lo += st) row.push(ENGINE.cover(e, la, lo)); grid.push(row); }
    for (var i = 0; i < grid.length - 1; i++) for (var j = 0; j < grid[0].length - 1; j++) {
      var a = -87 + i * st, o = -180 + j * st, c = [[a, o, grid[i][j]], [a, o + st, grid[i][j + 1]], [a + st, o + st, grid[i + 1][j + 1]], [a + st, o, grid[i + 1][j]]];
      if (c.some(function (q) { return isNaN(q[2]); })) continue;
      LEVELS.forEach(function (v, n) {
        var hit = []; for (var s = 0; s < 4; s++) { var p = c[s], q = c[(s + 1) % 4]; if ((p[2] < v) !== (q[2] < v)) { var u = (v - p[2]) / (q[2] - p[2]); hit.push({ lat: p[0] + (q[0] - p[0]) * u, lon: p[1] + (q[1] - p[1]) * u }); } }
        for (s = 0; s + 1 < hit.length; s += 2) out[n].push([hit[s], hit[s + 1]]);
      });
    }
    return (maps[e.id] = out);
  }
  function redraw() { if (last) draw.apply(null, last); }
  function draw(e, t, place, places) {
    last = [e, t, place, places];
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = "#060505"; g.fillRect(0, 0, w, h);
    var R = radius(), cx = w / 2, cy = h / 2, X = function (p) { return cx + p[0] * R; }, Y = function (p) { return cy - p[1] * R; };
    g.fillStyle = "#17222c"; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    var line = function (pts, swap) { var pen = false; g.beginPath(); pts.forEach(function (q) { var p = swap ? proj(q[1], q[0]) : proj(q.lat, q.lon); if (p[2] < 0) { pen = false; return; } if (pen) g.lineTo(X(p), Y(p)); else g.moveTo(X(p), Y(p)); pen = true; }); g.stroke(); };
    g.strokeStyle = "#ffffff12"; g.lineWidth = 1;
    for (var a = -60; a <= 60; a += 30) { var c1 = []; for (var b = -180; b <= 180; b += 4) c1.push([b, a]); line(c1, true); }
    for (a = -180; a < 180; a += 30) { c1 = []; for (b = -88; b <= 88; b += 4) c1.push([a, b]); line(c1, true); }
    // the path
    var P = pathOf(e); g.fillStyle = "#dcae5c55";
    for (var i = 1; i < P.length; i++) { var q = [P[i - 1].l, P[i].l, P[i].r, P[i - 1].r].map(function (z) { return proj(z.lat, z.lon); }); if (q.some(function (z) { return z[2] < 0.02; })) continue; g.beginPath(); q.forEach(function (z, j) { if (j) g.lineTo(X(z), Y(z)); else g.moveTo(X(z), Y(z)); }); g.closePath(); g.fill(); }
    g.strokeStyle = "#a59b90"; g.lineWidth = 1.1; land.forEach(function (l) { line(l, true); });
    g.strokeStyle = "#a59b9055"; g.lineWidth = 0.8; borders.forEach(function (l) { line(l, true); });
    g.strokeStyle = "#dcae5c"; g.lineWidth = 1.5; line(P.map(function (z) { return z.c; }));
    var tags = [];
    // brass when the lines are the main thing, steel blue when they surround a path
    var ink = P.length ? "#7fa6c4" : "#dcae5c";
    coverOf(e).forEach(function (segs, n) {
      g.strokeStyle = ink + (n ? P.length ? "bb" : "" : "88"); g.lineWidth = 0.8 + n * 0.35; g.beginPath(); var spots = [];
      segs.forEach(function (s) { var p = proj(s[0].lat, s[0].lon), q = proj(s[1].lat, s[1].lon); if (p[2] < 0 || q[2] < 0) return; g.moveTo(X(p), Y(p)); g.lineTo(X(q), Y(q)); var x = X(p), y = Y(p), d = Math.abs(x - w * 0.62); if (x > 30 && x < w - 60 && y > 80 && y < h - 30) spots.push([x, y, d]); });
      g.stroke(); // one label on each side of the path
      spots.sort(function (a, b) { return a[2] - b[2]; }); var one = spots[0], two = P.length && one && spots.find(function (s) { return Math.hypot(s[0] - one[0], s[1] - one[1]) > 50 && Math.abs(s[0] - one[0]) < 16; });
      [one, two].forEach(function (s) { if (s && !tags.some(function (q) { return Math.abs(q[0] - s[0]) < 46 && Math.abs(q[1] - s[1]) < 20; })) tags.push([s[0], s[1], n ? LEVELS[n] * 100 + "%" : "Edge"]); });
    });
    // shadow now: ground points where the disc is fully covered (or ringed)
    var ax = ENGINE.axis(e, t);
    if (ax) {
      var k = ENGINE.at(e, t, ax.lat, ax.lon), rad = Math.abs(k.L2) * 6378, pts = [], sa = Math.max(0.12, Math.sin(k.alt * D));
      for (i = 0; i <= 40; i++) { var th = i / 40 * 2 * Math.PI, rel = (th - k.az * D), rr = rad / Math.sqrt(Math.pow(Math.cos(rel) * sa, 2) + Math.pow(Math.sin(rel), 2)), y = rr / 6378, la = ax.lat * D, lt = Math.asin(Math.sin(la) * Math.cos(y) + Math.cos(la) * Math.sin(y) * Math.cos(th)); pts.push({ lat: lt / D, lon: ax.lon + Math.atan2(Math.sin(th) * Math.sin(y) * Math.cos(la), Math.cos(y) - Math.sin(la) * Math.sin(lt)) / D }); }
      g.beginPath(); pts.forEach(function (z, j) { var p = proj(z.lat, z.lon); if (p[2] < 0) return; if (j) g.lineTo(X(p), Y(p)); else g.moveTo(X(p), Y(p)); }); g.fillStyle = "#000d"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke();
    }
    g.font = "13px Geist, sans-serif"; g.textBaseline = "middle";
    var used = [];
    tags.forEach(function (q) { g.textAlign = "center"; var tw = g.measureText(q[2]).width + 10; g.fillStyle = "#0e0d0c"; g.fillRect(q[0] - tw / 2, q[1] - 9, tw, 18); g.fillStyle = P.length ? "#b4cfe3" : ink; g.fillText(q[2], q[0], q[1] + 1); g.textAlign = "left"; used.push([q[0], q[1]]); });
    var dotAt = function (z, name, me) { var p = proj(z.lat, z.lon); if (p[2] < 0.05) return; var x = X(p), yy = Y(p); g.fillStyle = me ? "#ff7650" : "#93b7d4"; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.arc(x, yy, me ? 7 : 3.5, 0, 7); g.fill(); g.stroke();
      if (!name || (!me && used.some(function (u) { return Math.abs(u[0] - x) < 110 && Math.abs(u[1] - yy) < 17; }))) return; used.push([x, yy]); g.strokeStyle = "#060505cc"; g.lineWidth = 4; g.strokeText(name, x + 11, yy); g.fillStyle = me ? "#fff" : "#d5e2ec"; g.fillText(name, x + 11, yy); };
    dotAt(place, place.name.split(",")[0], true);
    places.forEach(function (z) { if (z[0] !== place.name) dotAt({ lat: z[1], lon: z[2] }, z[0].split(",")[0].replace(" (partial)", ""), false); });
  }
  return { init: init, draw: draw, zoom: zoom, gestures: gestures, lookAt: lookAt, pathOf: pathOf, decode: decode };
})();

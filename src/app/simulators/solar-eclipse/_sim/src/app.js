// The app: state, time, the three views and their panels.
"use strict";
(function () {
  var $ = function (id) { return document.getElementById(id); }, D = Math.PI / 180, clamp = ENGINE.clamp;
  var S = { ecl: ECLIPSES.list[0], place: null, loc: null, t: 0, mode: "watch", level: "plain", playing: false, look: { az: 0, alt: 0 }, fov: 0, dirty: true, cmp: null, custom: null, cam: "above", follow: true, dist: 0, exp: "pinhole" };
  var CAM = { sensor: "ff", focal: 400, f: 8, iso: 400, t: 1 / 30, filter: "none", mount: "fixed", wide: false, portrait: false, dx: 0, dy: 0, merged: false, setup: "tele", gap: 5, subj: 20 };
  var hasGl = GL.init($("view")), hasSpace = SPACE.init($("space"), function (moved) { if (moved) { S.follow = false; var f = $("sFollow"); if (f) f.checked = false; } S.dirty = true; }), quality = 1, tnodes = [], scene = null, camNow = null, stageId = "";
  var FNUMS = [1.4, 1.8, 2, 2.8, 4, 5.6, 6.3, 8, 11, 16, 22], ISOS = [50, 100, 200, 400, 800, 1600, 3200, 6400];

  try { var sv = JSON.parse(localStorage.getItem("eclipse-sim") || "{}"); if (sv.level === "tech") S.level = "tech"; } catch (x) { /* private mode */ }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function opt(v, n, sel) { return '<option value="' + esc(v) + '"' + (sel ? " selected" : "") + ">" + esc(n) + "</option>"; }

  // ---- Time --------------------------------------------------------------------------------------------
  function dateParts(ms, tz, o) {
    if (typeof tz === "number") return new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: "UTC" }, o)).format(new Date(ms + tz * 3600e3));
    return new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: tz }, o)).format(new Date(ms));
  }
  function clockAt(t, sec) { var o = { hour: "numeric", minute: "2-digit" }; if (sec) o.second = "2-digit"; return dateParts(ENGINE.msOf(S.ecl, t), S.place.tz, o); }
  function zoneName(p) {
    p = p || S.place;
    if (typeof p.tz === "number") return "UTC" + (p.tz < 0 ? "−" : "+") + Math.abs(p.tz);
    var a = new Intl.DateTimeFormat("en-US", { timeZone: p.tz, timeZoneName: "short" }).formatToParts(new Date(ENGINE.msOf(S.ecl, 0))).find(function (x) { return x.type === "timeZoneName"; }); return a ? a.value.replace("GMT", "UTC").replace("-", "−") : "";
  }
  function span(sec) { sec = Math.round(Math.abs(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? h + " h " + m + " min" : m ? m + " min" + (m < 10 && s ? " " + s + " s" : "") : s + " s"; }
  function pct(x) { var v = x * 100; return v >= 99 && v < 100 ? (Math.floor(v * 10) / 10) + "%" : Math.round(v) + "%"; }
  function central() { return S.loc.kind === "total" || S.loc.kind === "annular"; }

  // In the space view the timeline covers the shadow's whole trip across Earth.
  var trips = {};
  function trip() {
    var e = S.ecl; if (trips[e.id]) return trips[e.id];
    var P = GLOBE.pathOf(e), hit = [], n; for (n = -4; n <= 4; n += 1 / 60) { var f = SPACE.frame(e, n); if (Math.hypot(f.ax, f.ay) < 1 + f.l1) hit.push(n); }
    return (trips[e.id] = { a: P.length ? P[0].t : hit[0], b: P.length ? P[P.length - 1].t : hit[hit.length - 1], p1: hit[0], p2: hit[hit.length - 1] });
  }
  function buildTime() {
    var L = S.loc, m = 1 / 60;
    if (S.mode === "space") { var T = trip(); tnodes = [[T.p1 - 0.05, 0], [T.p2 + 0.05, 1]]; return; }
    if (L.kind === "none") { tnodes = [[-1.5, 0], [1.5, 1]]; return; }
    if (central()) { var e = Math.min(3 * m, (L.c2 - L.c1) / 3); tnodes = [[L.c1 - 0.12, 0], [L.c1, 0.04], [L.c2 - e, 0.3], [L.c2 - 20 / 3600, 0.39], [L.c2 + 8 / 3600, 0.45], [L.c3 - 8 / 3600, 0.55], [L.c3 + 20 / 3600, 0.61], [L.c3 + e, 0.7], [L.c4, 0.96], [L.c4 + 0.12, 1]]; if (L.c3 - L.c2 < 40 / 3600) { tnodes.splice(4, 2, [L.max, 0.5]); } }
    else tnodes = [[L.c1 - 0.12, 0], [L.c1, 0.04], [L.max, 0.5], [L.c4, 0.96], [L.c4 + 0.12, 1]];
  }
  function interp(x, a, b) { for (var i = 1; i < tnodes.length; i++) if (x <= tnodes[i][a] || i === tnodes.length - 1) { var p = tnodes[i - 1], q = tnodes[i]; return p[b] + (q[b] - p[b]) * clamp((x - p[a]) / (q[a] - p[a]), 0, 1); } }
  function uOf(t) { return interp(t, 0, 1); } function tAt(u) { return interp(u, 1, 0); }

  function setTime(t) { S.t = clamp(t, tnodes[0][0], tnodes[tnodes.length - 1][0]); S.dirty = true; }
  function autoSpeed() {
    var L = S.loc; if (S.mode === "space") return 600; if (!central()) return 400;
    var d = Math.min(Math.abs(S.t - L.c2), Math.abs(S.t - L.c3)) * 3600;
    return d < 15 ? 2.5 : d < 40 ? 6 : S.t > L.c2 && S.t < L.c3 ? 24 : d < 180 ? 22 : 420;
  }

  // ---- Stages ------------------------------------------------------------------------------------------
  function stageOf(t) {
    var L = S.loc, sec = 1 / 3600;
    if (L.kind === "none") return "before";
    if (scene && scene.alt < -0.4) return "down";
    if (t < L.c1) return "before"; if (t > L.c4) return "fourth"; if (t < L.c1 + 0.12) return "first";
    if (L.kind === "partial") return Math.abs(t - L.max) < 0.08 ? "partialMax" : t < L.max ? "partial" : "after";
    if (t < L.c2 - 0.25) return "partial";
    if (L.kind === "annular") { if (t < L.c2 - 25 * sec) return "partial"; if (t < L.c2 + 5 * sec || Math.abs(t - L.c3) < 10 * sec) return "ringEdge"; return t < L.c3 ? "ring" : "after"; }
    if (t < L.c2 - 120 * sec) return "deep"; if (t < L.c2 - 15 * sec) return "last"; if (t < L.c2) return "diamond";
    if (t < L.c2 + Math.min(10 * sec, (L.c3 - L.c2) / 4)) return "second"; if (t < L.c3 - Math.min(12 * sec, (L.c3 - L.c2) / 4)) return "total"; if (t < L.c3) return "ending"; if (t < L.c3 + 60 * sec) return "third";
    return "after";
  }
  function jumps() {
    var L = S.loc, s = 1 / 3600; if (L.kind === "none") return [];
    if (L.kind === "partial") return [["Start", L.c1 + 0.02], ["Halfway in", (L.c1 + L.max) / 2], ["Deepest", L.max], ["Halfway out", (L.c4 + L.max) / 2], ["End", L.c4 - 0.02]];
    if (L.kind === "annular") return [["Start", L.c1 + 0.02], ["Half covered", (L.c1 + L.c2) / 2], ["Ring closes", L.c2 - 1 * s], ["Mid-ring", L.max], ["Ring breaks", L.c3 + 1 * s], ["End", L.c4 - 0.02]];
    return [["Start", L.c1 + 0.02], ["Half covered", (L.c1 + L.c2) / 2], ["Strange light", L.c2 - 0.08], ["Shadow arrives", L.c2 - 40 * s], ["Diamond ring", L.c2 - 5 * s], ["Pink arc", L.c2 + 2.5 * s], ["Mid-totality", L.max], ["Sun returns", L.c3 + 4 * s], ["End", L.c4 - 0.02]];
  }
  function altAt(t) { var a = ENGINE.at(S.ecl, t, S.place.lat, S.place.lon).alt; return a + SKY.refraction(a); }
  // The part of the eclipse with the Sun up here: start, end, and whether sunrise or sunset cuts it.
  function seen() {
    var L = S.loc, n = 200, st = (L.c4 - L.c1) / n, a = null, b = null, i, t; for (i = 0; i <= n; i++) { t = L.c1 + i * st; if (altAt(t) > -0.27) { if (a === null) a = t; b = t; } }
    if (a === null) return null; var edge = function (down, up) { for (var j = 0; j < 20; j++) { var m = (down + up) / 2; if (altAt(m) > -0.27) up = m; else down = m; } return up; };
    var rise = a > L.c1, set = b < L.c4 - st / 2; return { a: rise ? edge(a - st, a) : L.c1, b: set ? edge(b + st, b) : L.c4, rise: rise, set: set };
  }
  function eyeOk() { var L = S.loc; return L.kind === "total" && S.t > L.c2 && S.t < L.c3; }
  function filterOff() { var L = S.loc; return L.kind === "total" && S.t > L.c2 - 10 / 3600 && S.t < L.c3 + 5 / 3600; }

  // ---- Drawing -----------------------------------------------------------------------------------------
  function dpr() { return Math.min(window.devicePixelRatio || 1, 2) * quality; }
  function size(cv, w, h) { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  var EYE = { mode: 0, scale: 1 };
  function sunDev() { // how the magnified Sun is shown
    if (eyeOk()) return { mode: 2, scale: 1, spikes: 0 };
    if (filterOff()) return { mode: 1, scale: 1 / 60 / 0.64, noise: 0.004, spikes: 1 };
    return { mode: 1, scale: 7 * Math.pow(2, -PHOTO.SUN_Q) / Math.max(0.05, scene.tsun[1]), noise: 0, tint: [1.2, 0.82, 0.42] };
  }
  // One lens and one aim per place, so the horizon keeps its shape and height from start to end. A Sun
  // higher than 62 degrees doesn't fit above the horizon in a straight-line view, so those places get
  // the curved wide view the whole time.
  function lens() {
    var slim = $("stage").clientWidth < 600; if (S.lens && S.lens.loc === S.loc && S.lens.slim === slim) return S.lens;
    var L = S.loc, hi = 0, a = L.kind === "none" ? L.max - 1 : L.c1, b = L.kind === "none" ? L.max + 1 : L.c4;
    for (var i = 0; i <= 24; i++) hi = Math.max(hi, ENGINE.at(S.ecl, a + (b - a) * i / 24, S.place.lat, S.place.lon).alt);
    var wide = hi > 62, f = wide ? slim ? 112 : 104 : Math.max(56, hi + 18);
    return (S.lens = { loc: L, slim: slim, wide: wide, f: f, alt: wide ? slim ? 43 : clamp(hi - 44, 34, 40) : f / 2 - 9, az: L.atMax.az });
  }
  function drawWatch() {
    var st = $("stage"), w = st.clientWidth, h = st.clientHeight, cv = $("view"), k = dpr(); cv.style.cssText = ""; size(cv, w * k, h * k);
    var asp = w / h, L = lens(), f = S.fov || L.f, close = f < 9;
    // Zooming in turns smoothly from the fixed view toward the Sun.
    var z = clamp((L.f - f) / (L.f - 9), 0, 1), half = Math.atan(Math.tan(L.f * D / (L.wide ? 4 : 2)) * asp) / D * (L.wide ? 2 : 1);
    var off = ENGINE.wrap(scene.az - L.az), room = half * 0.33 / Math.max(0.15, Math.cos(scene.alt * D)) * (1 - z), turn = off - clamp(off, -room, room);
    var cam = GL.camera(L.az + turn + S.look.az, clamp(L.alt + (scene.alt - L.alt) * z + S.look.alt, -20, 89.5), f, asp, L.wide); camNow = cam; camNow.f = f;
    GL.render(scene, cam, { x: 0, y: 0, w: cv.width, h: cv.height }, close ? sunDev() : EYE);
    var lp = $("loupe"), show = !close && scene.alt > -0.5; lp.style.display = show ? "" : "none";
    if (show) {
      var s = Math.round(Math.min(210, w * 0.31, h * 0.42)), pad = w < 600 ? 10 : 16, cap = 26; lp.style.width = s + "px"; lp.style.left = pad + "px"; lp.style.bottom = pad + "px";
      var free = filterOff(); GL.render(scene, GL.camera(scene.az, scene.alt, free ? 2.7 : 0.78, 1, false), { x: Math.round(pad * k), y: Math.round((pad + cap) * k), w: Math.round(s * k), h: Math.round(s * k) }, Object.assign({ round: true }, sunDev()));
      $("loupeCap").textContent = eyeOk() ? "Sun, magnified" : free ? "As a camera sees it" : "Through a solar filter";
    }
    labels(cam, w, h, show ? [pad + s + 10, h - pad - cap - s - 14] : null);
  }
  function labels(cam, w, h, box) {
    var out = [];
    if (cam.f > 25) {
      [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]].forEach(function (c) { var p = GL.project(cam, GL.dirOf(c[1], -3.4)); if (p && Math.abs(p[0]) < 0.96 && Math.abs(p[1]) < 0.97) out.push([p, c[0], "dir"]); });
      if (scene.unc < 0.004) scene.stars.filter(function (s) { return s.planet ? s.mag < 1.5 : s.mag < 0.3; }).forEach(function (s) { var p = GL.project(cam, s.d); if (p && Math.abs(p[0]) < 0.94 && Math.abs(p[1]) < 0.94) out.push([p, s.name, "star"]); });
    }
    if (box) out = out.filter(function (o) { return (o[0][0] + 1) / 2 * w > box[0] || (1 - o[0][1]) / 2 * h < box[1]; });
    var put = []; out.forEach(function (o) { // nudge names that would land on each other
      if (o[2] !== "star") return; var x = (o[0][0] + 1) / 2 * w, y = (1 - o[0][1]) / 2 * h; o.dy = 0;
      while (o.dy < 60 && put.some(function (q) { return Math.abs(q[0] - x) < 62 && Math.abs(q[1] - y - o.dy) < 16; })) o.dy += 8; put.push([x, y + o.dy]);
    });
    $("labels").innerHTML = out.map(function (o) { return '<span class="' + o[2] + '" style="left:' + ((o[0][0] + 1) / 2 * w).toFixed(1) + "px;top:" + ((1 - o[0][1]) / 2 * h + (o.dy || 0)).toFixed(1) + 'px">' + esc(o[1]) + "</span>"; }).join("");
  }

  function sensor(c) { var s = PHOTO.SENSORS[c.sensor]; return c.portrait ? { w: s.h, h: s.w, px: s.px * s.h / s.w, name: s.name } : s; }
  function photoCam(c, sc) {
    var s = sensor(c), fy = PHOTO.fov(s.h, c.focal), hv = fy / 2, alt = sc.alt;
    if (c.wide) alt = Math.min(sc.alt, Math.max(hv * 0.72, sc.alt - hv * 0.78));
    return GL.camera(sc.az + c.dx / Math.max(0.15, Math.cos(alt * D)), clamp(alt + c.dy, -30, 89.8), fy, s.w / s.h, false);
  }
  function photoDev(c, sc, cam, wpx) {
    var tint = c.filter === "none" ? null : [1.15, 0.86, 0.5];
    if (c.merged) return { mode: 2, scale: Math.pow(2, -PHOTO.FILTERS[c.filter]), tint: tint, spikes: 0 };
    var dev = { mode: 1, scale: c.t * c.iso / (c.f * c.f) * Math.pow(2, -PHOTO.FILTERS[c.filter]), noise: 0.0035 * Math.sqrt(c.iso / 100), spikes: c.f >= 4 ? 1 : 0.4, tint: tint };
    if (c.mount === "fixed") {
      var a = SKYAT(S.t - c.t / 7200), b = SKYAT(S.t + c.t / 7200), p = GL.project(cam, a), q = GL.project(cam, b);
      if (p && q) { dev.drift = [(p[0] - q[0]) / 2, (p[1] - q[1]) / 2]; dev.taps = clamp(Math.ceil(Math.hypot(dev.drift[0], dev.drift[1]) * wpx / 1.5), 1, 48); }
    }
    return dev;
  }
  function SKYAT(t) { var a = ENGINE.at(S.ecl, t, S.place.lat, S.place.lon); return GL.dirOf(a.az, a.alt + SKY.refraction(a.alt)); }
  function drawPhoto() {
    var st = $("stage"), W = st.clientWidth, H = st.clientHeight, pad = W < 600 ? 8 : 22, top = W < 600 ? 44 : 58, s = sensor(CAM), a = s.w / s.h, w = W - pad * 2, h = H - top - (W < 600 ? 74 : 54); if (w / h > a) w = h * a; else h = w / a;
    var cv = $("view"), k = dpr(); cv.style.cssText = "width:" + w + "px;height:" + h + "px;left:" + (W - w) / 2 + "px;top:" + (top + (H - top - (W < 600 ? 74 : 54) - h) / 2) + "px"; size(cv, w * k, h * k);
    var cam = photoCam(CAM, scene); camNow = cam; camNow.f = PHOTO.fov(s.h, CAM.focal); camNow.hpx = h;
    GL.render(scene, cam, { x: 0, y: 0, w: cv.width, h: cv.height }, photoDev(CAM, scene, cam, cv.width)); $("labels").innerHTML = "";
  }
  function flatCanvas() { var st = $("stage"), k = Math.min(window.devicePixelRatio || 1, 2), cv = $("flat"); size(cv, st.clientWidth * k, st.clientHeight * k); return { cv: cv, k: k, w: st.clientWidth, h: st.clientHeight }; }
  function drawSpace() {
    var st = $("stage"), w = st.clientWidth, h = st.clientHeight; $("labels").innerHTML = "";
    if (S.cam === "side") { var f = flatCanvas(), g = f.cv.getContext("2d"); g.setTransform(f.k, 0, 0, f.k, 0, 0); SPACE.side(g, f.w, f.h, S.dist || realDist(), sunDist()); return; }
    if (!hasSpace) return; var cv = $("space"), k = dpr(); size(cv, w * k, h * k);
    var T = trip(), ax = ENGINE.axis(S.ecl, clamp(S.t, T.a + 0.002, T.b - 0.002)); if (S.follow) { if (!ax) ax = SPACE.nearest(S.ecl, S.t); SPACE.turn(ax.lat, ax.lon); }
    SPACE.draw(S.ecl, S.t, S.cam, true); var p = SPACE.project(S.place.lat, S.place.lon);
    if (p && Math.abs(p[0]) < 0.97 && Math.abs(p[1]) < 0.97) $("labels").innerHTML = '<span class="here" style="left:' + ((p[0] + 1) / 2 * w).toFixed(1) + "px;top:" + ((1 - p[1]) / 2 * h).toFixed(1) + 'px">' + esc(S.place.name.split(",")[0].replace(" (partial)", "")) + "</span>";
  }
  function sunDist() { return 696000 / Math.sin(SKY.sunRadius(ENGINE.msOf(S.ecl, 0)) * D); }
  function realDist() { var T = trip(), best = null; for (var i = 0; i <= 10; i++) { var t = T.a + (T.b - T.a) * i / 10, a = ENGINE.axis(S.ecl, t), z = a ? ENGINE.at(S.ecl, t, a.lat, a.lon).zeta : -1; if (!best || z > best[1]) best = [t, z]; } return SPACE.moonDistance(S.ecl, best[0]); }
  var labCap = "";
  function drawLab() { $("labels").innerHTML = ""; var f = flatCanvas(); labCap = LAB.draw(S.exp, f.cv, f.k, { scene: scene, loc: S.loc, t: S.t, ecl: S.ecl, place: S.place }); }
  function moment(id) { var L = S.loc; if (id === "c2" && L.kind === "total") return L.c2 - 1.5 / 3600; if (id === "p") return central() ? L.c1 + (L.c2 - L.c1) * 0.62 : L.c1 + (L.max - L.c1) * 0.75; return L.max; }
  function setupOf(d) { return S.loc.kind === "total" ? d.total : d.part; }
  function drawThumbs() {
    if (!hasGl || S.loc.kind === "none") return; var keepT = S.t, keepS = scene, cv = $("view"), ow = cv.width, oh = cv.height; cv.width = 300; cv.height = 200;
    CONTENT.SETUPS.forEach(function (d) {
      var el = document.querySelector('[data-thumb="' + d.id + '"]'); if (!el) return; var c = Object.assign({}, CAM, { portrait: false, dx: 0, dy: 0, merged: false, wide: false }, setupOf(d), { mount: d.mount });
      S.t = moment(c.when); scene = SKY.scene(S.ecl, S.place, S.t); var cam = photoCam(c, scene); GL.render(scene, cam, { x: 0, y: 0, w: 300, h: 200 }, photoDev(c, scene, cam, 300)); el.getContext("2d").drawImage(cv, 0, 0);
    });
    S.t = keepT; scene = keepS; cv.width = ow; cv.height = oh; S.dirty = true;
  }

  // ---- Timeline ----------------------------------------------------------------------------------------
  function drawChart() {
    var cv = $("chart"), k = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext("2d"); if (!w) return; size(cv, w * k, h * k); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    var L = S.loc, y0 = h - 20;
    if (S.mode === "space") {
      var T = trip(), nr = w < 520; g.fillStyle = "#2a4459"; g.fillRect(uOf(T.a) * w, 0, (uOf(T.b) - uOf(T.a)) * w, y0); g.beginPath(); g.moveTo(0, y0);
      for (var j = 0; j <= 160; j++) { var F = SPACE.frame(S.ecl, tAt(j / 160)), q0 = clamp((1 + F.l1 - Math.hypot(F.ax, F.ay)) / (1 + F.l1), 0, 1); g.lineTo(j / 160 * w, y0 - q0 * (y0 - 8)); }
      g.lineTo(w, y0); g.closePath(); g.fillStyle = "#dcae5c40"; g.fill(); g.strokeStyle = "#dcae5c"; g.lineWidth = 1.5; g.stroke();
      if (L.kind !== "none") { g.fillStyle = "#ff7650"; g.fillRect(uOf(L.max) * w - 1, 0, 2, y0); }
      $("ticks").innerHTML = [[T.a, nr ? "Lands" : "Shadow lands"], [T.b, nr ? "Leaves" : "Shadow leaves"]].map(function (q, i) { return '<span class="mid" style="left:' + (uOf(q[0]) * 100).toFixed(2) + "%" + (S.ecl.kind === "partial" ? ";transform:translateX(" + (i ? "-100%" : "0") + ")" : "") + '">' + q[1] + "</span>"; }).join(""); return;
    }
    if (central()) { g.fillStyle = L.kind === "total" ? "#2a4459" : "#4a3a1e"; g.fillRect(uOf(L.c2) * w, 0, (uOf(L.c3) - uOf(L.c2)) * w, y0); }
    g.beginPath(); g.moveTo(0, y0);
    for (var i = 0; i <= 240; i++) { var a = ENGINE.at(S.ecl, tAt(i / 240), S.place.lat, S.place.lon), f = a.alt > -0.8 ? ENGINE.uncovered(a.sep, a.k) : 0, v = clamp(1 + Math.log2(Math.max(f, 1e-5)) / 14, 0.03, 1); g.lineTo(i / 240 * w, y0 - v * (y0 - 8)); }
    g.lineTo(w, y0); g.closePath(); g.fillStyle = "#dcae5c40"; g.fill(); g.strokeStyle = "#dcae5c"; g.lineWidth = 1.5; g.stroke();
    var tick = [], narrow = w < 520;
    if (L.kind !== "none") tick = central() ? [[L.c1, "Starts", "C1"], [L.c2, narrow ? "" : L.kind === "total" ? "Totality" : "Ring", "C2"], [L.c3, narrow ? "" : "Sun returns", "C3"], [L.c4, "Ends", "C4"]] : [[L.c1, "Starts", "C1"], [L.max, "Deepest", "Max"], [L.c4, "Ends", "C4"]];
    if (L.kind === "annular" && !narrow) tick[2][1] = "Ring ends";
    if (narrow && central()) tick.splice(1, 2, [L.max, L.kind === "total" ? "Totality" : "Ring", "C2–C3"]);
    $("ticks").innerHTML = tick.map(function (q) { return '<span style="left:' + (uOf(q[0]) * 100).toFixed(2) + '%">' + (S.level === "tech" ? q[2] : q[1]) + "</span>"; }).join("");
  }
  function drawCursor() { $("track").style.setProperty("--at", (uOf(S.t) * 100).toFixed(3) + "%"); var u = Math.round(uOf(S.t) * 10000), r = $("scrub"); if (document.activeElement !== r || S.playing) r.value = u; r.setAttribute("aria-valuetext", clockAt(S.t, true) + ", " + (S.mode === "space" ? "shadow over Earth" : CONTENT.STAGES[stageOf(S.t)].name)); }

  // ---- Panels ------------------------------------------------------------------------------------------
  function summary() {
    var L = S.loc, n = esc(S.place.name.replace(" (partial)", ""));
    if (L.kind === "none" || !L.up) return "This eclipse can't be seen from " + n + ".";
    if (L.kind === "total") return "Total eclipse in " + n + ", with <b>" + span(L.dur) + "</b> of totality.";
    if (L.kind === "annular") return "Annular eclipse in " + n + ", with the ring visible for <b>" + span(L.dur) + "</b>.";
    return "Partial eclipse in " + n + ". At most <b>" + pct(L.obsc) + "</b> of the Sun is covered.";
  }
  function paneWatch() {
    var id = stageOf(S.t), C = CONTENT.STAGES[id], tech = S.level === "tech"; stageId = id;
    var none = S.loc.kind === "none";
    $("paneWatch").innerHTML = '<p class="sum">' + summary() + "</p>" + (none ? "<p class='body'>Choose another place, or open Plan and pick a spot on the map.</p>" :
      "<h2>" + C.name + '</h2><p class="body">' + (tech ? C.t : C.p) + '</p><p class="look"><b>Look for</b> ' + C.look + "</p>" +
      '<div class="jumps" role="group" aria-label="Jump to a stage">' + jumps().map(function (j, i) { return '<button type="button" data-jump="' + i + '">' + j[0] + "</button>"; }).join("") + "</div>" +
      (tech ? '<table class="nums"><tbody id="nums"></tbody></table>' : "") +
      '<p class="note">Calculated times can be off by several seconds, mostly because the Moon\'s edge is uneven. ' + farNote() + 'The corona, prominences and beads are illustrative: their real shapes can\'t be known ahead of time. The view assumes a clear sky.</p>' + sources());
    if (tech && !none) nums();
  }
  function nums() {
    var a = scene.at, el = $("nums"); if (!el) return; var r = function (n, v) { return "<tr><th>" + n + '</th><td class="n">' + v + "</td></tr>"; };
    el.innerHTML = r("Magnitude now", a.sep < 1 + a.k ? ((1 + a.k - a.sep) / 2 > a.k ? a.k : (1 + a.k - a.sep) / 2).toFixed(4) : "0") + r("Disc covered", (100 * (1 - scene.unc)).toFixed(2) + "%") + r("Light lost", scene.unc > 0 ? (-Math.log2(scene.unc)).toFixed(1) + " stops" : "All direct light") + r("Moon to Sun diameter", a.k.toFixed(4)) + r("Center separation", (a.sep * scene.sd * 3600).toFixed(0) + "″") + r("Sun altitude, azimuth", scene.alt.toFixed(1) + "°, " + scene.az.toFixed(1) + "°") + r("Sun diameter", (scene.sd * 120).toFixed(2) + "′") + r("Universal Time", dateParts(scene.ms, "UTC", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
  }
  function sources() { return '<p class="src">Sources: ' + CONTENT.SOURCES.map(function (s, i) { return '<a target="_blank" rel="noopener" href="' + (s[1] || S.ecl.page) + '">' + (i ? s[0] : "Eclipse Predictions by Fred Espenak, www.EclipseWise.com") + "</a>"; }).join("; ") + ".</p>"; }

  function km(x) { return Math.round(x).toLocaleString("en-US") + " km"; }
  function spaceFacts() {
    var e = S.ecl, T = trip(), on = S.t > T.a && S.t < T.b, el = $("sFacts"); if (!el) return; var r = function (a, b) { return "<tr><th>" + a + '</th><td class="n">' + b + "</td></tr>"; };
    if (S.cam === "side") {
      var d = S.dist || realDist(), c = SPACE.cone(d, sunDist()); $("sDistOut").textContent = km(d);
      el.innerHTML = r(S.ecl.kind === "partial" && !S.dist ? "If the center reached Earth" : "What people see", c.total ? "Total eclipse" : "Annular eclipse") + r("Shadow length", km(c.length)) + r("Moon to the ground", km(c.gap)) + r(c.total ? "Full shadow on the ground" : "Ring zone on the ground", Math.round(c.width) + " km wide") + (S.level === "tech" ? r("Moon to Sun diameter", c.k.toFixed(4)) + r("Sun distance", (sunDist() / 1e6).toFixed(1) + " million km") : ""); return;
    }
    if (!GLOBE.pathOf(e).length) {
      var near = 9; for (var i = 0; i <= 200; i++) { var F = SPACE.frame(e, T.a + (T.b - T.a) * i / 200); near = Math.min(near, Math.hypot(F.ax, F.ay)); }
      el.innerHTML = r("Center of the shadow", "Misses Earth") + r("Closest it gets", "About " + Math.round((near - 0.997) * 63.78) * 100 + " km above the ground") + r("Most covered anywhere", pct(ENGINE.local(e, e.check.lat, e.check.lon).obsc) + ", in " + e.check.where); return;
    }
    if (!on) { el.innerHTML = r("Full shadow", "Not on Earth now"); return; }
    var a = ENGINE.axis(e, S.t), dt = 1 / 240, b = ENGINE.axis(e, Math.min(T.b, S.t + dt)), c0 = ENGINE.axis(e, Math.max(T.a, S.t - dt)), P = GLOBE.pathOf(e).reduce(function (x, y) { return Math.abs(y.t - S.t) < Math.abs(x.t - S.t) ? y : x; }), l = ENGINE.local(e, a.lat, a.lon), sp = 0;
    if (b && c0) { var v1 = Math.acos(clamp(Math.sin(b.lat * D) * Math.sin(c0.lat * D) + Math.cos(b.lat * D) * Math.cos(c0.lat * D) * Math.cos((b.lon - c0.lon) * D), -1, 1)) * 6371 / (Math.min(T.b, S.t + dt) - Math.max(T.a, S.t - dt)); sp = v1; }
    el.innerHTML = r("Shadow speed over the ground", Math.round(sp / 10) * 10 >= 10000 ? "Over 10,000 km/h" : (Math.round(sp / 10) * 10).toLocaleString("en-US") + " km/h") + r("Path width here", Math.round(P.l.km + P.r.km) + " km") + r((e.kind === "total" ? "Totality" : "Ring") + " at the center", span(l.dur)) + r("Sun height there", Math.round(ENGINE.at(e, S.t, a.lat, a.lon).alt) + "°") + (S.level === "tech" ? r("Center of the shadow", Math.abs(a.lat).toFixed(2) + "°" + (a.lat < 0 ? "S" : "N") + " " + Math.abs(a.lon).toFixed(2) + "°" + (a.lon < 0 ? "W" : "E")) : "");
  }
  var SPACE_TEXT = {
    above: ["The shadow crosses Earth", "The wide gray smudge is where the Sun is partly covered. The small black spot in it is the full shadow, and only people under that spot see totality. It races east because the Moon moves faster than the ground turns.", "The penumbra is about 7,000 km across, the umbra at most a few hundred. Near sunrise and sunset the umbra strikes at a slant, so it stretches out and its ground speed soars."],
    moon: ["Looking back from the Moon", "This is Earth as you'd see it standing on the Moon during the eclipse. You see no eclipse of the Sun from there, just a full Earth with a dark smudge crossing it.", "The view is along the shadow axis, so the Sun is directly behind you and Earth is full. Earth spans about 2° from here, nearly four times the Moon's width in our sky."],
    side: ["Why the shadow is so small", "The Moon's full shadow is a cone that comes to a point close to Earth's distance. When the Moon is near, the tip reaches the ground and the eclipse is total. When it is far, the tip falls short and you see a ring. Move the Moon and watch it change.", "Umbra length is the Moon to Sun distance × Moon radius ÷ (Sun radius − Moon radius), about 374,000 km on average. The Moon's distance runs from about 356,400 to 406,700 km, so both outcomes occur. Figures are for a shadow falling straight down."]
  };
  function paneSpace() {
    var x = SPACE_TEXT[S.cam], T = trip(), tech = S.level === "tech", side = S.cam === "side", d = S.dist || realDist(), body = x[tech ? 2 : 1]; if (S.ecl.kind === "annular" && !side) body = body.replace("The small black spot in it is the full shadow, and only people under that spot see totality.", "The darkest patch in it is where people see the ring.").replace("the umbra at most a few hundred. Near sunrise and sunset the umbra strikes", "the antumbra a few hundred. Near sunrise and sunset it strikes"); if (S.ecl.kind === "partial") body = side ? body + " In this eclipse the cone's center line passes just above the Arctic, so nobody stands under it." : S.cam === "above" ? "The wide gray smudge is where the Sun is partly covered. The center of the Moon's shadow passes just above the Arctic and misses Earth, so everyone sees a partial eclipse at most." + (tech ? " Gamma is " + S.ecl.check.gamma + ": the axis passes that many Earth radii from Earth's center. The penumbra is about 7,000 km across." : "") : body;
    $("paneSpace").innerHTML = '<div class="seg" role="group" aria-label="Camera">' + [["above", "Above Earth"], ["moon", "From the Moon"], ["side", "Side view"]].map(function (c) { return '<button type="button" data-cam="' + c[0] + '" aria-pressed="' + (c[0] === S.cam) + '">' + c[1] + "</button>"; }).join("") + "</div><h2>" + x[0] + '</h2><p class="body">' + body + "</p>" +
      (side ? '<label class="field"><span>Earth to Moon distance <output id="sDistOut"></output></span><input type="range" id="sDist" min="356400" max="406700" step="100" value="' + Math.round(d) + '"></label><div class="jumps"><button type="button" data-dist="356400">Closest</button><button type="button" data-dist="0">' + S.ecl.name + '</button><button type="button" data-dist="406700">Farthest</button></div>' :
        (S.cam === "above" ? '<label class="sw"><input type="checkbox" id="sFollow"' + (S.follow ? " checked" : "") + "><span>Follow the shadow</span></label>" : "") + '<div class="jumps" role="group" aria-label="Jump to a moment">' + [["Shadow lands", T.a + 0.01], ["Halfway", (T.a + T.b) / 2]].concat(S.loc.kind === "none" ? [] : [[(S.ecl.kind === "partial" ? "Deepest in " : "Over ") + esc(S.place.name.split(",")[0].replace(" (partial)", "")), S.loc.max]], [["Shadow leaves", T.b - 0.01]]).map(function (j) { return '<button type="button" data-time="' + j[1] + '">' + j[0] + "</button>"; }).join("") + "</div>") +
      '<table class="nums"><tbody id="sFacts"></tbody></table>' + (side ? "" : '<p class="note">' + (S.ecl.kind === "partial" ? "" : "The brass lines are the center and edges of the path. ") + 'The shadow is calculated. Clouds and ground colors are illustrative.</p>') + sources();
    spaceFacts();
  }
  function labMoment(id) {
    var L = S.loc, s = 1 / 3600, c = central(), k = LAB.byId(id).jump; if (L.kind === "none") return S.t; if (!c) return k === "after" ? L.max + 0.25 : L.c1 + (L.max - L.c1) * 0.9;
    return { deep: L.c1 + (L.c2 - L.c1) * 0.72, thin: L.c2 - 150 * s, total: L.max, after: L.c3 + 0.2, last: L.c2 - 30 * s, flash: L.kind === "total" ? L.c2 + 1 * s : L.max }[k];
  }
  function paneLab() {
    var x = LAB.byId(S.exp), tech = S.level === "tech", need = { colors: 1, bands: 1, flash: 1 }[x.id] && S.loc.kind !== "total";
    $("paneLab").innerHTML = '<div class="picks" role="group" aria-label="Experiment">' + LAB.LIST.map(function (e) { return '<button type="button" data-exp="' + e.id + '" aria-pressed="' + (e.id === x.id) + '">' + e.name + "<small>" + e.level + "</small></button>"; }).join("") + "</div><h2>" + x.name + '</h2><p class="body">' + (tech ? x.t : x.p) + "</p>" + (need ? '<p class="msg">This one needs totality, and there is none from this place.</p>' : "") + LAB.controls(x.id) +
      "<h3>What you need</h3><ul class='plain'>" + x.gear.map(function (g) { return "<li>" + g + "</li>"; }).join("") + "</ul><p class='note'><b>When</b> " + x.when + ".</p><h3>How to do it</h3><ol class='plain'>" + x.steps.map(function (g) { return "<li>" + g + "</li>"; }).join("") + "</ol>" + (x.warn ? '<p class="msg bad"><b>Safety</b> ' + x.warn + "</p>" : "") +
      '<p class="src">Source: ' + [x.src, x.src2].filter(Boolean).map(function (s) { return '<a target="_blank" rel="noopener" href="' + s[1] + '">' + s[0] + "</a>"; }).join("; ") + ".</p>" + (x.id === "radio" ? '<p class="note">Einstein\'s light bending, measured at the 1919 eclipse, is left out on purpose. Shifts that small are beyond nearly all visitors\' gear.</p>' : "");
  }

  var WORD = { blown: "Burned out", bright: "Too bright", good: "Good", dim: "Too dark", dark: "Black" };
  function panePhoto() {
    if (S.loc.kind === "none") { $("panePhoto").innerHTML = '<p class="sum">' + summary() + "</p>"; return; }
    var tot = S.loc.kind === "total";
    $("panePhoto").innerHTML = '<h2>What will my photo look like?</h2><p class="body">Start from a setup, then change anything. The frame above the timeline shows the photo you would get at that moment.</p>' +
      '<div class="setups">' + CONTENT.SETUPS.map(function (d) { return '<button type="button" data-setup="' + d.id + '"><canvas width="300" height="200" data-thumb="' + d.id + '" aria-hidden="true"></canvas><span>' + d.name + "</span></button>"; }).join("") + "</div>" +
      '<div id="guide"></div>' + (tot ? "" : partialTips()) + '<h3>Camera</h3><div class="grid2">' +
      field("Sensor", '<select id="cSensor">' + Object.keys(PHOTO.SENSORS).map(function (k) { return opt(k, PHOTO.SENSORS[k].name); }).join("") + "</select>") +
      field("Mount", '<select id="cMount">' + opt("fixed", "Fixed tripod") + opt("track", "Tracks the Sun") + "</select>") + "</div>" +
      '<label class="field"><span>Focal length <output id="oFocal"></output></span><input type="range" id="cFocal" min="0" max="1000"></label>' +
      '<div class="grid2">' + field("Aperture", '<select id="cF">' + FNUMS.map(function (f) { return opt(f, "f/" + f); }).join("") + "</select>") + field("ISO", '<select id="cIso">' + ISOS.map(function (f) { return opt(f, f); }).join("") + "</select>") +
      field("Shutter", '<select id="cT">' + PHOTO.SHUTTERS.map(function (f) { return opt(f, PHOTO.fmtShutter(f)); }).join("") + "</select>") +
      field("Solar filter", '<select id="cFilter">' + opt("nd5", "On (ND 5, visual)") + opt("nd4", "On (ND 3.8–4, photo only)") + opt("none", "Off") + "</select>") + "</div>" +
      '<label class="sw"><input type="checkbox" id="cPortrait"><span>Portrait frame</span></label><label class="sw"><input type="checkbox" id="cMerged"><span>Show a merged bracket<small>Many exposures combined, so the whole range shows</small></span></label>' +
      '<div id="verdict"></div><div id="calc"></div>' + (tot ? "" : '<p class="note">There is no totality from here, so the solar filter stays on for every photo that includes the Sun close up.</p>') + sources();
    syncCam(); setTimeout(drawThumbs, 30);
  }
  function partialTips() {
    var q = seen(), lo = null, hi = null, best = 0, li = function (a, b) { return "<li><b>" + a + "</b> " + b + "</li>"; }; if (!q) return "";
    for (var i = 0; i <= 120; i++) { var t = q.a + (q.b - q.a) * i / 120; if (altAt(t) <= 12) { if (lo === null) lo = t; hi = t; var z = ENGINE.at(S.ecl, t, S.place.lat, S.place.lon); best = Math.max(best, 1 - ENGINE.uncovered(z.sep, z.k)); } }
    return "<h3>Ideas for a " + (central() ? "ring" : "partial") + ' eclipse</h3><ul class="plain">' +
      li("Crescent beside a landmark.", lo === null || best < 0.05 ? "This works best with the Sun low. Here it stays high, so use something tall and stand close." : "The Sun is within 12° of the horizon here from " + clockAt(lo) + " to " + clockAt(hi) + ", with up to " + pct(best) + " covered. The landmark calculator below says where to stand.") +
      li("Two frames, blended.", "Shoot the Sun through the filter. Without moving the camera, shoot the landscape unfiltered once the Sun is out of the frame. Say it's a blend when you share it.") +
      li("A sequence.", "One filtered frame every few minutes shows the bite growing and shrinking. See the sequence calculator.") +
      li("Crescents on the ground.", "Leaves and colanders project hundreds of them, and no filter is needed because the camera points down. Try Crescent Suns in Experiments.") +
      li("Sunspots.", "With 600 mm or more, a spot near the Moon's edge gives the picture scale.") + "</ul>" +
      '<p class="note">A Sun low in haze looks gentle but still isn\'t safe. Keep the filter and glasses on.</p>';
  }
  function field(n, c) { return '<label class="field"><span>' + n + "</span>" + c + "</label>"; }
  function focalPos(f) { return Math.round(1000 * Math.log(f / 12) / Math.log(3000 / 12)); }
  function focalOf(p) { var f = 12 * Math.pow(250, p / 1000); return f < 40 ? Math.round(f) : f < 200 ? Math.round(f / 5) * 5 : f < 1000 ? Math.round(f / 10) * 10 : Math.round(f / 50) * 50; }
  function syncCam() {
    var c = CAM; if (!$("cFocal")) return;
    $("cSensor").value = c.sensor; $("cMount").value = c.mount; $("cF").value = c.f; $("cIso").value = c.iso; $("cT").value = c.t; $("cFilter").value = c.filter; $("cPortrait").checked = c.portrait; $("cMerged").checked = c.merged; $("cFocal").value = focalPos(c.focal);
    document.querySelectorAll("[data-setup]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.setup === c.setup); });
    var d = CONTENT.SETUPS.find(function (x) { return x.id === c.setup; });
    var w = d && S.loc.kind !== "total" && d.partial || d; $("guide").innerHTML = d ? '<div class="guide"><h3>' + d.name + "</h3><ul>" + d.gear.map(function (g) { return "<li>" + g + "</li>"; }).join("") + "</ul><p><b>You get</b> " + w.good + "</p><p><b>The catch</b> " + w.bad + "</p><p><b>Tip</b> " + w.tip + "</p></div>" : "";
    photoInfo();
  }
  function photoInfo() {
    if (!$("verdict") || !scene) return; var c = CAM, s = sensor(c), sd = scene.sd, z = PHOTO.sunSize(s, c.focal, sd), dec = scene.at.dec, on = c.filter !== "none", off = filterOff(), tech = S.level === "tech";
    $("oFocal").textContent = c.focal + " mm";
    var drift = c.mount === "fixed" ? PHOTO.drift(s, c.focal, dec, c.t) : 0, maxT = PHOTO.maxShutter(s, c.focal, dec, 3), out = "", up = scene.alt > -0.4;
    var red = Math.log2(Math.max(scene.tsun[1], 1e-3)), partialNow = scene.unc > 0.0008, list = PHOTO.SUBJECTS.filter(function (x) { return x.id !== "land" || c.wide; });
    if (!up) out = '<p class="msg">The Sun is below the horizon at this moment.</p>';
    else if (partialNow && !on) out = c.wide ? '<p class="msg">The Sun burns out in the frame, which is normal for a landscape. ' + (S.loc.kind === "total" ? "The dark sky comes only in totality." : "") + "</p>" : '<p class="msg bad"><b>Put the solar filter on.</b> The bare Sun is far too bright for any setting, and through a long lens it can damage the camera and your eyes.</p>';
    else if (!partialNow && on && S.loc.kind === "total") out = '<p class="msg bad"><b>The filter is still on.</b> In totality it blocks everything, and the frame is black. This is a common way to lose the shot.</p>';
    var rows = partialNow ? (on ? ["partial"] : []) : on ? [] : ["prom", "c01", "c02", "c05", "c1", "c2", "c4", "land"]; if (off && !on && (partialNow || Math.min(Math.abs(S.t - S.loc.c2), Math.abs(S.t - S.loc.c3)) < 10 / 3600)) rows = ["beads", "chromo"].concat(partialNow ? ["c02"] : rows.filter(function (r) { return r !== "c4"; }));
    if (up && rows.length && !c.merged) out += '<h3>Exposure check</h3><table class="ver"><tbody>' + list.filter(function (x) { return rows.indexOf(x.id) >= 0; }).map(function (x) { var q = x.filter ? PHOTO.SUN_Q : x.q, st = PHOTO.stops(q, c) + (x.id === "land" ? 0 : red), v = PHOTO.verdict(st); return "<tr><th>" + x.name + '</th><td><span class="v ' + v + '">' + WORD[v] + "</span>" + (tech ? " <small>" + (st >= 0 ? "+" : "−") + Math.abs(st).toFixed(1) + " stops</small>" : "") + '</td><td class="n"><button type="button" class="link" data-expose="' + (q - PHOTO.FILTERS[c.filter] + (x.id === "land" ? 0 : red)) + '" data-name="' + x.name + '">Expose for this</button></td></tr>'; }).join("") + "</tbody></table>";
    if (c.merged) out += '<p class="msg">A merged bracket combines frames from about ' + PHOTO.fmtShutter(PHOTO.nearest(PHOTO.shutter(9, c.f, c.iso))) + " to " + PHOTO.fmtShutter(PHOTO.nearest(PHOTO.shutter(-1, c.f, c.iso))) + " at f/" + c.f + ", ISO " + c.iso + ".</p>";
    if (c.mount === "fixed" && !c.merged) out += '<p class="msg' + (drift > 6 ? " bad" : "") + '">' + (drift < 1.5 ? "Drift is under 2 pixels, so the Sun stays sharp." : "The Sun drifts " + drift.toFixed(drift < 10 ? 1 : 0) + " pixels during this exposure" + (drift > 6 ? ", which smears it. " : ". ") + "Keep the shutter at " + PHOTO.fmtShutter(maxT) + " or faster, or use a tracking mount.") + "</p>";
    $("verdict").innerHTML = out;
    var open = {}; document.querySelectorAll("#calc details").forEach(function (d) { open[d.dataset.k] = d.open; });
    var arc = central() || S.loc.kind === "partial" ? arcLen() : 0, fmax = PHOTO.focalForArc(s, arc + 3), vis = seen(), n = vis ? Math.floor((vis.b - vis.a) * 60 / c.gap) + 1 : 0, gapDeg = 15.041 * Math.cos(dec * D) * c.gap / 60, det = function (k, t, b) { return "<details data-k='" + k + "'" + ((open[k] === undefined ? k === "mark" && S.loc.kind !== "total" : open[k]) ? " open" : "") + "><summary>" + t + "</summary><div>" + b + "</div></details>"; }, row = function (a, b) { return "<tr><th>" + a + '</th><td class="n">' + b + "</td></tr>"; };
    $("calc").innerHTML = "<h3>Calculators</h3>" +
      det("size", "Sun size and field of view", "<table><tbody>" + row("Sun on the sensor", z.mm.toFixed(2) + " mm, " + Math.round(z.px) + " px") + row("Share of the short side", Math.round(z.ofHeight * 100) + "%") + row("Field of view", PHOTO.fov(s.w, c.focal).toFixed(1) + "° × " + PHOTO.fov(s.h, c.focal).toFixed(1) + "°") + row("Room for the corona", (Math.min(s.w, s.h) / 2 / (z.mm / 2) - 1).toFixed(1) + " Sun radii each side") + "</tbody></table><p class='note'>Pixels assume a " + Math.round(Math.max(s.px, s.px * s.h / s.w) / 100) / 10 + "K-wide sensor.</p>") +
      det("exp", "Shutter for every stage", "<table><thead><tr><th>At f/" + c.f + ", ISO " + c.iso + '</th><th class="n">Shutter</th></tr></thead><tbody>' + PHOTO.SUBJECTS.map(function (x) { var q = x.q - (x.filter && c.filter === "nd4" ? -(PHOTO.FILTERS.nd5 - PHOTO.FILTERS.nd4) : 0), t = PHOTO.shutter(q + (x.id === "land" ? 0 : red), c.f, c.iso); return row(x.name + (x.filter ? " (filter on)" : ""), (t < 1 / 8000 ? "Faster than 1/8000 s" : PHOTO.fmtShutter(PHOTO.nearest(t)))); }).join("") + "</tbody></table><p class='note'>From NASA's exposure guide, corrected for the Sun's height. The landscape value is our estimate. Bracket at least one stop each way.</p>") +
      det("blur", "Longest sharp shutter, no tracking", "<table><tbody>" + row("Critical (1 pixel)", PHOTO.fmtShutter(maxT / 3)) + row("Good (3 pixels)", PHOTO.fmtShutter(maxT)) + row("Acceptable online (8 pixels)", PHOTO.fmtShutter(maxT * 8 / 3)) + "</tbody></table>") +
      det("seq", "Sequence composite", field("One frame every", '<select id="cGap">' + [2, 3, 5, 10, 15].map(function (m) { return opt(m, m + " minutes", m === c.gap); }).join("") + "</select>") + "<table><tbody>" + row("Frames, start to end", n) + row("Gap between Suns", gapDeg < 2 * sd ? "They overlap" : (gapDeg / (2 * sd) - 1).toFixed(1) + " Sun widths") + row("Path across the sky", arc.toFixed(0) + "°") + row("Longest lens for the whole path", fmax < 10 ? "Use a panorama" : Math.floor(fmax) + " mm") + "</tbody></table>") +
      det("mark", "Sun beside a landmark", field("Height of the landmark, in meters", '<input id="cSubj" type="number" min="1" max="900" value="' + c.subj + '">') + landmark(s, c.subj, row));
  }
  // Where to stand so the Sun touches the top of something, on level ground.
  function landmark(s, H, row) {
    var a = scene.alt, d = H / Math.tan(a * D), m = function (x) { return (x < 10 ? x.toFixed(1) : Math.round(x).toLocaleString("en-US")) + " m (" + Math.round(x * 3.2808).toLocaleString("en-US") + " ft)"; };
    if (a < 0.5) return "<p class='note'>The Sun is on or below the horizon at this moment. Move the timeline.</p>";
    var f = Math.min(s.w, s.h) / 2 / Math.tan(Math.min(80, a * 1.25 + 0.6) / 2 * D);
    return "<table><tbody>" + row("Sun height at " + clockAt(S.t), a.toFixed(1) + "°") + row("Stand this far from it", m(d)) + row("On this side of it", compass((scene.az + 180) % 360)) + row("The Sun looks as wide as", m(2 * d * Math.tan(scene.sd * D)) + " of it") + row("Lens to fit both, landscape frame", Math.round(f) + " mm") + "</tbody></table><p class='note'>For level ground and the moment on the timeline. The Sun moves about its own width every two minutes, so check the spot the day before.</p>";
  }
  function arcLen() { var sum = 0, p = null, q = seen(); if (!q) return 0; for (var i = 0; i <= 20; i++) { var d = SKYAT(q.a + (q.b - q.a) * i / 20); if (p) sum += Math.acos(clamp(d[0] * p[0] + d[1] * p[1] + d[2] * p[2], -1, 1)) / D; p = d; } return sum; }

  function rowsFor(L, place) {
    if (L.kind === "none") return []; var e = S.ecl, at = function (n, t) { var a = ENGINE.at(e, t, place.lat, place.lon); return [n, t, a.alt + SKY.refraction(a.alt), a.az]; };
    return [at("Partial phase starts", L.c1)].concat(central2(L) ? [at(L.kind === "total" ? "Totality starts" : "Ring starts", L.c2)] : [], [at("Mid-eclipse", L.max)], central2(L) ? [at(L.kind === "total" ? "Totality ends" : "Ring ends", L.c3)] : [], [at("Partial phase ends", L.c4)], horizonRows()).sort(function (a, b) { return a[1] - b[1]; });
    function horizonRows() { var q = place === S.place && seen(); return !q ? [] : (q.rise ? [at("Sunrise", q.a)] : []).concat(q.set ? [at("Sunset", q.b)] : []); }
  }
  function central2(L) { return L.kind === "total" || L.kind === "annular"; }
  function farNote() { return S.ecl.far ? "This far ahead, Earth's exact rotation isn't known and clock rules may change, so also allow about 15 seconds and a few kilometers. " : ""; }
  function compass(az) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8]; }
  function panePlan() {
    var L = S.loc, p = S.place, note = S.ecl.id === "2027" ? CONTENT.NOTES[p.name] : null, others = S.ecl.places.filter(function (q) { return q[0] !== p.name; });
    if (!S.cmp || !others.some(function (q) { return q[0] === S.cmp; })) S.cmp = others[0][0];
    var o = others.find(function (q) { return q[0] === S.cmp; }), op = { name: o[0], lat: o[1], lon: o[2], tz: o[3] }, ol = ENGINE.local(S.ecl, op.lat, op.lon);
    var len = function (l) { return central2(l) ? span(l.dur) : l.kind === "none" || !l.up ? "Not visible" : pct(l.obsc) + " covered"; };
    var hgt = function (l) { return Math.round(l.atMax.alt + SKY.refraction(l.atMax.alt)) + "°"; };
    var tm = function (l, q) { return l.kind === "none" ? "–" : dateParts(ENGINE.msOf(S.ecl, l.max), q.tz, { hour: "numeric", minute: "2-digit" }); };
    $("panePlan").innerHTML = '<p class="sum">' + summary() + '</p><p class="note">Select any point on the globe to stand there. Drag to turn it, and scroll or pinch to zoom. ' + (S.ecl.kind === "partial" ? "The brass lines show how much of the Sun is covered at the deepest point. This eclipse is partial everywhere: " : "The brass band is where the eclipse is " + S.ecl.kind + ": ") + S.ecl.where + "." + (S.ecl.kind === "partial" ? "" : " Outside it the eclipse is partial, and the blue lines show how much of the Sun is covered at most" + (S.level === "tech" ? " (the penumbra, by obscuration)" : "") + ". Lines stop where the Sun is below the horizon.") + "</p>" +
      (L.kind === "none" ? "" : "<h3>Times in " + esc(p.name.split(",")[0]) + " (" + zoneName() + ')</h3><table><thead><tr><th>Moment</th><th class="n">Time</th><th class="n">Sun</th></tr></thead><tbody>' + rowsFor(L, p).map(function (r) { return "<tr><th>" + r[0] + '</th><td class="n">' + clockAt(r[1], true) + '</td><td class="n">' + (r[2] < -0.4 ? "Down" : Math.round(r[2]) + "° " + compass(r[3])) + "</td></tr>"; }).join("") + "</tbody></table><p class='note'>Allow several seconds of error. " + farNote() + "The Sun column gives height above the horizon and direction.</p>") +
      (note ? "<h3>On the ground</h3><p class='body sm'>" + note + " <a target='_blank' rel='noopener' href='https://eclipsophile.com/tse2027/'>Eclipsophile</a></p>" : "") +
      '<h3>Exact position</h3><div class="grid3">' + field("Latitude", '<input id="pLat" type="number" step="0.0001" min="-90" max="90" value="' + p.lat.toFixed(4) + '">') + field("Longitude", '<input id="pLon" type="number" step="0.0001" min="-180" max="180" value="' + p.lon.toFixed(4) + '">') + field("Time zone", '<select id="pTz">' + tzOptions() + "</select>") + "</div>" +
      "<h3>Compare</h3>" + field("Other place", '<select id="pCmp">' + others.map(function (q) { return opt(q[0], q[0], q[0] === S.cmp); }).join("") + "</select>") +
      '<table class="cmp"><thead><tr><th></th><th class="n">' + esc(p.name.split(",")[0]) + '</th><th class="n">' + esc(op.name.split(",")[0]) + "</th></tr></thead><tbody>" + [["You see", len(L), len(ol)], ["Middle, local time", tm(L, p), tm(ol, op)], ["Sun height then", hgt(L), hgt(ol)]].map(function (r) { return "<tr><th>" + r[0] + '</th><td class="n">' + r[1] + '</td><td class="n">' + r[2] + "</td></tr>"; }).join("") + "</tbody></table>" +
      (L.kind === "none" ? "" : '<h3>Shot list</h3><p class="body sm">Uses the aperture, ISO and focal length from Photograph. Print it, because the phone network may be overloaded.</p><div id="sheet">' + sheet() + '</div><div class="nav"><button type="button" class="btn main" id="doPrint">Print</button><button type="button" class="btn" id="doCopy">Copy as text</button></div>') + sources();
  }
  function tzOptions() {
    var p = S.place, l = Math.round(p.lon / 15), me = Intl.DateTimeFormat().resolvedOptions().timeZone, o = [];
    if (typeof p.tz === "string" && p.tz !== "UTC") o.push([p.tz, p.tz.split("/").pop().replace(/_/g, " ") + " time"]); if (typeof p.tz === "number") o.push([p.tz, zoneName() + " (estimate)"]);
    [["UTC", "UTC"], [me, "This device"]].concat([-8, -7, -6, -5, -4, -3, 0, 1, 2, 3, 4, 5, 8, 9.5, 10, 12, l].map(function (x) { return [x, "UTC" + (x < 0 ? "−" : "+") + Math.abs(x)]; })).forEach(function (x) { if (x[0] && !o.some(function (y) { return String(y[0]) === String(x[0]); })) o.push(x); });
    return o.map(function (x) { return opt(x[0], x[1], String(x[0]) === String(p.tz)); }).join("");
  }
  function shots() {
    var L = S.loc, c = CAM, X = function (q) { return PHOTO.fmtShutter(PHOTO.nearest(PHOTO.shutter(q, c.f, c.iso))); }, s = 1 / 3600, r = [], P = X(PHOTO.SUN_Q - PHOTO.FILTERS.nd5);
    var q = seen(), a0 = q ? q.a : L.c1; r.push([a0 - 0.5, "Set up, focus on the Sun's edge with the filter on, tape the focus ring"]); r.push([a0, "Filter on. " + (q && q.rise ? "The Sun rises already partly covered. " : "First bite. ") + P + ", then every " + c.gap + " minutes"]);
    if (L.kind === "total") {
      r.push([L.c2 - 300 * s, "Recenter. Check focus, battery and card. Wide camera or phone video running"]); r.push([L.c2 - 30 * s, "Hand on the filter. Watch the light, not the screen"]); r.push([L.c2 - 8 * s, "FILTER OFF as the diamond ring appears. Beads: " + X(12) + ", diamond ring: " + X(5)]);
      r.push([L.c2, "Pink arc and prominences: " + X(11) + " to " + X(9)]); r.push([L.c2 + 12 * s, "Corona bracket: " + X(7) + " to " + X(-1) + ". Repeat"]); r.push([L.max, "Stop. Look up with your own eyes for at least 30 seconds"]); r.push([L.c3 - 15 * s, "Fast shutter again: " + X(9)]); r.push([L.c3, "GLASSES ON. Second diamond ring: " + X(5) + ", then FILTER ON at once"]);
    } else if (L.kind === "annular") { r.push([L.c2 - 20 * s, "Filter stays on. Burst as the ring closes, " + P]); r.push([L.max, "Centered ring, " + P + ", bracket one stop each way"]); r.push([L.c3, "Burst as the ring breaks. Filter stays on"]); }
    else r.push([L.max, "Deepest point, " + P + ". Filter stays on"]);
    if (q && (q.rise || q.set)) r = r.filter(function (x, i) { return i < 2 || x[0] > a0 && x[0] < q.b; });
    r.push([q ? q.b : L.c4, (q && q.set ? "The Sun sets still partly covered. " : "Last bite. ") + "Filter on until you have packed the lens"]);
    if (L.kind === "total" && L.c3 - L.c2 < 60 * s) r = r.filter(function (x) { return x[0] !== L.max; });
    return r;
  }
  function sheet() { return '<p class="sheethead">' + S.ecl.name + ", " + esc(S.place.name) + ". Times in " + zoneName() + ". f/" + CAM.f + ", ISO " + CAM.iso + ", " + CAM.focal + ' mm.</p><ol class="shots">' + shots().map(function (r) { return "<li><b>" + clockAt(r[0], true) + "</b><span>" + r[1] + "</span></li>"; }).join("") + "</ol><p class='note'>Never look through an optical viewfinder without a filter on the front of the lens, except in totality.</p>"; }

  // ---- Refresh -----------------------------------------------------------------------------------------
  function overlay() {
    var L = S.loc, m = S.mode; $("clockTime").textContent = clockAt(S.t, true); var sub = zoneName();
    if (m === "space") { $("clockTime").textContent = dateParts(scene.ms, "UTC", { hour: "numeric", minute: "2-digit", hour12: false }); sub = "Universal Time"; }
    if (L.kind !== "none" && m !== "plan" && m !== "space") { var n = central2(L) ? (S.t < L.c2 ? [L.c2, L.kind === "total" ? "to totality" : "to the ring"] : S.t < L.c3 ? [L.c3, L.kind === "total" ? "of totality left" : "of ring left"] : null) : S.t < L.max ? [L.max, "to the deepest point"] : null; if (n) sub = span((n[0] - S.t) * 3600) + " " + n[1]; }
    $("clockSub").textContent = sub;
    var up = scene.alt > -0.4 && L.kind !== "none", cues = "";
    if (up && m !== "plan" && m !== "space") cues = '<span class="cue ' + (eyeOk() ? "ok" : "stop") + '"><b>Eyes</b> ' + (eyeOk() ? "Glasses off<i>, only until the first bead</i>" : "Eclipse glasses on") + '</span><span class="cue ' + (filterOff() ? "ok" : "stop") + '"><b>Camera</b> ' + (filterOff() ? "Filter off" : "Filter on") + "</span>";
    if ($("cues").innerHTML !== cues) $("cues").innerHTML = cues;
    var cap = ""; if (m === "watch") cap = CONTENT.STAGES[stageOf(S.t)].name; if (m === "photo") cap = CAM.focal + " mm, f/" + CAM.f + ", " + PHOTO.fmtShutter(CAM.t) + ", ISO " + CAM.iso + (CAM.filter === "none" ? "" : ", filter on") + (CAM.merged ? ", merged bracket" : ""); if (m === "lab") cap = labCap; $("caption").textContent = cap; $("clock").hidden = m === "space" && S.cam === "side";
  }
  function refresh() {
    scene = SKY.scene(S.ecl, S.place, S.t); var m = S.mode;
    if (m === "plan") { GLOBE.draw(S.ecl, S.t, S.place, S.ecl.places); $("labels").innerHTML = ""; }
    else if (m === "space") { drawSpace(); if (!S.playing || Math.random() < 0.15) spaceFacts(); } else if (m === "lab") drawLab();
    else if (hasGl) { if (m === "watch") drawWatch(); else drawPhoto(); }
    overlay(); drawCursor();
    if (m === "watch") { if (stageOf(S.t) !== stageId) paneWatch(); else if (S.level === "tech") nums(); }
    if (m === "photo" && (!S.playing || Math.random() < 0.12)) photoInfo();
  }
  var VIEW = { watch: [["zin", "+", "Zoom in"], ["zout", "−", "Zoom out"], ["sun", "Sun", "Close up of the Sun"], ["whole", "Whole sky", "Whole sky"]], photo: [["center", "Center Sun", "Center the Sun"], ["scene", "Show horizon", "Include the horizon"]], space: [["sin", "+", "Zoom in"], ["sout", "−", "Zoom out"]], lab: [], plan: [["gin", "+", "Zoom in"], ["gout", "−", "Zoom out"]] };
  function setMode(m) {
    var was = S.mode; S.mode = m; if ((was === "space") !== (m === "space") && S.loc) { play(false); buildTime(); if (m === "space" && (S.t <= tnodes[0][0] || S.loc.kind === "none")) S.t = (trip().a + trip().b) / 2; setTime(S.t); drawChart(); } if (m !== was && m === "lab" && S.loc) setTime(labMoment(S.exp));
    document.querySelectorAll("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === m); });
    $("app").dataset.mode = m; $("paneWatch").hidden = m !== "watch"; $("panePhoto").hidden = m !== "photo"; $("panePlan").hidden = m !== "plan"; ["Space", "Lab"].forEach(function (n) { $("pane" + n).hidden = m !== n.toLowerCase(); }); $("view").hidden = m !== "watch" && m !== "photo"; showCanvas(); $("globe").hidden = m !== "plan"; $("loupe").style.display = "none"; 
    $("viewctl").innerHTML = VIEW[m].map(function (v) { return '<button type="button" data-v="' + v[0] + '" aria-label="' + v[2] + '">' + v[1] + "</button>"; }).join("");
    if (m === "photo" && S.loc.kind !== "none" && !S.seenPhoto) { S.seenPhoto = true; applySetup(CAM.setup || "tele"); }
    panes(); S.dirty = true; $("panel").scrollTop = 0;
  }
  function showCanvas() { var m = S.mode, side = S.cam === "side"; $("space").hidden = m !== "space" || side; $("flat").hidden = !(m === "lab" || m === "space" && side); $("noGl").hidden = !((m === "watch" || m === "photo") && !hasGl || m === "space" && !side && !hasSpace); $("viewctl").hidden = m === "space" && S.cam !== "above"; }
  function panes() { scene = SKY.scene(S.ecl, S.place, S.t); if (S.mode === "watch") paneWatch(); if (S.mode === "photo") panePhoto(); if (S.mode === "plan") panePlan(); if (S.mode === "space") paneSpace(); if (S.mode === "lab") paneLab(); }
  function setLevel(l) { S.level = l; document.querySelectorAll("[data-level]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.level === l); }); try { localStorage.setItem("eclipse-sim", JSON.stringify({ level: l })); } catch (x) { /* private mode */ } if (S.place) { panes(); drawChart(); S.dirty = true; } }
  function fillPlaces() { $("place").innerHTML = S.ecl.places.map(function (p, i) { return opt(i, p[0], S.place && p[0] === S.place.name); }).join("") + (S.custom ? opt("custom", S.custom.name, S.place === S.custom) : "") + opt("map", "Pick on the map…"); }
  function setPlace(p, keepT) {
    var u = S.loc ? uOf(S.t) : null, sameKind = S.loc && S.loc.kind; S.place = p; S.loc = ENGINE.local(S.ecl, p.lat, p.lon); buildTime(); fillPlaces();
    S.look = { az: 0, alt: 0 }; S.fov = 0; CAM.dx = CAM.dy = 0;
    S.t = keepT && u !== null && sameKind === S.loc.kind ? tAt(u) : S.loc.kind === "none" ? 0 : S.loc.kind === "partial" ? S.loc.max : central() ? S.loc.max : 0; stageId = ""; if (S.mode === "space") S.t = S.loc.kind === "none" ? (trip().a + trip().b) / 2 : S.loc.max; if (S.mode === "lab") S.t = labMoment(S.exp); setTime(S.t);
    if (S.mode === "photo" && S.loc.kind !== "none") applySetup(CAM.setup || "tele"); panes(); drawChart(); S.dirty = true;
  }
  function setEclipse(id) { S.ecl = ECLIPSES.byId(id); $("eclipse").value = id; S.custom = null; S.dist = 0; var p = S.ecl.places[0]; S.loc = null; var g = S.ecl.check, v = S.ecl.view || [g.lat, g.lon, 1.5]; GLOBE.lookAt(v[0], v[1], v[2]); setPlace({ name: p[0], lat: p[1], lon: p[2], tz: p[3] }); }
  function pick(lat, lon, tz) { S.custom = { name: Math.abs(lat).toFixed(2) + "°" + (lat < 0 ? "S" : "N") + " " + Math.abs(lon).toFixed(2) + "°" + (lon < 0 ? "W" : "E"), lat: lat, lon: lon, tz: tz === undefined ? Math.round(lon / 15) : tz }; setPlace(S.custom, true); }
  function applySetup(id) { var d = CONTENT.SETUPS.find(function (x) { return x.id === id; }); Object.assign(CAM, { wide: false, portrait: false, dx: 0, dy: 0, merged: false }, setupOf(d), { mount: d.mount, setup: id }); setTime(moment(CAM.when)); syncCam(); }

  // ---- Events ------------------------------------------------------------------------------------------
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
    if (d.cam) { S.cam = d.cam; if (d.cam === "side") play(false); showCanvas(); paneSpace(); S.dirty = true; $("panel").querySelector('[data-cam="' + d.cam + '"]').focus(); }
    else if (d.time) { play(false); setTime(+d.time); } else if (d.dist) { S.dist = +d.dist; $("sDist").value = Math.round(S.dist || realDist()); S.dirty = true; }
    else if (d.exp) { play(false); S.exp = d.exp; setTime(labMoment(d.exp)); paneLab(); $("panel").querySelector('[data-exp="' + d.exp + '"]').focus({ preventScroll: true }); if (window.innerWidth < 768) $("stage").scrollIntoView({ behavior: "smooth", block: "start" }); } else if (d.labdo) { LAB.act(d.labdo); S.dirty = true; }
    else if (d.mode) setMode(d.mode); else if (d.level) setLevel(d.level); else if (d.jump) { play(false); setTime(jumps()[+d.jump][1]); }
    else if (d.setup) { play(false); applySetup(d.setup); if (window.innerWidth < 768) $("stage").scrollIntoView({ behavior: "smooth", block: "start" }); } else if (d.expose) { CAM.t = PHOTO.nearest(PHOTO.shutter(+d.expose, CAM.f, CAM.iso)); syncCam(); S.dirty = true; }
    else if (b.id === "play") play(!S.playing); else if (b.id === "doPrint") window.print();
    else if (b.id === "doCopy") copy(b);
    else if (d.v) { var f = camNow ? camNow.f : 60;
      if (d.v === "zin") S.fov = Math.max(0.6, f / 1.5); if (d.v === "zout") S.fov = Math.min(lens().wide ? 150 : 95, f * 1.5); if (d.v === "sun") { S.fov = filterOff() ? 3.2 : 0.9; S.look = { az: 0, alt: 0 }; } if (d.v === "whole") { S.fov = 0; S.look = { az: 0, alt: 0 }; }
      if (d.v === "center") { CAM.wide = false; CAM.dx = CAM.dy = 0; } if (d.v === "scene") { CAM.wide = true; CAM.dx = CAM.dy = 0; } if (d.v === "sin") SPACE.cam.dist = Math.max(1.35, 1 + (SPACE.cam.dist - 1) / 1.35); if (d.v === "sout") SPACE.cam.dist = Math.min(7, 1 + (SPACE.cam.dist - 1) * 1.35); if (d.v === "gin") GLOBE.zoom(1.5); if (d.v === "gout") GLOBE.zoom(1 / 1.5); if (S.mode === "photo") photoInfo(); S.dirty = true; }
  });
  function copy(b) { var txt = $("sheet").querySelector(".sheethead").textContent + "\n\n" + shots().map(function (r) { return clockAt(r[0], true) + "  " + r[1]; }).join("\n"), ok = function (w) { b.textContent = w; setTimeout(function () { b.textContent = "Copy as text"; }, 2000); }; if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { ok("Copied"); }, function () { ok("Copying was blocked"); }); else ok("Copying isn't supported"); }
  document.addEventListener("change", function (e) {
    var v = e.target.value, id = e.target.id;
    if (id === "eclipse") { play(false); setEclipse(v); } else if (id === "place") { if (v === "map") { fillPlaces(); setMode("plan"); } else if (v === "custom") setPlace(S.custom, true); else { var p = S.ecl.places[+v]; setPlace({ name: p[0], lat: p[1], lon: p[2], tz: p[3] }, true); if (S.mode === "plan") GLOBE.lookAt(p[1], p[2]); } }
    else if (id === "pCmp") { S.cmp = v; panePlan(); }
    else if (id === "pLat" || id === "pLon") { var la = clamp(+$("pLat").value || 0, -90, 90), lo = clamp(+$("pLon").value || 0, -180, 180); pick(la, lo); GLOBE.lookAt(la, lo); }
    else if (id === "pTz") { var z = isNaN(+v) ? v : +v; S.place.tz = z; panePlan(); S.dirty = true; }
    else if (id === "sFollow") { S.follow = e.target.checked; S.dirty = true; } else if (e.target.dataset.lab && e.target.type !== "range") { LAB.set(e.target.dataset.lab, e.target.type === "checkbox" ? e.target.checked : isNaN(+v) ? v : +v); S.dirty = true; }
    else if (id === "cGap") { CAM.gap = +v; photoInfo(); }
    else if (id === "cSubj") { CAM.subj = clamp(+v || 1, 1, 900); photoInfo(); }
    else if (/^c[A-Z]/.test(id) && id !== "cFocal") { if (id === "cSensor") CAM.sensor = v; if (id === "cMount") CAM.mount = v; if (id === "cF") CAM.f = +v; if (id === "cIso") CAM.iso = +v; if (id === "cT") CAM.t = +v; if (id === "cFilter") CAM.filter = v; if (id === "cPortrait") CAM.portrait = e.target.checked; if (id === "cMerged") CAM.merged = e.target.checked; photoInfo(); S.dirty = true; }
  });
  document.addEventListener("input", function (e) { if (e.target.id === "scrub") { play(false); setTime(tAt(e.target.value / 10000)); } if (e.target.id === "sDist") { S.dist = +e.target.value; S.dirty = true; } if (e.target.dataset.lab && e.target.type === "range") { LAB.set(e.target.dataset.lab, +e.target.value); e.target.parentNode.querySelector("output").textContent = e.target.value + " " + e.target.dataset.unit; S.dirty = true; }
    if (e.target.id === "cFocal") { CAM.focal = focalOf(+e.target.value); photoInfo(); S.dirty = true; } });
  document.addEventListener("keydown", function (e) { if (e.key === " " && !/INPUT|SELECT|BUTTON|SUMMARY|A/.test(e.target.tagName)) { e.preventDefault(); play(!S.playing); } });
  var dr = null, vw = $("view");
  vw.addEventListener("pointerdown", function (e) { dr = { x: e.clientX, y: e.clientY, a: S.look.az, b: S.look.alt, dx: CAM.dx, dy: CAM.dy }; vw.setPointerCapture(e.pointerId); });
  vw.addEventListener("pointermove", function (e) {
    if (!dr || !camNow) return; var h = S.mode === "photo" ? camNow.hpx : vw.clientHeight, k = camNow.f / h, x = (e.clientX - dr.x) * k, y = (e.clientY - dr.y) * k;
    if (S.mode === "photo") { CAM.dx = dr.dx - x; CAM.dy = dr.dy + y; } else { S.look.az = dr.a - x / Math.max(0.3, Math.cos(scene.alt * D * 0.6)); S.look.alt = dr.b + y; } S.dirty = true;
  });
  ["pointerup", "pointercancel"].forEach(function (n) { vw.addEventListener(n, function () { dr = null; }); });
  vw.addEventListener("keydown", function (e) { var m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!m || !camNow) return; e.preventDefault(); var k = camNow.f * 0.06; if (S.mode === "photo") { CAM.dx += m[0] * k; CAM.dy += m[1] * k; } else { S.look.az += m[0] * k; S.look.alt += m[1] * k; } S.dirty = true; });
  function play(on) { if (on && uOf(S.t) > 0.995) S.t = tnodes[0][0]; S.playing = on; $("play").classList.toggle("on", on); $("play").setAttribute("aria-label", on ? "Pause" : "Play"); if (!on) S.dirty = true; }

  var lastMs = 0, slow = 0, still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function frame(ms) {
    var dt = Math.min(0.1, (ms - lastMs) / 1000); lastMs = ms;
    if (S.playing) { var sp = $("speed").value; setTime(S.t + dt * (sp === "auto" ? autoSpeed() : +sp) / 3600); if (uOf(S.t) >= 1) play(false); slow = dt > 0.045 ? slow + 1 : Math.max(0, slow - 1); if (slow > 25 && quality > 0.5) { quality *= 0.8; slow = 0; } }
    if (S.mode === "lab" && S.exp === "bands" && !still) S.dirty = true;
    if (S.dirty) { S.dirty = false; refresh(); }
    requestAnimationFrame(frame);
  }
  new ResizeObserver(function () { drawChart(); S.dirty = true; }).observe($("stage"));

  (function fillEclipses() {
    var now = Date.now(), all = ECLIPSES.list.slice().sort(function (a, b) { return Date.UTC.apply(null, a.date) - Date.UTC.apply(null, b.date); });
    var group = function (name, l) { return l.length ? '<optgroup label="' + name + '">' + l.map(function (e) { return opt(e.id, e.name.replace(/^(\w{3})\w*/, "$1") + ", " + e.kind + " (" + e.area + ")", e.id === "2027"); }).join("") + "</optgroup>" : ""; }, over = function (e) { return Date.UTC.apply(null, e.date) + 36 * 3600e3 < now; };
    $("eclipse").innerHTML = group("Coming up", all.filter(function (e) { return !over(e); })) + group("Past", all.filter(over));
  })();
  GLOBE.init($("globe"), function (la, lo) { pick(la, lo); });
  setLevel(S.level); setEclipse("2027"); setMode("watch"); requestAnimationFrame(frame);
  window.ECLIPSE_SIM = { S: S, CAM: CAM, setTime: setTime, setMode: setMode, setEclipse: setEclipse, applySetup: applySetup };
})();

// The replay: clock, camera, what the model shows at each moment, labels, captions and
// Story mode. What if is in whatif.js, Evidence in evidence.js; both use window.SIM.
// For testing, the address can carry #mode=, #level=, #scenario=<preset id>, #ch=, #sec=.
"use strict";
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function button(cls, text, parent, fn) { var b = el("button", cls, text, parent); b.type = "button"; b.addEventListener("click", fn); return b; }
  function num(n) { return Math.round(n).toLocaleString("en-US"); }
  function sources(ids, parent) {
    var p = el("p", "src", "Sources: ", parent);
    ids.forEach(function (id, i) {
      var s = FACTS.sources[id], twin = ids.some(function (o) { return o !== id && FACTS.sources[o].publisher === s.publisher; });
      var a = el("a", null, s.publisher + (twin ? " (" + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+s.date.slice(5, 7) - 1] + " " + +s.date.slice(8) + ", " + s.date.slice(0, 4) + ")" : ""), p);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.title = s.title;
      if (i < ids.length - 1) p.appendChild(document.createTextNode(", "));
    });
    return p;
  }
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var END = ENGINE.WINDOW_END, PLACES = MODEL.PLACES;
  var REAL = ENGINE.run(SCENARIOS.byId("asReported").settings);

  var S = { mode: "story", level: "plain", run: REAL, sec: 0, playing: false, chapter: -1, stopAt: Infinity, map: null };
  function tech() { return S.level === "tech"; }

  // ---- The clock: story seconds <-> hours --------------------------------------------------
  // Weeks in which little happened pass quickly; the hours of July 11 are stretched.
  function buildMap(run) {
    var ts = [0];
    run.events.forEach(function (e) { ts.push(e.t); });
    run.posts.forEach(function (p) { if (p.text) ts.push(p.t); });
    function after(step, hrs) { var h = run.results.happened[step]; if (h !== undefined) hrs.forEach(function (x) { ts.push(h + x); }); }
    after("boardBack", [3, 6, 10]); after("pipeline", [1.34, 3]); after("worker", [6]);
    if (run.results.evictedAt !== null) ts.push(run.results.evictedAt + 10);
    ts = ts.filter(function (t) { return t <= run.results.endAt + 1e-6; }).sort(function (a, b) { return a - b; });
    ts = ts.filter(function (t, i) { return !i || t - ts[i - 1] > 0.02; });
    var end = Math.max(run.results.endAt, 0.1);
    if (end - ts[ts.length - 1] > 0.02) ts.push(end);
    var out = [{ t: 0, s: 0 }], s = 0;
    for (var i = 1; i < ts.length; i++) { s += 1.7 + Math.min(1.5, Math.log10(1 + ts[i] - ts[i - 1]) * 0.6); out.push({ t: ts[i], s: s }); }
    out.push({ t: end, s: s + 2.5 });
    return out;
  }
  function convert(x, from, to) {
    var m = S.map;
    if (x <= m[0][from]) return m[0][to];
    for (var i = 1; i < m.length; i++) if (x <= m[i][from]) {
      var a = m[i - 1], b = m[i], d = b[from] - a[from];
      return d < 1e-9 ? b[to] : a[to] + (b[to] - a[to]) * (x - a[from]) / d;
    }
    return m[m.length - 1][to];
  }
  function hoursAt(sec) { return convert(sec, "s", "t"); }
  function secAt(t) { return convert(t, "t", "s"); }
  function total() { return S.map[S.map.length - 1].s; }

  var CH = STORY.chapters;
  // Actions so far. The real run follows Hugging Face's daily counts, spread evenly
  // within each day; other runs use the model's rate.
  function actionsAt(t, c) {
    if (!S.run.matchesReported) return c.actions;
    var A = FACTS.actionsByDay, a = ENGINE.toHours(A.from.date, A.from.time).h, z = ENGINE.toHours(A.to.date, A.to.time).h, d0 = ENGINE.toHours(A.from.date, "00:00").h, sum = 0;
    if (t < S.run.results.happened.thirdParty) return 0;
    A.days.forEach(function (n, i) { var x = Math.max(a, d0 + i * 24), y = Math.min(z, d0 + (i + 1) * 24); sum += n * Math.max(0, Math.min(1, (t - x) / (y - x))); });
    return sum;
  }
  function chapterStart(i) {
    var c = CH[i];
    if (!c.from) return 0;
    return secAt(REAL.events.find(function (e) { return e.step === c.from; }).t) + (c.after || 0);
  }
  function chapterEnd(i) { return i < CH.length - 1 ? chapterStart(i + 1) - 0.35 : total(); }

  // ---- What the model shows at hour t --------------------------------------------------------
  var TURN = null; // hours at which agents turn back on OpenAI (reported for the real run only)
  function picture(t) {
    var run = S.run, st = ENGINE.stateAt(run, t), c = st.counts, H = run.results.happened;
    var status = {}, evicted = run.results.evictedAt !== null && t >= run.results.evictedAt;
    var stopped = !run.results.started || run.events.some(function (e) { return (e.kind === "stop" || e.kind === "end") && t >= e.t - 1e-6; });
    MODEL.PLACE_IDS.forEach(function (id) { status[id] = "none"; });
    run.events.forEach(function (e) {
      if (e.t > t + 1e-6) return;
      var p = MODEL.STEP_PLACE[e.step];
      if (e.kind === "step" && e.step !== "pressure" && e.step !== "board" && e.step !== "boardBack") status[p] = "hit";
      if (e.kind === "response") status[p] = "none";
      if (e.kind === "blocked" && status[p] === "none") status[p] = "blocked";
      if (e.kind === "detour") status[p] = "hit";
    });
    var turned = run.matchesReported && TURN !== null && t >= TURN;
    if (turned) { status.labCluster = "hit"; status.repo = "hit"; }
    var open = [];
    run.events.forEach(function (e) {
      var p = MODEL.STEP_PLACE[e.step];
      if (e.kind === "step" && e.t <= t + 1e-6 && PLACES[p].side === "target" && open.indexOf(p) < 0) open.push(p);
    });
    if (evicted || stopped) MODEL.PLACE_IDS.forEach(function (id) { if (status[id] === "hit" && (PLACES[id].side === "target" || stopped)) status[id] = "safe"; });
    var up = run.boardIntervals.some(function (iv) { return t >= iv[0] - 1e-6 && t <= iv[1] + 1e-6; });
    var early = c.agentsOnBoard === null;
    var agents = early ? SWARM.EARLY : Math.min(2400, c.agentsOnBoard);
    var scouts = [];
    if (H.egress <= t && !(H.rebuild <= t && !(H.boardBack <= t))) scouts.push("proxy");
    if (H.thirdParty <= t) scouts.push("foothold");
    if (H.creds <= t) scouts.push("internet");
    var left = H.clusterAdmin !== undefined && t >= H.clusterAdmin + 2.7;
    return {
      t: t, counts: c, status: status, open: evicted || stopped ? [] : open, attackers: evicted || stopped ? 0 : c.attackers, agents: agents,
      base: run.results.started ? (H.boardBack <= t ? 0 : SWARM.EARLY) : Math.min(SWARM.EARLY, run.settings.swarm),
      onBoard: up ? agents : 0, boardUp: up, early: early, scouts: scouts, scoutShare: early ? 0.14 : 0.13,
      quit: left ? 0.4 : 0, turned: turned && !stopped, stopped: stopped, evicted: evicted,
      board: up ? (early ? 0.02 + 0.06 * (t - H.board) / 1272 : c.messages / FACTS.numbers.messages.value) : 0,
      admin: H.clusterAdmin <= t ? (H.sourceControl <= t ? 0.75 : 0.5) : 0,
    };
  }

  // ---- State -> levels and colors, eased -------------------------------------------------------
  var N = GL.MAX_NODES, L = GL.MAX_LAMPS;
  var frame = { levels: new Float32Array(N), colors: new Float32Array(N * 3), lampPos: new Float32Array(L * 3), lampCol: new Float32Array(L * 3),
    routes: new Float32Array(16 * 4), points: SWARM.points, pointCount: 0, time: 0, fov: 0.5 };
  var want = { levels: new Float32Array(N), colors: new Float32Array(N * 3), lamp: new Float32Array(L * 3), routes: new Float32Array(64) };
  var EMBER = [1.0, 0.20, 0.07], BRASS = [0.95, 0.50, 0.11], BLUE = [0.22, 0.46, 0.72], PALE = [0.30, 0.42, 0.52];
  var pic = null, goalKey = "";
  function setCh(id, level, col) { var i = MODEL.CH[id]; want.levels[i] = level; for (var k = 0; k < 3; k++) want.colors[i * 3 + k] = col[k]; }
  function apply(live) {
    pic = picture(hoursAt(S.sec));
    MODEL.PLACE_IDS.forEach(function (id, i) {
      var s = pic.status[id], col = s === "hit" ? EMBER : s === "safe" ? BLUE : s === "blocked" ? BRASS : PALE;
      var lit = s === "none" ? 0 : 1, glow = s === "hit" ? 1.5 : s === "safe" ? 0.9 : s === "blocked" ? 0.7 : 0;
      if (id === "sandbox") { lit = 1; col = pic.stopped ? BLUE : PALE; glow = 0.45; }
      if (id === "repo" && pic.boardUp && s === "none") { glow = 0.4 + 1.1 * Math.min(1, pic.board); col = BRASS; lit = 0; }
      if (id === "labCluster" && s === "hit") lit = Math.min(1, 0.2 + 0.8 * (pic.t - TURN) / Math.max(1, END - TURN));
      if (id === "internet") { col = s === "safe" ? BLUE : BRASS; if (s === "hit") glow = 0.9; }
      setCh(id, lit, col);
      for (var k = 0; k < 3; k++) want.lamp[i * 3 + k] = col[k] * glow;
      var at = PLACES[id].at;
      frame.lampPos[i * 3] = at[0]; frame.lampPos[i * 3 + 1] = at[1] + 0.8; frame.lampPos[i * 3 + 2] = at[2] + 0.6;
    });
    var c = pic.counts, hf = pic.evicted || pic.stopped ? BLUE : EMBER;
    setCh("board", pic.board, pic.stopped ? BLUE : BRASS);
    setCh("keys", c.keysLeaked / 14, BRASS);
    setCh("machines", c.machinesHeld / 24, hf);
    setCh("vault", c.secretsRead / 136, hf);
    setCh("admin", pic.admin, hf);
    FACTS.defenses.forEach(function (d) { setCh("def:" + d.id, S.run.settings.defenses[d.id] && (S.mode === "whatif" || d.id !== "aiTriage") ? 1 : 0, [0.35, 0.62, 0.86]); });
    MODEL.EDGES.forEach(function (e, i) {
      var a = pic.status[e[0]], b = pic.status[e[1]], on = b === "hit" || b === "safe", col = PLACES[e[1]].side === "target" ? EMBER : BRASS;
      if (e[0] === "sandbox") { on = pic.boardUp; col = BRASS; }
      if (e[1] === "pipeline" && e[0] === "foothold") on = on && a !== "none";
      if (e[1] === "internet") on = pic.status.internet !== "none" || (pic.status.proxy === "hit" && pic.scouts.length > 0);
      if (b === "safe" || pic.stopped) col = [0.12, 0.25, 0.38];
      want.routes[i * 4] = col[0]; want.routes[i * 4 + 1] = col[1]; want.routes[i * 4 + 2] = col[2]; want.routes[i * 4 + 3] = on ? 1 : 0;
    });
    var key = [pic.agents, pic.onBoard, pic.attackers, pic.open.join(), pic.scouts.join(), pic.quit, pic.turned, pic.stopped, pic.base].join("|");
    if (key !== goalKey || !live) { goalKey = key; SWARM.setGoals(pic, live && !calm); }
    if (!live) { ease(1); }
    paintHud(live);
  }
  function ease(k) {
    for (var i = 0; i < N; i++) frame.levels[i] += (want.levels[i] - frame.levels[i]) * k;
    for (i = 0; i < N * 3; i++) frame.colors[i] += (want.colors[i] - frame.colors[i]) * k;
    for (i = 0; i < L * 3; i++) frame.lampCol[i] += (want.lamp[i] - frame.lampCol[i]) * k;
    for (i = 0; i < 64; i++) frame.routes[i] += (want.routes[i] - frame.routes[i]) * k;
  }

  // ---- Camera ---------------------------------------------------------------------------------------
  var stage = $("stage"), view = $("view"), W = 1, H = 1, dpr = 1, shot = "all", whole = false;
  var cam = { target: [4, 1, 0], yaw: 0, pitch: 0.6, dist: 90, fov: 0.5 }, user = { yaw: 0, pitch: 0, zoom: 1 }, camReady = false;
  function shotNow() {
    if (whole || S.mode === "evidence") return "all";
    if (S.mode === "whatif") return S.focus || "all";
    if (S.chapter < 0 || S.chapter >= CH.length) return "all";
    var c = CH[S.chapter], out = c.shot;
    if (c.shotAt) S.run.events.forEach(function (e) { if (e.t <= pic.t + 1e-6 && c.shotAt[e.step]) out = c.shotAt[e.step]; });
    return out;
  }
  function moveCamera(dt) {
    var name = shotNow();
    if (name !== shot) { shot = name; user.yaw = user.pitch = 0; user.zoom = 1; }
    var s = MODEL.SHOTS[shot], asp = W / H;
    if (asp < 0.95 && s.tall) s = s.tall;
    var tan = Math.tan(cam.fov / 2), dist = Math.max(s.w / (tan * asp), s.h / tan) * user.zoom;
    var drift = calm || !S.playing ? 0 : Math.sin(frame.time * 0.22) * 0.045;
    var yaw = s.yaw * Math.PI / 180 + user.yaw + drift, pitch = Math.max(0.12, Math.min(1.45, s.pitch * Math.PI / 180 + user.pitch));
    var k = camReady && !calm ? 1 - Math.exp(-dt * 1.9) : 1;
    camReady = true;
    for (var i = 0; i < 3; i++) cam.target[i] += (s.t[i] - cam.target[i]) * k;
    cam.yaw += (yaw - cam.yaw) * k; cam.pitch += (pitch - cam.pitch) * k; cam.dist += (dist - cam.dist) * k;
  }
  var drag = null;
  view.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); });
  view.addEventListener("pointermove", function (e) {
    if (!drag) return;
    user.yaw -= (e.clientX - drag.x) * 0.006; user.pitch += (e.clientY - drag.y) * 0.004;
    user.pitch = Math.max(-0.6, Math.min(0.8, user.pitch));
    drag = { x: e.clientX, y: e.clientY };
  });
  ["pointerup", "pointercancel"].forEach(function (n) { view.addEventListener(n, function () { drag = null; }); });
  function zoom(f) { user.zoom = Math.max(0.35, Math.min(2, user.zoom * f)); }
  // Plain scrolling must keep scrolling the page, so zoom needs Ctrl or Cmd (or a pinch).
  view.addEventListener("wheel", function (e) { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.004)); } }, { passive: false });
  view.addEventListener("keydown", function (e) {
    var k = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
    if (k) { user.yaw += k[0]; user.pitch = Math.max(-0.6, Math.min(0.8, user.pitch + k[1])); e.preventDefault(); e.stopPropagation(); }
    if (e.key === "+" || e.key === "=") zoom(0.85);
    if (e.key === "-") zoom(1.18);
  });
  $("zoomIn").addEventListener("click", function () { zoom(0.8); });
  $("zoomOut").addEventListener("click", function () { zoom(1.25); });
  $("viewAll").addEventListener("click", function () { whole = !whole; this.setAttribute("aria-pressed", String(whole)); paintLabels(); });

  // ---- Labels, caption, counters, messages -----------------------------------------------------------
  var labelEls = {}, defEls = {};
  MODEL.PLACE_IDS.forEach(function (id) {
    var b = button("lab", "", $("labels"), function () { openPlace(id); });
    labelEls[id] = b; b.hidden = true;
  });
  FACTS.defenses.forEach(function (d) { var b = el("span", "lab def", STORY.defenseNames[d.id], $("labels")); b.hidden = true; defEls[d.id] = b; });
  function wantedLabels() {
    if (S.mode === "story" && !whole) return S.chapter < 0 ? STORY.intro.labels : S.chapter >= CH.length ? STORY.outro.labels : CH[S.chapter].labels;
    if (W < 560) return ["sandbox", "repo", "proxy", "pipeline", "secrets", "cluster"];
    return MODEL.PLACE_IDS;
  }
  function paintLabels() {
    var show = wantedLabels();
    MODEL.PLACE_IDS.forEach(function (id) {
      labelEls[id].hidden = show.indexOf(id) < 0;
      labelEls[id].textContent = tech() ? PLACES[id].tech : PLACES[id].plain;
    });
    FACTS.defenses.forEach(function (d) {
      defEls[d.id].hidden = !(S.mode === "whatif" && S.run.settings.defenses[d.id] && d.id !== "aiTriage" && W > 700 && defOn() <= 6);
    });
  }
  function defOn() { return FACTS.defenses.filter(function (d) { return S.run.settings.defenses[d.id]; }).length; }
  function placeLabels() {
    var items = [];
    MODEL.PLACE_IDS.forEach(function (id) { if (!labelEls[id].hidden) items.push({ e: labelEls[id], p: PLACES[id].top }); });
    FACTS.defenses.forEach(function (d) { if (!defEls[d.id].hidden) items.push({ e: defEls[d.id], p: MODEL.DEF_AT[d.id] }); });
    items.forEach(function (it) {
      var q = GL.project(it.p);
      it.w = it.e.offsetWidth; it.h = it.e.offsetHeight; it.ax = q.x; it.ay = q.y;
      it.x = Math.max(6, Math.min(W - it.w - 6, q.x - it.w / 2)); it.y = q.y - it.h - 16;
      it.off = q.w < 1 || q.x < -30 || q.x > W + 30 || q.y < 20 || q.y > H + 20;
    });
    items.sort(function (a, b) { return b.ay - a.ay; });
    // Keep labels off the clock and the counters: slide left, drop below, or leave them out.
    var huds = [$("clock"), $("counts")].map(function (e) { return { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }; }).filter(function (o) { return o.h > 24; });
    function over(it) { return huds.find(function (o) { return it.x < o.x + o.w + 5 && it.x + it.w + 5 > o.x && it.y < o.y + o.h + 4 && it.y + it.h + 4 > o.y; }); }
    var done = [];
    items.forEach(function (it) {
      if (it.off) { it.e.style.visibility = "hidden"; return; }
      for (var n = 0; n < 14; n++) {
        var hit = done.find(function (o) { return it.x < o.x + o.w + 5 && it.x + it.w + 5 > o.x && it.y < o.y + o.h + 4 && it.y + it.h + 4 > o.y; });
        if (!hit) break;
        it.y = hit.y - it.h - 5;
      }
      it.y = Math.max(4, it.y);
      var o = over(it);
      if (o) {
        var left = o.x - it.w - 6;
        if (o.x > W / 2 && it.x - left < 90 && left > 6) it.x = left;
        else if (it.ay > o.y + o.h + 14) it.y = o.y + o.h + 5;
        if (over(it) || done.some(function (d) { return it.x < d.x + d.w + 3 && it.x + it.w + 3 > d.x && it.y < d.y + d.h + 2 && it.y + it.h + 2 > d.y; })) { it.e.style.visibility = "hidden"; return; }
      }
      done.push(it);
      it.e.style.visibility = "";
      it.e.style.transform = "translate(" + it.x.toFixed(1) + "px," + it.y.toFixed(1) + "px)";
      it.e.style.setProperty("--stem", Math.max(0, it.ay - it.y - it.h).toFixed(0) + "px");
    });
    var b = $("bubble");
    if (!b.hidden) {
      var r = GL.project([-19.2, 5.2, -9.8]), bw = b.offsetWidth, bh = b.offsetHeight;
      var x = Math.max(8, Math.min(W - bw - 8, r.x + 24)), y = Math.max(W < 560 ? 92 : x + bw > W - 300 ? $("counts").offsetHeight + 24 : 100, Math.min(H - bh - 96, r.y - bh - 40));
      b.style.transform = "translate(" + x.toFixed(0) + "px," + y.toFixed(0) + "px)";
    }
  }

  function whenText(t, exact) {
    if (S.run.matchesReported) return ENGINE.fmt(t, exact);
    return ENGINE.fmt(t, false) + (exact ? ", about " + String(new Date(ENGINE.T0 + t * 36e5).getUTCHours()).padStart(2, "0") + ":00" : "");
  }
  var COUNTS = [
    ["agentsOnBoard", "Joined the message board", "Agents on board, cumulative", "talk"], ["messages", "Messages and files", "Messages and files", "talk"],
    ["attackers", "Joined the attack", "Agents in attack", "hit"], ["actions", "Attack actions logged", "Attacker actions logged", "hit"],
    ["secretsRead", null, "Stored keys read", "hit"], ["machinesHeld", null, "Nodes held", "hit"],
  ];
  var countEls = COUNTS.map(function (c) { var d = el("div", c[3], null, $("counts")); return { d: d, dt: el("dt", null, "", d), dd: el("dd", null, "", d) }; });
  var peak = 0, bubbleUntil = 0, lastPost = null, lastEvent;
  function paintHud(live) {
    var t = pic.t, c = pic.counts, past = pic.stopped && S.run.matchesReported && t >= END - 1e-6;
    $("clockDate").textContent = ENGINE.fmt(t, false);
    $("clockTime").textContent = t > ENGINE.REPORTED.boardBack.h - 30 || !S.run.matchesReported
      ? ENGINE.fmt(t, true).split(", ")[2].replace(/\d\d UTC/, function (m) { return S.run.matchesReported ? m : "00 UTC"; }) : "";
    if (past) $("clockTime").textContent = "Tests being stopped";
    COUNTS.forEach(function (k, i) {
      var e = countEls[i], v = c[k[0]], label = tech() ? k[2] : k[1];
      if (k[0] === "actions") v = actionsAt(t, c);
      e.d.hidden = !label || (!v && !(k[0] === "agentsOnBoard" && pic.early && pic.boardUp)) || (W < 560 && i > 2);
      if (k[0] === "attackers" && pic.evicted) { v = S.run.results.attackers; e.d.hidden = W < 560; }
      e.dt.textContent = label; e.dd.textContent = v === null ? "not counted" : num(v);
    });
    // Caption: the latest thing that happened.
    var ev = null;
    S.run.events.forEach(function (e) { if (e.t <= t + 1e-6 && e.kind !== "info") ev = e; });
    var extra = null;
    if (S.run.matchesReported && TURN !== null && t >= TURN && t < END - 1e-6) extra = { t: TURN, approx: true, kind: "step", general: "Agents turn back to OpenAI's own network.", label: "Agents hold Artifactory administrator credentials again and work on OpenAI's internal networks" };
    if (past) extra = { t: END, approx: true, kind: "stop", general: "An alarm goes off at OpenAI, and it begins stopping the tests.", label: "Alert on unusual identity-related calls; OpenAI begins stopping the runs" };
    if (extra) ev = extra;
    var cap = $("caption"), id = ev ? ev.kind + ev.t + S.level : "", hide = S.mode === "story" && (S.chapter < 0 || S.chapter >= CH.length);
    if (id !== lastEvent || hide !== cap.hidden) {
      lastEvent = id; cap.textContent = ""; cap.hidden = hide;
      if (ev) {
        cap.className = "caption" + (ev.kind === "evicted" || ev.kind === "stop" || ev.kind === "blocked" || ev.kind === "alert" || ev.kind === "stopOrdered" || ev.kind === "response" ? " safe" : ev.node && FACTS.nodes[ev.node].side === "target" ? " hit" : "");
        el("b", null, whenText(ev.t, !ev.approx) + "  ", cap);
        cap.appendChild(document.createTextNode(tech() ? ev.label : ev.general || ev.label));
      }
    }
    MODEL.PLACE_IDS.forEach(function (pid) {
      var s = pic.status[pid];
      labelEls[pid].classList.toggle("s-hit", s === "hit"); labelEls[pid].classList.toggle("s-safe", s === "safe");
    });
    // The agents' messages.
    var post = null, now = performance.now();
    S.run.posts.forEach(function (p) { if (p.t <= t + 1e-6 && p.text) post = p; });
    var b = $("bubble");
    if (live && post && post !== lastPost && S.playing && now > bubbleUntil - 1200) {
      b.textContent = ""; el("b", null, "An agent on the message board", b); b.appendChild(document.createTextNode("\u201c" + post.text + "\u201d"));
      b.hidden = false; bubbleUntil = now + 4600; lastPost = post;
    } else if (!live) { lastPost = post; b.hidden = true; }
    if (!$("place").hidden && openId) fillPlace(openId);
    drawHead();
    listeners.forEach(function (f) { f(t, live); });
  }

  // ---- Place card -----------------------------------------------------------------------------------------
  var openId = null, placeKey = "";
  function fillPlace(id) {
    var P = PLACES[id], box = $("place"), key = id + S.level + S.run.events.filter(function (e) { return e.t <= pic.t + 1e-6; }).length;
    if (key === placeKey) return;
    var focus = box.contains(document.activeElement);
    placeKey = key; box.textContent = "";
    var x = button("close", "\u00d7", box, closePlace); x.setAttribute("aria-label", "Close");
    el("h3", null, tech() ? P.tech : P.plain, box);
    el("p", null, tech() ? P.whatTech : P.what, box);
    var evs = S.run.events.filter(function (e) { return e.t <= pic.t + 1e-6 && MODEL.STEP_PLACE[e.step] === id; }), ul = el("ul", null, null, box);
    evs.forEach(function (e) { var li = el("li", null, null, ul); el("b", null, whenText(e.t, !e.approx) + " ", li); li.appendChild(document.createTextNode(tech() ? e.label : e.general || e.label)); });
    if (!evs.length) el("li", null, id === "hub" ? "Never reached." : "Nothing has happened here yet at this point in the replay.", ul);
    sources(P.src, box);
    if (focus) x.focus();
  }
  function openPlace(id) { openId = id; placeKey = ""; $("place").hidden = false; fillPlace(id); $("place").querySelector(".close").focus(); }
  function closePlace() { $("place").hidden = true; if (openId && !labelEls[openId].hidden) labelEls[openId].focus(); openId = null; }

  // ---- Timeline ------------------------------------------------------------------------------------------------
  var chart = $("chart"), cx = chart.getContext("2d"), base = document.createElement("canvas"), CW = 1, CHh = 1, cd = 1;
  function drawChart() {
    var r = chart.parentNode.getBoundingClientRect();
    if (!r.width) return;
    CW = r.width; CHh = r.height; cd = Math.min(2, devicePixelRatio || 1);
    [chart, base].forEach(function (c) { c.width = CW * cd; c.height = CHh * cd; });
    var g = base.getContext("2d"), T = total(), bot = CHh - 19, top = 4;
    g.scale(cd, cd);
    function area(fn, max, col) {
      g.beginPath(); g.moveTo(0, bot);
      for (var x = 0; x <= CW; x += 2) g.lineTo(x, bot - Math.min(1, (fn(hoursAt(x / CW * T)) || 0) / max) * (bot - top));
      g.lineTo(CW, bot); g.closePath(); g.fillStyle = col; g.fill();
    }
    var max = Math.max(1200, S.run.settings.swarm);
    area(function (t) { return ENGINE.agentsAt(S.run, t); }, max, "#5d4722");
    area(function (t) { return ENGINE.attackersAt(S.run, t); }, max, "#b8452a");
    g.fillStyle = "#4a423a"; g.fillRect(0, bot, CW, 1);
    S.run.events.forEach(function (e) {
      if (e.kind === "info") return;
      var x = secAt(e.t) / T * CW, target = e.node && FACTS.nodes[e.node].side === "target";
      g.fillStyle = /evicted|stop|blocked|alert|response|end/.test(e.kind) ? "#93b7d4" : target ? "#ff7650" : "#dcae5c";
      g.beginPath(); g.arc(Math.max(4, Math.min(CW - 4, x)), bot, 3.6, 0, 7); g.fill();
    });
    g.font = "500 12px Geist, system-ui, sans-serif"; g.fillStyle = "#b3aaa0"; g.textBaseline = "alphabetic";
    var lastX = -99, lastD = "";
    S.run.events.forEach(function (e) {
      var d = ENGINE.fmt(e.t, false).slice(0, lastD ? -6 : undefined), x = secAt(e.t) / T * CW, w = g.measureText(d).width;
      if (d === lastD || x < lastX + 10 || x + w > CW) return;
      g.fillText(d, x, CHh - 3); lastX = x + w; lastD = d;
    });
    drawHead();
  }
  function drawHead() {
    var x = S.sec / total() * CW;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, chart.width, chart.height);
    cx.globalAlpha = 0.42; cx.drawImage(base, 0, 0);
    cx.globalAlpha = 1;
    if (x * cd >= 1) cx.drawImage(base, 0, 0, x * cd, base.height, 0, 0, x * cd, base.height);
    cx.fillStyle = "#f0ebe3"; cx.fillRect(Math.min(CW - 2, x) * cd, 0, 2 * cd, (CHh - 18) * cd);
    var s = $("scrub");
    s.value = Math.round(1000 * S.sec / total());
    s.setAttribute("aria-valuetext", ENGINE.fmt(pic.t, pic.t > 1400));
  }
  $("scrub").addEventListener("input", function () {
    var sec = this.value / 1000 * total();
    pause();
    if (S.mode === "story") {
      var i = 0;
      while (i < CH.length - 1 && sec >= chapterStart(i + 1) - 0.36) i++;
      if (i !== S.chapter) { S.chapter = i; paintStory(); }
    }
    S.stopAt = Infinity;
    seek(sec);
    paintStoryNav();
  });

  // ---- Playback ----------------------------------------------------------------------------------------------------
  function seek(sec) { S.sec = Math.max(0, Math.min(total(), sec)); apply(false); }
  function play() {
    if (S.mode === "story") {
      if (S.chapter < 0 || S.chapter >= CH.length) { goChapter(0, true); return; }
      if (S.sec >= chapterEnd(S.chapter) - 0.02) { if (S.chapter === CH.length - 1) goChapter(CH.length); else goChapter(S.chapter + 1, true); return; }
      S.stopAt = chapterEnd(S.chapter);
    } else {
      S.stopAt = total();
      if (S.sec >= total() - 0.02) seek(0);
    }
    S.playing = true; paintPlay();
  }
  function pause() { S.playing = false; paintPlay(); }
  function paintPlay() { var p = $("play"); p.classList.toggle("on", S.playing); p.setAttribute("aria-label", S.playing ? "Pause" : "Play"); paintStoryNav(); }
  $("play").addEventListener("click", function () { S.playing ? pause() : play(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("place").hidden) { closePlace(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|BUTTON|SUMMARY|A)$/.test(e.target.tagName)) return;
    if (e.key === " ") { e.preventDefault(); S.playing ? pause() : play(); }
    if (S.mode === "story" && e.key === "ArrowRight") goChapter(S.chapter + 1, true);
    if (S.mode === "story" && e.key === "ArrowLeft") goChapter(S.chapter - 1, true);
  });

  // ---- Story panel -----------------------------------------------------------------------------------------------------
  var pane = $("paneStory"), nav = {};
  function text(o) { return tech() ? o.tech : o.plain; }
  function goChapter(i, autoplay) {
    S.playing = false;
    S.chapter = Math.max(-1, Math.min(CH.length, i));
    if (S.chapter < 0) seek(secAt(REAL.results.happened.clusterAdmin) + 0.02);
    else if (S.chapter >= CH.length) seek(total());
    else {
      // Coming straight from the chapter before, carry on without a jump.
      var st = chapterStart(S.chapter), near = S.sec < st && st - S.sec < 0.5;
      if (!near) seek(st);
      if (autoplay) { S.stopAt = chapterEnd(S.chapter); S.playing = true; }
    }
    $("panel").scrollTop = 0;
    paintStory(); paintLabels(); paintPlay();
  }
  function paintStory() {
    pane.textContent = ""; nav = {};
    var i = S.chapter, box = pane;
    if (i < 0) {
      el("h2", null, STORY.intro.title, box); el("p", "body", text(STORY.intro), box);
      var ul = el("ul", "key", null, box);
      [["#a8b3bd", "An agent working on its test"], ["#dcae5c", "An agent on the message board"], ["#ff7650", "An agent attacking Hugging Face"], ["#93b7d4", "Stopped, or access cut off"]].forEach(function (k) {
        var li = el("li", null, null, ul), d = el("span", "dot", null, li); d.style.color = k[0]; li.appendChild(document.createTextNode(k[1]));
      });
      var n0 = el("div", "nav", null, box);
      button("btn main", "Play the story", n0, function () { goChapter(0, true); });
      el("p", "note", "Ten short chapters. Drag the model to turn it, and select a label to see what a place is. The model shows software systems as rooms; Evidence lists what is documented and what is illustrative.", box);
      return;
    }
    if (i >= CH.length) {
      el("h2", null, STORY.outro.title, box); el("p", "body", text(STORY.outro), box);
      var n1 = el("div", "nav", null, box);
      button("btn main", "Change something", n1, function () { setMode("whatif"); });
      button("btn", "Start again", n1, function () { goChapter(0, true); });
      sources(STORY.outro.src, box);
      return;
    }
    var c = CH[i];
    el("p", "when", c.date, box); el("h2", null, c.title, box); el("p", "body", text(c), box); el("p", "look", c.look, box);
    var row = el("div", "nav", null, box);
    nav.back = button("btn", "Back", row, function () { goChapter(S.chapter - 1, true); });
    nav.replay = button("btn", "Replay", row, function () { S.sec = 0; goChapter(S.chapter, true); });
    nav.main = button("btn main", "", row, function () { S.playing ? pause() : play(); });
    var dots = el("div", "chapters", null, box);
    CH.forEach(function (x, k) {
      var b = button(k < i ? "past" : "", null, dots, function () { goChapter(k, true); });
      b.title = x.title; b.setAttribute("aria-label", "Chapter " + (k + 1) + ": " + x.title);
      if (k === i) b.setAttribute("aria-current", "step");
    });
    if (c.decide) {
      var D = STORY.decisions[c.decide], d = el("div", "decide", null, box);
      el("p", null, text(D), d);
      D.options.forEach(function (o) { button("opt", text(o), d, function () { SIM.whatif.fromStory(o.defenses, S.chapter); }); });
      el("p", "note", "Runs the model with this in place from the start. The result is an estimate, not history.", d);
    }
    sources(c.src, box);
    paintStoryNav();
  }
  function paintStoryNav() {
    if (!nav.main) return;
    var done = S.sec >= chapterEnd(S.chapter) - 0.02;
    nav.main.textContent = S.playing ? "Pause" : done ? (S.chapter === CH.length - 1 ? "Finish" : "Next chapter") : "Play";
  }

  // ---- Modes, level, runs --------------------------------------------------------------------------------------------------
  var listeners = [];
  function setRun(run) {
    var t = pic ? pic.t : 0;
    S.run = run; S.map = buildMap(run);
    lastEvent = null; goalKey = "";
    S.sec = secAt(Math.min(t, run.results.endAt));
    drawChart(); paintLabels();
  }
  function setMode(m) {
    pause();
    S.mode = m;
    ["story", "whatif", "evidence"].forEach(function (k) {
      var N2 = k.charAt(0).toUpperCase() + k.slice(1);
      $("mode" + N2).setAttribute("aria-pressed", String(k === m)); $("pane" + N2).hidden = k !== m;
    });
    $("panel").scrollTop = 0;
    if (m !== "whatif" && S.run !== REAL) setRun(REAL);
    if (m === "whatif") SIM.whatif.enter();
    if (m === "story") goChapter(S.chapter, false);
    if (m === "evidence") SIM.evidence.paint();
    apply(false); paintLabels();
  }
  function setLevel(l) {
    S.level = l; lastEvent = null; placeKey = "";
    document.body.classList.toggle("tech", l === "tech");
    $("levelPlain").setAttribute("aria-pressed", String(l === "plain")); $("levelTech").setAttribute("aria-pressed", String(l === "tech"));
    paintStory(); paintLabels(); paintHud(true);
    SIM.whatif.paint(); SIM.evidence.paint();
  }
  $("modeStory").addEventListener("click", function () { setMode("story"); });
  $("modeWhatif").addEventListener("click", function () { setMode("whatif"); });
  $("modeEvidence").addEventListener("click", function () { setMode("evidence"); });
  $("levelPlain").addEventListener("click", function () { setLevel("plain"); });
  $("levelTech").addEventListener("click", function () { setLevel("tech"); });

  // ---- Frames -----------------------------------------------------------------------------------------------------------------
  var ok = false, last = 0, slow = 0, visible = true, quality = 1;
  function resize() {
    var r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1) * quality;
    if (ok) GL.resize(W, H, dpr);
    camReady = false; paintLabels(); if (pic) apply(true); drawChart();
  }
  function tick(now) {
    requestAnimationFrame(tick);
    var raw = (now - last) / 1000, dt = Math.min(0.1, Math.max(0, raw));
    last = now;
    if (!visible) return;
    if (S.playing) {
      S.sec = Math.min(S.stopAt, S.sec + dt);
      apply(true);
      if (S.sec >= S.stopAt - 1e-3) pause();
    }
    if (!$("bubble").hidden && now > bubbleUntil) $("bubble").hidden = true;
    if (!ok) return;
    frame.time += calm ? 0 : dt;
    ease(1 - Math.exp(-dt * 3.2));
    moveCamera(dt);
    GL.camera(cam);
    frame.fov = cam.fov;
    frame.pointCount = SWARM.step(dt, frame.time, Math.max(0.8, Math.min(1.9, cam.dist / 42)), calm);
    GL.draw(frame);
    placeLabels();
    // Slower machines: draw fewer pixels.
    if (raw < 0.5) slow = slow * 0.96 + raw * 0.04;
    if (slow > 0.03 && quality > 0.5 && now > 4000) { quality -= 0.2; slow = 0.016; dpr = Math.min(2, devicePixelRatio || 1) * quality; GL.resize(W, H, dpr); }
  }

  window.SIM = { S: S, REAL: REAL, el: el, button: button, num: num, sources: sources, tech: tech, setRun: setRun, setMode: setMode, setLevel: setLevel,
    seek: seek, play: play, pause: pause, secAt: secAt, hoursAt: hoursAt, total: total, apply: apply, goChapter: goChapter, paintLabels: paintLabels,
    onTime: function (f) { listeners.push(f); }, pic: function () { return pic; }, whenText: whenText, cam: cam };

  S.map = buildMap(REAL);
  TURN = hoursAt(chapterStart(CH.length - 1));
  window.addEventListener("load", function () {
    try { ok = GL.init(view, MODEL.scene, innerWidth < 768); } catch (e) { ok = false; SIM.error = String(e); }
    if (!ok) { view.hidden = true; $("noGl").hidden = false; }
    var hash = {};
    location.hash.slice(1).split("&").forEach(function (kv) { var p = kv.split("="); hash[p[0]] = decodeURIComponent(p[1] || ""); });
    pic = picture(0);
    if (hash.level === "tech") setLevel("tech");
    goChapter(hash.ch ? +hash.ch : -1, false);
    if (hash.mode === "whatif" || hash.scenario) { setMode("whatif"); if (SCENARIOS.byId(hash.scenario)) SIM.whatif.preset(hash.scenario); }
    if (hash.mode === "evidence") setMode("evidence");
    if (hash.sec) seek(+hash.sec);
    new ResizeObserver(resize).observe(stage);
    new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; }).observe(stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawChart);
    requestAnimationFrame(tick);
  });
})();

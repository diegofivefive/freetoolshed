// Operations-view map: a canvas that fills its box, with the systems at OpenAI and
// Hugging Face, routes that carry traffic, and the agents as a flocking swarm.
// Draws only what the run says (ENGINE.stateAt); no facts of its own.
//   OPSMAP.init(canvas)            once
//   OPSMAP.setRun(run, keepT)      new run
//   OPSMAP.update(t, st, live)     every render (st = ENGINE.stateAt(run, t))
//   OPSMAP.frame(dt, playing)      every animation frame
//   OPSMAP.focus(nodeId)           camera moment
//   OPSMAP.burst()                 message-board ripple
//   OPSMAP.screen(nodeId)          card position on screen, for overlays
"use strict";
var OPSMAP = (function () {
  var IDS = ["sandbox", "repo", "proxy", "internet", "foothold", "pipeline", "worker", "secrets", "cluster", "db"];
  var EDGES = [
    ["sandbox", "repo"], ["repo", "proxy"], ["proxy", "internet"], ["internet", "foothold"],
    ["internet", "pipeline"], ["pipeline", "worker"], ["worker", "secrets"],
    ["secrets", "cluster"], ["cluster", "db"],
  ];
  // Positions as fractions of the drawing area, for three shapes of box.
  var LAYOUTS = {
    // About square (the desktop column layout).
    cols: {
      zones: [["lab", 0.02, 0.03, 0.35, 0.97], ["net", 0.37, 0.03, 0.63, 0.97], ["target", 0.65, 0.03, 0.98, 0.97]],
      at: { sandbox: [0.185, 0.17], repo: [0.185, 0.5], proxy: [0.185, 0.83], foothold: [0.5, 0.36], internet: [0.5, 0.7],
        pipeline: [0.815, 0.13], worker: [0.815, 0.315], secrets: [0.815, 0.5], cluster: [0.815, 0.685], db: [0.815, 0.87] },
      card: [0.29, 0.135],
    },
    // Much wider than tall (the embed on the page, tablets).
    wide: {
      zones: [["lab", 0.01, 0.04, 0.27, 0.96], ["net", 0.285, 0.04, 0.455, 0.96], ["target", 0.47, 0.04, 0.99, 0.96]],
      at: { sandbox: [0.14, 0.2], repo: [0.14, 0.5], proxy: [0.14, 0.8], foothold: [0.37, 0.33], internet: [0.37, 0.72],
        pipeline: [0.6, 0.2], worker: [0.6, 0.5], secrets: [0.6, 0.8], cluster: [0.855, 0.35], db: [0.855, 0.68] },
      card: [0.205, 0.2],
    },
    // Taller than wide (phones).
    rows: {
      zones: [["lab", 0.03, 0.02, 0.97, 0.3], ["net", 0.03, 0.32, 0.97, 0.5], ["target", 0.03, 0.52, 0.98, 0.98]],
      at: { sandbox: [0.18, 0.15], repo: [0.5, 0.15], proxy: [0.82, 0.15], foothold: [0.3, 0.41], internet: [0.74, 0.41],
        pipeline: [0.82, 0.64], worker: [0.5, 0.64], secrets: [0.18, 0.64], cluster: [0.32, 0.86], db: [0.72, 0.86] },
      card: [0.3, 0.085],
    },
  };
  var ZONE_NAMES = { lab: "OpenAI", net: "Internet", target: "Hugging Face" };
  var COL = {
    bg: "#0b0f17", grid: "rgba(120,140,180,0.07)", line: "#263149", text: "#e5e9f0", dim: "#7d8aa3",
    lab: "#4f8cff", target: "#e5484d", net: "#5b6b88", ok: "#30a46c", probe: "#f5a524", board: "#a78bfa",
    attack: "#ff5a5f", idle: "#8fa3c4", out: "#f97316",
  };
  var MAXP = 360;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var canvas, ctx, W = 0, H = 0, dpr = 1, layoutName = "cols", unit = 1;
  var nodes = {};          // id -> { id, info, x, y, w, h, vis, since, heat }
  var adj = {};
  var run = null, cur = null;   // cur: latest update {t, st, pic}
  var parts = [], ripples = [], pulses = [], sweep = [];
  var time = 0;
  var cam = { x: 0, y: 0, s: 1 }, camTarget = null, camAuto = !reduceMotion;
  var hoverId = null;

  IDS.forEach(function (id) { adj[id] = []; });
  EDGES.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });

  // ---- Setup and layout ----------------------------------------------------------
  function init(cv) {
    canvas = cv;
    ctx = canvas.getContext("2d");
    IDS.forEach(function (id) { nodes[id] = { id: id, info: FACTS.nodes[id], vis: "untouched", heat: 0, since: -9 }; });
    var ro = new ResizeObserver(resize);
    ro.observe(canvas.parentNode);
    resize();
    canvas.addEventListener("mousemove", onHover);
    canvas.addEventListener("mouseleave", function () { hoverId = null; canvas.title = ""; });
  }
  function resize() {
    var r = canvas.parentNode.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var oldW = W, oldH = H;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    var aspect = W / H;
    // Phones get the stacked rows: three columns are too narrow to read there.
    layoutName = aspect < 0.78 || (W < 520 && aspect < 1.1) ? "rows" : aspect > 1.65 ? "wide" : "cols";
    layout();
    // Keep particles in place relative to the new size.
    if (oldW && oldH) parts.forEach(function (p) { p.x *= W / oldW; p.y *= H / oldH; p.trail.length = 0; });
    cam.x = W / 2; cam.y = H / 2;
  }
  // Drawing area: leave room for the legend at the top and the caption at the bottom.
  function area() {
    var top = 30, bottom = H < 420 ? 52 : 64, side = 10;
    return { x: side, y: top, w: W - side * 2, h: H - top - bottom };
  }
  function layout() {
    var L = LAYOUTS[layoutName], a = area();
    unit = Math.max(0.6, Math.min(1.4, Math.min(a.w, a.h * 1.3) / 700));
    var cw = Math.min(230, Math.max(96, L.card[0] * a.w));
    var ch = Math.min(64, Math.max(34, L.card[1] * a.h));
    IDS.forEach(function (id) {
      var n = nodes[id], p = L.at[id];
      n.x = a.x + p[0] * a.w; n.y = a.y + p[1] * a.h; n.w = cw; n.h = ch;
    });
    zones = L.zones.map(function (z) {
      return { side: z[0], x: a.x + z[1] * a.w, y: a.y + z[2] * a.h, w: (z[3] - z[1]) * a.w, h: (z[4] - z[2]) * a.h };
    });
  }
  var zones = [];

  // ---- Run and state ---------------------------------------------------------------
  function setRun(r, keepT) {
    run = r;
    ripples = []; pulses = []; sweep = [];
    if (!keepT || !parts.length) initParticles();
    IDS.forEach(function (id) { nodes[id].vis = "untouched"; nodes[id].since = -9; });
    primed = false;
  }
  var primed = false;

  function initParticles() {
    parts = [];
    var s = nodes.sandbox;
    for (var i = 0; i < MAXP; i++) {
      parts.push({
        i: i, x: s.x + (Math.random() - 0.5) * s.w, y: s.y + (Math.random() - 0.5) * s.h,
        vx: 0, vy: 0, a: Math.random() * 1, alpha: 0,
        ang: Math.random() * Math.PI * 2, om: (0.25 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1),
        rad: Math.sqrt(Math.random()), hash: Math.random(), phase: Math.random() * 100,
        at: "sandbox", goal: "sandbox", route: [], color: COL.idle, trail: [],
      });
    }
  }

  function boardUp(t) {
    return run.boardIntervals.some(function (iv) { return t >= iv[0] && t <= iv[1]; });
  }
  // What the swarm should look like at hour t.
  function picture(t, st) {
    var c = st.counts, started = run.results.started;
    var stopped = false, ended = false, targets = [], latest = null;
    run.events.forEach(function (e) {
      if (e.t > t) return;
      if (e.kind === "stop" || e.kind === "noStart") stopped = true;
      if (e.kind === "end") ended = true;
    });
    IDS.forEach(function (id) {
      if (FACTS.nodes[id].side === "target" && id !== "internet" && st.nodes[id] === "compromised") targets.push(id);
    });
    run.events.forEach(function (e) {
      if (e.t <= t && e.kind === "step" && targets.indexOf(e.node) >= 0) latest = e.node;
    });
    var up = boardUp(t), count;
    if (!started) count = 0;
    else if (c.agentsOnBoard === null) count = 36; // early board: size not reported
    else if (c.agentsOnBoard > 0) count = Math.max(6, Math.min(MAXP, Math.ceil(c.agentsOnBoard / 3.4)));
    else count = 24;
    var attackFrac = c.agentsOnBoard ? Math.min(1, c.attackers / c.agentsOnBoard) : (c.attackers ? 1 : 0);
    var attack = targets.length ? Math.round(count * attackFrac) : 0;
    return {
      count: count, attack: attack, attackFrac: attackFrac, home: up ? "repo" : "sandbox", up: up,
      stopped: stopped, ended: ended, targets: targets, latest: latest, counts: c,
      intensity: Math.min(1, c.attackers / 700), boardLevel: c.agentsOnBoard === null ? 0.15 : Math.min(1, (c.agentsOnBoard || 0) / 1200),
    };
  }

  // Order in which Hugging Face's systems turn green when the agents are cut off.
  var SWEEP = ["db", "cluster", "secrets", "worker", "pipeline"];
  function update(t, st, live) {
    if (!run) return;
    var pic = picture(t, st);
    var now = time;
    IDS.forEach(function (id) {
      var n = nodes[id], s = st.nodes[id];
      if (n.vis === s && !n.pending) return;
      if (n.pending && n.pending.state === s) return;
      var animate = live && primed && !reduceMotion;
      if (animate && s === "contained" && FACTS.nodes[id].side === "target") {
        // Staggered green sweep across Hugging Face.
        var k = SWEEP.indexOf(id);
        n.pending = { state: s, at: now + 0.28 * (k < 0 ? 0 : k) };
        return;
      }
      n.pending = null;
      if (animate) ripple(id, s);
      n.vis = s; n.since = now;
    });
    primed = true;
    cur = { t: t, st: st, pic: pic };
  }
  function ripple(id, s) {
    var col = s === "compromised" ? COL.target : s === "contained" ? COL.ok : s === "probed" ? COL.probe : null;
    if (!col) return;
    ripples.push({ id: id, col: col, born: time, life: s === "probed" ? 0.9 : 1.4, big: s === "compromised" });
  }

  // ---- Camera --------------------------------------------------------------------
  function focus(id) {
    if (!camAuto || !nodes[id]) return;
    // Zoom in a little, and keep the node below the moment banner at the top.
    camTarget = { x: nodes[id].x, y: nodes[id].y - H * 0.07, s: W < 520 ? 1.15 : 1.35, until: time + 2.6 };
  }
  function cameraGoal() {
    if (!camAuto) return { x: W / 2, y: H / 2, s: 1 };
    if (camTarget && time < camTarget.until) return camTarget;
    if (cur && cur.playing && cur.pic.attack > 0 && !cur.pic.stopped) {
      // While the attack plays, lean gently toward Hugging Face.
      var z = zones[2];
      return { x: W / 2 + (z.x + z.w / 2 - W / 2) * 0.35, y: H / 2, s: 1.08 };
    }
    return { x: W / 2, y: H / 2, s: 1 };
  }
  function stepCamera(dt) {
    var g = cameraGoal(), k = 1 - Math.exp(-dt * 2.4);
    cam.s += (g.s - cam.s) * k;
    cam.x += (g.x - cam.x) * k;
    cam.y += (g.y - cam.y) * k;
    // Keep the view inside the map.
    var hw = W / (2 * cam.s), hh = H / (2 * cam.s);
    cam.x = Math.max(hw, Math.min(W - hw, cam.x));
    cam.y = Math.max(hh, Math.min(H - hh, cam.y));
  }
  function toScreen(x, y) { return { x: (x - cam.x) * cam.s + W / 2, y: (y - cam.y) * cam.s + H / 2 }; }
  function toWorld(x, y) { return { x: (x - W / 2) / cam.s + cam.x, y: (y - H / 2) / cam.s + cam.y }; }
  function screen(id) {
    var n = nodes[id], p = toScreen(n.x, n.y);
    return { x: p.x, y: p.y, w: n.w * cam.s, h: n.h * cam.s, W: W, H: H };
  }
  function setAutoCamera(on) { camAuto = on; if (!on) camTarget = null; }

  // ---- Particles ----------------------------------------------------------------------
  function route(from, to) { // breadth-first path over the map's routes
    if (from === to) return [];
    var prev = {}, q = [from], seen = {};
    seen[from] = true;
    while (q.length) {
      var u = q.shift();
      if (u === to) break;
      adj[u].forEach(function (v) { if (!seen[v]) { seen[v] = true; prev[v] = u; q.push(v); } });
    }
    var path = [], x = to;
    while (x && x !== from) { path.unshift(x); x = prev[x]; }
    return path;
  }
  function pickTarget(p, pic) {
    // Spread attackers over the systems taken over, more on the latest one.
    var list = pic.targets, w = [], sum = 0;
    list.forEach(function (id) { var v = id === pic.latest ? 3 : 1; w.push(v); sum += v; });
    var r = p.hash * sum;
    for (var i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function stepParticles(dt) {
    if (!cur) return;
    var pic = cur.pic, sp = 150 * unit;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], active = i < pic.count, attacking = i < pic.attack;
      var goal = attacking ? pickTarget(p, pic) : pic.home;
      if (goal !== p.goal) { p.goal = goal; p.route = route(p.at, goal); }
      // Target point: next waypoint, or a spot in the cloud around the goal.
      var tx, ty, n;
      if (p.route.length) {
        n = nodes[p.route[0]];
        tx = n.x + Math.sin(p.phase + time * 1.3) * n.w * 0.15;
        ty = n.y + Math.cos(p.phase + time * 1.1) * n.h * 0.3;
        if (Math.hypot(tx - p.x, ty - p.y) < n.w * 0.35) { p.at = p.route.shift(); }
      } else {
        n = nodes[p.goal];
        p.at = p.goal;
        p.ang += p.om * dt * (attacking ? 1.5 : 1);
        var spread = p.goal === "repo" && pic.up ? 1 + pic.boardLevel * 0.9 : 1;
        var rx = n.w * (0.42 + 0.38 * p.rad) * spread, ry = n.h * (0.75 + 0.7 * p.rad) * spread;
        tx = n.x + Math.cos(p.ang) * rx; ty = n.y + Math.sin(p.ang) * ry;
      }
      if (pic.stopped) {
        // Stopped: the agents drift slowly to rest around their last spot, then hold still.
        if (!p.rest) p.rest = { x: tx, y: ty };
        p.vx = (p.rest.x - p.x) * 0.8; p.vy = (p.rest.y - p.y) * 0.8;
      } else {
        p.rest = null;
        var dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
        var want = Math.min(sp * (p.route.length ? 1.6 : 0.9), d * 3);
        var k = Math.min(1, dt * 4);
        p.vx += (dx / d * want - p.vx) * k;
        p.vy += (dy / d * want - p.vy) * k;
        // A little wander so the swarm looks alive.
        p.vx += Math.sin(time * 2.1 + p.phase) * 12 * unit * dt;
        p.vy += Math.cos(time * 1.7 + p.phase * 1.3) * 12 * unit * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      var targetA = active ? (pic.stopped ? 0.4 : 0.95) : 0;
      p.alpha += (targetA - p.alpha) * Math.min(1, dt * 2.5);
      p.color = pic.stopped ? "#8a96ab" : attacking ? COL.attack : pic.up && p.goal === "repo" ? COL.board : COL.idle;
      if (!reduceMotion) {
        p.trail.push(p.x, p.y);
        if (p.trail.length > 12) p.trail.splice(0, 2);
      }
    }
    // Message traffic: brief lines from agents to the board.
    if (pic.up && !pic.stopped && cur.playing) {
      var rate = 2 + 28 * pic.boardLevel;
      pulseDebt += rate * dt;
      while (pulseDebt >= 1) {
        pulseDebt -= 1;
        var q = parts[Math.floor(Math.random() * Math.max(1, Math.min(pic.count, parts.length)))];
        if (q && q.alpha > 0.3) pulses.push({ x: q.x, y: q.y, born: time });
      }
    }
  }
  var pulseDebt = 0;
  function burst() {
    ripples.push({ id: "repo", col: COL.board, born: time, life: 1.2, big: false });
  }

  // ---- Drawing -------------------------------------------------------------------------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function alpha(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function curve(a, b) { // control point for a gentle bend
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    var bend = Math.abs(dx) > 1 && Math.abs(dy) > 1 ? 0.18 : 0;
    return { x: mx - dy * bend, y: my + dx * bend };
  }
  function edgeEnds(a, b) { // start and end at the card edges
    function clip(p, q) {
      var dx = q.x - p.x, dy = q.y - p.y;
      var t = Math.min((p.w / 2 + 6) / Math.abs(dx || 1e-9), (p.h / 2 + 6) / Math.abs(dy || 1e-9));
      return { x: p.x + dx * t, y: p.y + dy * t };
    }
    return [clip(a, b), clip(b, a)];
  }
  function bez(p0, c, p1, u) {
    var v = 1 - u;
    return { x: v * v * p0.x + 2 * v * u * c.x + u * u * p1.x, y: v * v * p0.y + 2 * v * u * c.y + u * u * p1.y };
  }

  function edgeLook(e, pic) {
    var a = nodes[e[0]], b = nodes[e[1]];
    var sa = a.vis, sb = b.vis;
    if (e[0] === "sandbox" && e[1] === "repo" && pic.up && !pic.stopped)
      return { col: COL.board, q: 0.25 + 0.75 * pic.boardLevel, flow: true };
    if (sb === "contained" || (sa === "contained" && sb !== "compromised")) return { col: COL.ok, q: 0, flow: false, faint: true };
    if (sb === "compromised" && sa !== "untouched" || (sb === "compromised" && e[0] === "internet")) {
      var target = FACTS.nodes[e[1]].side === "target" && e[1] !== "internet";
      var q = target ? 0.2 + 0.8 * pic.intensity : 0.3 + 0.7 * pic.attackFrac * (pic.targets.length ? 1 : 0);
      return { col: target ? COL.target : COL.out, q: q, flow: !pic.stopped };
    }
    if (sb === "probed") return { col: COL.probe, q: 0.1, flow: false, faint: true };
    return null;
  }

  function drawIcon(id, x, y, s, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 20, s / 20);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath();
    switch (id) {
      case "sandbox": // cube
        ctx.moveTo(0, -8); ctx.lineTo(7, -4); ctx.lineTo(7, 4); ctx.lineTo(0, 8); ctx.lineTo(-7, 4); ctx.lineTo(-7, -4); ctx.closePath();
        ctx.moveTo(-7, -4); ctx.lineTo(0, 0); ctx.lineTo(7, -4); ctx.moveTo(0, 0); ctx.lineTo(0, 8);
        break;
      case "repo": // stacked storage
        [-6, 0, 6].forEach(function (yy) { ctx.rect(-7, yy - 2.5, 14, 5); });
        break;
      case "proxy": // gateway with an arrow out
        ctx.rect(-7, -7, 8, 14); ctx.moveTo(-1, 0); ctx.lineTo(8, 0); ctx.moveTo(5, -3); ctx.lineTo(8, 0); ctx.lineTo(5, 3);
        break;
      case "internet": // globe
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.moveTo(-7.5, 0); ctx.lineTo(7.5, 0);
        ctx.ellipse(0, 0, 3.2, 7.5, 0, 0, Math.PI * 2);
        break;
      case "foothold": // cloud
        ctx.moveTo(-7, 5); ctx.lineTo(6, 5); ctx.arc(6, 1, 4, Math.PI / 2, -Math.PI / 2, true);
        ctx.arc(0, -2, 5, -0.2 * Math.PI, -0.95 * Math.PI, true); ctx.arc(-6, 1.5, 3.5, -Math.PI / 2, Math.PI / 2, true);
        break;
      case "pipeline": // funnel
        ctx.moveTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(2, 1); ctx.lineTo(2, 7); ctx.lineTo(-2, 7); ctx.lineTo(-2, 1); ctx.closePath();
        break;
      case "worker": // chip
        ctx.rect(-5, -5, 10, 10);
        [-3, 0, 3].forEach(function (k) {
          ctx.moveTo(k, -5); ctx.lineTo(k, -8); ctx.moveTo(k, 5); ctx.lineTo(k, 8);
          ctx.moveTo(-5, k); ctx.lineTo(-8, k); ctx.moveTo(5, k); ctx.lineTo(8, k);
        });
        break;
      case "secrets": // key
        ctx.arc(-4, 0, 4, 0, Math.PI * 2); ctx.moveTo(0, 0); ctx.lineTo(8, 0); ctx.moveTo(5, 0); ctx.lineTo(5, 3); ctx.moveTo(8, 0); ctx.lineTo(8, 3);
        break;
      case "cluster": // three linked nodes
        [[0, -6], [-6, 5], [6, 5]].forEach(function (c) { ctx.moveTo(c[0] + 2.6, c[1]); ctx.arc(c[0], c[1], 2.6, 0, Math.PI * 2); });
        ctx.moveTo(-1.3, -3.7); ctx.lineTo(-4.7, 2.7); ctx.moveTo(1.3, -3.7); ctx.lineTo(4.7, 2.7); ctx.moveTo(-3.4, 5); ctx.lineTo(3.4, 5);
        break;
      case "db": // cylinder
        ctx.ellipse(0, -5, 6.5, 2.5, 0, 0, Math.PI * 2); ctx.moveTo(-6.5, -5); ctx.lineTo(-6.5, 5);
        ctx.ellipse(0, 5, 6.5, 2.5, 0, 0, Math.PI); ctx.moveTo(6.5, 5); ctx.lineTo(6.5, -5);
        ctx.moveTo(-6.5, 0); ctx.ellipse(0, 0, 6.5, 2.5, 0, Math.PI, 0, true);
        break;
    }
    ctx.stroke();
    ctx.restore();
  }

  function fitFont(text, maxW, size, weight, min) {
    var s = size, lo = min || 8;
    ctx.font = weight + " " + s + "px system-ui, -apple-system, Segoe UI, sans-serif";
    while (s > lo && ctx.measureText(text).width > maxW) {
      s -= 0.5;
      ctx.font = weight + " " + s + "px system-ui, -apple-system, Segoe UI, sans-serif";
    }
    return s;
  }
  function fits(text, maxW) { return ctx.measureText(text).width <= maxW; }
  function clip(text, maxW) { // shorten with an ellipsis until it fits
    if (fits(text, maxW)) return text;
    var t = text;
    while (t.length > 1 && !fits(t + "\u2026", maxW)) t = t.slice(0, -1);
    return t.replace(/\s+$/, "") + "\u2026";
  }

  function badgeFor(id, pic) {
    var c = pic.counts, f = function (n) { return Math.round(n).toLocaleString("en-US"); };
    if (id === "repo" && pic.up && c.agentsOnBoard) return [f(c.messages) + " msgs", COL.board];
    if (id === "pipeline" && c.actions) return [f(c.actions) + " actions", COL.target];
    if (id === "worker" && c.machinesHeld) return [f(c.machinesHeld) + " machines", COL.target];
    if (id === "secrets" && c.secretsRead) return [f(c.secretsRead) + " keys read", COL.target];
    if (id === "db" && c.vpnEnrollments) return [f(c.vpnEnrollments) + " joins", COL.target];
    if (id === "internet" && c.keysLeaked) return [f(c.keysLeaked) + " keys found", COL.out];
    return null;
  }

  function drawNode(n, pic) {
    var x = n.x - n.w / 2, y = n.y - n.h / 2, r = Math.min(10, n.h * 0.22);
    var s = n.vis, age = time - n.since;
    var stroke = COL.line, fill = "#111827", txt = COL.dim, sub = "#56637c", glow = 0, glowCol = null;
    if (s === "probed") { stroke = COL.probe; txt = COL.text; sub = "#c9a25a"; }
    if (s === "compromised") {
      stroke = COL.target; fill = "#2a0f14"; txt = "#ffe1e2"; sub = "#e9a2a5";
      glowCol = COL.target; glow = (14 + 10 * Math.sin(time * 3 + n.x * 0.01)) * (0.6 + 0.6 * pic.intensity);
    }
    if (s === "contained") { stroke = COL.ok; fill = "#0d2219"; txt = "#c9f2da"; sub = "#7fc29c"; }
    if (n.id === "repo" && pic.up && s !== "contained" && !pic.stopped) {
      glowCol = COL.board; glow = 10 + 14 * pic.boardLevel + 4 * Math.sin(time * 2); if (s === "untouched") { stroke = COL.board; txt = COL.text; }
    }
    if (n.id === hoverId) stroke = "#ffffff";
    // Card
    ctx.save();
    if (glow && !reduceMotion) { ctx.shadowColor = glowCol; ctx.shadowBlur = glow; }
    rr(x, y, n.w, n.h, r);
    ctx.fillStyle = fill; ctx.fill();
    ctx.restore();
    rr(x, y, n.w, n.h, r);
    ctx.lineWidth = s === "untouched" ? 1.2 : 1.8;
    ctx.strokeStyle = stroke;
    if (s === "probed") { ctx.setLineDash([6, 4]); ctx.lineDashOffset = -time * 14; }
    ctx.stroke();
    ctx.setLineDash([]);
    // Flash on the moment it changes
    if (age < 0.6) {
      rr(x, y, n.w, n.h, r);
      ctx.strokeStyle = alpha(stroke.length === 7 ? stroke : COL.text, 1 - age / 0.6);
      ctx.lineWidth = 4; ctx.stroke();
    }
    // Icon
    var narrow = n.w < 140;
    var iconS = Math.min(n.h * (narrow ? 0.4 : 0.55), 24), pad = narrow ? 6 : Math.max(8, n.h * 0.22);
    var icx = x + pad + iconS / 2;
    drawIcon(n.id, icx, n.y, iconS, s === "untouched" ? "#56637c" : stroke);
    // Text: the name always; the short description only when it fits.
    var tx = icx + iconS / 2 + pad * 0.7, maxW = x + n.w - tx - 5;
    var fs0 = Math.max(10, Math.min(15, n.h * 0.3));
    var fs = fitFont(n.info.label, maxW, fs0, "600", 10);
    var lines = [n.info.label];
    if (!fits(n.info.label, maxW)) {
      // Too long for one line: break the name over two lines and leave out the description.
      var words = n.info.label.split(" "), best = null;
      for (var k = 1; k < words.length; k++) {
        var a = words.slice(0, k).join(" "), c = words.slice(k).join(" ");
        var wide = Math.max(ctx.measureText(a).width, ctx.measureText(c).width);
        if (!best || wide < best.w) best = { a: a, c: c, w: wide };
      }
      if (best) {
        lines = [best.a, best.c];
        fs = Math.min(fitFont(best.a, maxW, fs0, "600", 8.5), fitFont(best.c, maxW, fs0, "600", 8.5));
        ctx.font = "600 " + fs + "px system-ui, -apple-system, Segoe UI, sans-serif";
      }
      lines = lines.map(function (l) { return clip(l, maxW); });
    }
    var role = lines.length === 1 ? n.info.role : null;
    if (role) {
      fitFont(role, maxW, Math.max(8.5, fs * 0.76), "400", 8);
      if (!fits(role, maxW)) role = null;
    }
    ctx.font = "600 " + fs + "px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = txt; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    if (lines.length === 2) {
      ctx.fillText(lines[0], tx, n.y - fs * 0.6);
      ctx.fillText(lines[1], tx, n.y + fs * 0.6);
    } else ctx.fillText(lines[0], tx, role ? n.y - n.h * 0.14 : n.y);
    if (role) {
      fitFont(role, maxW, Math.max(8.5, fs * 0.76), "400", 8);
      ctx.fillStyle = sub;
      ctx.fillText(role, tx, n.y + n.h * 0.2);
    }
    // Counter badge
    var b = badgeFor(n.id, pic);
    if (b) {
      ctx.font = "600 " + Math.max(9, Math.min(11.5, n.h * 0.22)) + "px system-ui, sans-serif";
      var bw = ctx.measureText(b[0]).width + 12, bh = Math.max(15, n.h * 0.32);
      var bx = x + n.w - bw + 6, by = y - bh / 2 - 2;
      rr(bx, by, bw, bh, bh / 2);
      ctx.fillStyle = b[1]; ctx.fill();
      ctx.fillStyle = "#14080a"; ctx.textAlign = "center";
      ctx.fillText(b[0], bx + bw / 2, by + bh / 2 + 0.5);
    }
  }

  function draw() {
    var pic = cur ? cur.pic : null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (W / 2 - cam.x * cam.s), dpr * (H / 2 - cam.y * cam.s));

    // Dot grid
    var g = 26 * unit;
    ctx.fillStyle = COL.grid;
    for (var gx = g / 2; gx < W; gx += g) for (var gy = g / 2; gy < H; gy += g) ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);

    // Zones
    zones.forEach(function (z) {
      var col = COL[z.side];
      var hot = pic && z.side === "target" && pic.attack > 0 && !pic.stopped ? 0.05 + 0.07 * pic.intensity * (0.7 + 0.3 * Math.sin(time * 2.5)) : 0;
      rr(z.x, z.y, z.w, z.h, 14);
      ctx.fillStyle = alpha(col, z.side === "net" ? 0.025 : 0.035 + hot);
      ctx.fill();
      ctx.setLineDash(z.side === "net" ? [2, 6] : [7, 6]);
      ctx.strokeStyle = alpha(col, z.side === "net" ? 0.35 : 0.55);
      ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
      ctx.font = "600 " + Math.round(11 * Math.max(0.9, unit)) + "px system-ui, sans-serif";
      ctx.fillStyle = alpha(col, 0.9); ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText(ZONE_NAMES[z.side].toUpperCase(), z.x + 12, z.y + 9);
    });
    if (!pic) return;

    // Routes and their traffic
    EDGES.forEach(function (e, ei) {
      var a = nodes[e[0]], b = nodes[e[1]], ends = edgeEnds(a, b), p0 = ends[0], p1 = ends[1], c = curve(p0, p1);
      var look = edgeLook(e, pic);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(c.x, c.y, p1.x, p1.y);
      ctx.strokeStyle = look ? alpha(look.col, look.faint ? 0.45 : 0.75) : COL.line;
      ctx.lineWidth = look && !look.faint ? 1.5 + 2.5 * look.q : 1.4;
      ctx.stroke();
      // Arrowhead
      var t2 = bez(p0, c, p1, 0.93), ang = Math.atan2(p1.y - t2.y, p1.x - t2.x), ah = 7;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p1.x - ah * Math.cos(ang - 0.45), p1.y - ah * Math.sin(ang - 0.45));
      ctx.lineTo(p1.x - ah * Math.cos(ang + 0.45), p1.y - ah * Math.sin(ang + 0.45)); ctx.closePath();
      ctx.fillStyle = look ? alpha(look.col, 0.85) : COL.line; ctx.fill();
      if (look && look.flow && !reduceMotion) {
        var n = 1 + Math.round(look.q * 7), speed = 0.22 + look.q * 0.65;
        ctx.globalCompositeOperation = "lighter";
        for (var k = 0; k < n; k++) {
          var u = (time * speed + k / n + ei * 0.13) % 1;
          for (var tail = 0; tail < 4; tail++) {
            var uu = u - tail * 0.018;
            if (uu < 0) continue;
            var pt = bez(p0, c, p1, uu);
            ctx.fillStyle = alpha(look.col, (1 - tail / 4) * 0.9);
            ctx.beginPath(); ctx.arc(pt.x, pt.y, (2.4 - tail * 0.4) * Math.max(0.8, unit), 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.globalCompositeOperation = "source-over";
      }
    });

    // Message pulses
    var repo = nodes.repo;
    pulses = pulses.filter(function (p) { return time - p.born < 0.5; });
    ctx.lineWidth = 1;
    pulses.forEach(function (p) {
      ctx.strokeStyle = alpha(COL.board, 0.55 * (1 - (time - p.born) / 0.5));
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(repo.x, repo.y); ctx.stroke();
    });

    // Swarm
    ctx.globalCompositeOperation = "lighter";
    var pr = 1.7 * Math.max(0.8, unit);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.alpha < 0.02) continue;
      var tr = p.trail;
      if (tr.length >= 4) {
        ctx.strokeStyle = alpha(p.color, 0.28 * p.alpha);
        ctx.lineWidth = pr * 0.9;
        ctx.beginPath(); ctx.moveTo(tr[0], tr[1]);
        for (var j = 2; j < tr.length; j += 2) ctx.lineTo(tr[j], tr[j + 1]);
        ctx.stroke();
      }
      ctx.fillStyle = alpha(p.color, p.alpha);
      ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    // Systems
    IDS.forEach(function (id) {
      var n = nodes[id];
      if (n.pending && time >= n.pending.at) {
        if (!reduceMotion) ripple(id, n.pending.state);
        n.vis = n.pending.state; n.since = time; n.pending = null;
      }
      drawNode(n, pic);
    });

    // Ripples
    ripples = ripples.filter(function (r) { return time - r.born < r.life; });
    ripples.forEach(function (r) {
      var n = nodes[r.id], f = (time - r.born) / r.life, grow = r.big ? 2.6 : 1.6;
      ctx.strokeStyle = alpha(r.col, 0.8 * (1 - f));
      ctx.lineWidth = (r.big ? 3 : 2) * (1 - f) + 0.5;
      rr(n.x - n.w / 2 * (1 + f * (grow - 1)), n.y - n.h / 2 * (1 + f * (grow - 1) * 2),
        n.w * (1 + f * (grow - 1)), n.h * (1 + f * (grow - 1) * 2), 12 + f * 20);
      ctx.stroke();
    });
  }

  function frame(dt, playing) {
    if (!canvas || !W) return;
    time += dt;
    if (cur) cur.playing = playing;
    stepCamera(dt);
    stepParticles(dt);
    draw();
  }

  // ---- Hover: name, role and sources ---------------------------------------------------
  function onHover(ev) {
    var rect = canvas.getBoundingClientRect(), w = toWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    hoverId = null;
    IDS.forEach(function (id) {
      var n = nodes[id];
      if (Math.abs(w.x - n.x) <= n.w / 2 && Math.abs(w.y - n.y) <= n.h / 2) hoverId = id;
    });
    if (!hoverId) { canvas.title = ""; return; }
    var info = nodes[hoverId].info, tip = info.label + (info.role ? " — " + info.role : "");
    if (info.note) tip += ". " + info.note;
    if (info.src) tip += "\nSources: " + info.src.map(function (id) { return FACTS.sources[id].publisher; })
      .filter(function (p, i, a) { return a.indexOf(p) === i; }).join(", ");
    canvas.title = tip;
  }

  return {
    init: init, setRun: setRun, update: update, frame: frame, focus: focus, burst: burst,
    screen: screen, setAutoCamera: setAutoCamera, autoCamera: function () { return camAuto; },
    layout: function () { return layoutName; },
  };
})();

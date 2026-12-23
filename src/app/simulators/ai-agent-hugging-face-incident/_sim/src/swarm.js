// The agents. One light is one agent: the count follows the run (reported points for the
// as-reported run). Which light goes where, and how it moves, is illustrative.
"use strict";
var SWARM = (function () {
  var MAX = 2400, EARLY = 36, STRIDE = 8;
  var A = [], pts = new Float32Array(16000 * STRIDE), n = 0;
  var COLOR = { idle: [0.66, 0.70, 0.74], talk: [1.0, 0.62, 0.17], attack: [1.0, 0.22, 0.08], stopped: [0.34, 0.50, 0.66] };

  function h01(i, s) { var x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  for (var i = 0; i < MAX; i++) {
    A.push({ i: i, h: h01(i, 1), h2: h01(i, 2), h3: h01(i, 3), h4: h01(i, 4), att: false, place: "sandbox", goal: "sandbox", path: null, u: 0, wait: 0,
      p: [0, 0, 0], a: 0, ta: 0, c: [0.66, 0.70, 0.74], tc: COLOR.idle, on: false });
  }
  // Stable shuffled order for who joins the attack.
  var ORDER = A.slice().sort(function (x, y) { return x.h - y.h; });

  // Resting spot of agent g in a place, drifting slowly.
  function spot(g, place, t) {
    var P = MODEL.PLACES[place], w = 0.25 + g.h3 * 0.35;
    if (place === "sandbox") {
      var cell = g.i % 30, cx = -34.6 + Math.floor(cell / 6) * 2, cz = -9.2 + (cell % 6) * 2;
      return [cx + (g.h - 0.5) * 1.2 + Math.sin(t * w + g.h2 * 9) * 0.1, 1.75 + g.h4 * 0.85, cz + (g.h2 - 0.5) * 1.2 + Math.cos(t * w + g.h * 9) * 0.1];
    }
    var ang = g.h2 * 6.283 + t * w * 0.32 * (g.h4 < 0.5 ? -1 : 1), rad = Math.sqrt(0.08 + 0.92 * g.h3);
    return [P.at[0] + Math.cos(ang) * rad * P.r[0], P.at[1] + (g.h4 - 0.5) * 2 * P.r[1] + Math.sin(t * w + g.h * 6.283) * 0.12, P.at[2] + Math.sin(ang) * rad * P.r[2]];
  }

  // view: what the picture should be at this moment (see app.js picture()).
  // Decide each agent's goal. live: travel there; otherwise appear there.
  function setGoals(view, live) {
    pickAttackers(view, live);
    for (var k = 0; k < MAX; k++) {
      var g = A[k], on = k < Math.max(view.agents, view.base), goal = "sandbox", col = COLOR.idle, dim = 1;
      if (on) {
        var joined = view.boardUp && k < view.onBoard;
        if (joined) { goal = "repo"; col = COLOR.talk; }
        // A few agents out on the internet or at the outside footholds.
        if (view.scouts.length && k < view.onBoard && g.h4 < view.scoutShare) goal = view.scouts[Math.floor(g.h3 * view.scouts.length)];
        if (g.att) {
          var o = view.open;
          goal = g.h2 < 0.42 ? o[o.length - 1] : o[Math.floor(g.h3 * o.length)];
          col = COLOR.attack;
        }
        if (view.turned && g.h4 < 0.5 && joined) { goal = "labCluster"; col = COLOR.attack; }
        if (g.h4 > 1 - view.quit) dim = 0.22;
        if (view.stopped) { goal = "sandbox"; col = COLOR.stopped; dim = 0.55; }
      }
      g.tc = col; g.ta = on ? dim : 0;
      if (on && !g.on) { g.place = g.goal = "sandbox"; g.path = null; g.p = spot(g, "sandbox", 0); g.a = 0; }
      g.on = on;
      if (!live) { g.place = g.goal = goal; g.path = null; g.a = g.ta; g.c = col.slice(); g.snap = true; continue; }
      if (goal !== g.goal) {
        var leaving = MODEL.PLACES[g.goal].side === "target" && goal !== g.goal && MODEL.PLACES[goal].side !== "target";
        if (leaving || view.stopped) { g.gone = goal; g.goal = goal; } // access cut: goes dark, comes back at home
        else {
          g.path = MODEL.path(g.path ? g.place : g.goal, goal); g.start = g.p.slice();
          g.u = 0; g.wait = g.h3 * 1.5; g.goal = goal; g.gone = null;
          var len = 0;
          for (var q = 1; q < g.path.length; q++) len += Math.hypot(g.path[q][0] - g.path[q - 1][0], g.path[q][2] - g.path[q - 1][2]);
          g.dur = Math.max(0.9, Math.min(4.2, len / 15)) * (0.8 + g.h4 * 0.5);
        }
      }
    }
  }
  // Exactly view.attackers agents attack. Whoever already is stays in.
  function pickAttackers(view, live) {
    var want = view.open.length ? Math.min(view.attackers, view.agents) : 0, have = 0;
    ORDER.forEach(function (g) { g.att = live && g.att && g.i < view.agents && have < want; if (g.att) have++; });
    for (var k = 0; k < MAX && have < want; k++) if (!ORDER[k].att && ORDER[k].i < view.agents) { ORDER[k].att = true; have++; }
  }

  function push(x, y, z, s, c, a) {
    if (n >= 15990) return;
    var o = n * STRIDE;
    pts[o] = x; pts[o + 1] = y; pts[o + 2] = z; pts[o + 3] = s; pts[o + 4] = c[0]; pts[o + 5] = c[1]; pts[o + 6] = c[2]; pts[o + 7] = a;
    n++;
  }
  // sizeK: larger lights when the camera is far away. calm: reduced motion.
  function step(dt, time, sizeK, calm) {
    n = 0;
    var t = calm ? 0 : time, k1 = 1 - Math.exp(-dt * 5), kc = 1 - Math.exp(-dt * 3);
    for (var k = 0; k < MAX; k++) {
      var g = A[k];
      if (!g.on && g.a < 0.01) continue;
      if (g.gone) { // fading out where it was
        g.a -= dt * 1.8;
        if (g.a <= 0.02) { g.place = g.gone; g.gone = null; g.path = null; g.snap = true; g.a = 0; }
      } else g.a += (g.ta - g.a) * kc;
      for (var j = 0; j < 3; j++) g.c[j] += (g.tc[j] - g.c[j]) * kc;
      if (g.path && !g.gone) {
        if (g.wait > 0) g.wait -= dt;
        else {
          g.u += dt / g.dur;
          if (g.u >= 1) { g.place = g.goal; g.path = null; }
          else {
            var e = g.u * g.u * (3 - 2 * g.u), p = MODEL.spline(g.path, e);
            var jx = (g.h - 0.5) * 1.1, jy = (g.h2 - 0.5) * 0.9, jz = (g.h4 - 0.5) * 1.1, mix = Math.min(1, g.u * 6);
            var P = [p[0] + jx, p[1] + jy, p[2] + jz];
            for (j = 0; j < 3; j++) g.p[j] = g.start[j] + (P[j] - g.start[j]) * mix;
            if (!calm) for (var q = 1; q <= 5; q++) { // tail
              var ue = Math.max(0, g.u - q * 0.014), e2 = ue * ue * (3 - 2 * ue), s = MODEL.spline(g.path, e2), m2 = Math.min(1, ue * 6);
              push(g.start[0] + (s[0] + jx - g.start[0]) * m2, g.start[1] + (s[1] + jy - g.start[1]) * m2, g.start[2] + (s[2] + jz - g.start[2]) * m2,
                0.30 * sizeK * (1 - q * 0.12), g.c, g.a * (0.42 - q * 0.07));
            }
          }
        }
      }
      if (!g.path && !g.gone) {
        var h = spot(g, g.goal, t);
        if (g.snap) { g.p = h; g.snap = false; } else for (j = 0; j < 3; j++) g.p[j] += (h[j] - g.p[j]) * k1;
      }
      push(g.p[0], g.p[1], g.p[2], (0.42 + g.h3 * 0.1) * sizeK, g.c, g.a);
    }
    return n;
  }
  return { setGoals: setGoals, step: step, points: pts, COLOR: COLOR, EARLY: EARLY };
})();

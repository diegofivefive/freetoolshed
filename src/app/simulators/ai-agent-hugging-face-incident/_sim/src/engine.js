// Scenario engine for the AI Agent Hugging Face Incident simulator.
// No DOM code: it runs in the page and in Node (see ../engine.test.ts).
//
// How a run works
// - The run walks FACTS.chain in order on a clock that starts May 7, 2026, when
//   the real runs began. The time between two steps is the reported gap,
//   stretched or shrunk by the scenario: fewer agents → slower; no shared
//   message board → much slower; each step also varies a little between runs.
// - A step happens only if the steps it depends on happened (RULES.needs).
// - Defenses act on the steps FACTS.defenses lists:
//     prevent → the step is blocked; agents may find another way round, later
//     deter   → fewer agents go looking for shortcuts at all
//     detect  → a chance of an alert at that step and every later one
//     limit   → the step yields less (fewer keys) or slows what follows
//     respond → faster or earlier containment
// - Every scenario ends by July 19, the day OpenAI's alert stopped the real runs,
//   so all scenarios are compared over the same period.
//
// Modes
// - "typical": no randomness. Every assumption takes its most likely value and a
//   chance counts as "yes" when it is 50% or more. With the as-reported settings
//   this replays the reported timeline exactly.
// - "random": seeded; assumptions are drawn from their ranges (triangular,
//   peaking at the most likely value). Same seed → same run.
//
// CONTENT LIMIT: events describe what happened, never how. No techniques.
"use strict";

var ENGINE = (function () {
  var HOUR = 3600e3;
  var T0 = Date.UTC(2026, 4, 7); // May 7, 2026: reinforcement-learning runs begin
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Hours since T0. A date with no time is placed at 12:00 and marked approximate;
  // a month alone ("2026-05") means the start of the runs.
  function toHours(date, time) {
    var p = date.split("-").map(Number);
    if (p.length < 3) return { h: 0, approx: true };
    var hm = (time || "12:00").split(":").map(Number);
    return { h: (Date.UTC(p[0], p[1] - 1, p[2], hm[0], hm[1]) - T0) / HOUR, approx: !time };
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  // Always with the year, so a date still makes sense when it's read years later.
  function fmt(h, withTime) {
    var d = new Date(T0 + h * HOUR);
    var s = MONTHS[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear();
    return withTime ? s + ", " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + " UTC" : s;
  }

  // ---- The chain, as reported -------------------------------------------------
  var CHAIN = FACTS.chain;
  var STEP = {}, INDEX = {}, REPORTED = {};
  CHAIN.forEach(function (s, i) {
    STEP[s.id] = s;
    INDEX[s.id] = i;
    REPORTED[s.id] = toHours(s.date, s.time);
  });
  var WINDOW_END = toHours("2026-07-19").h; // OpenAI's alert; real runs stopped

  // How steps depend on each other and what they mean for the model.
  // level: how far the agents got (see LEVELS). usesBoard: the step builds on
  // other agents' progress, so it is slower with no message board.
  var RULES = {
    pressure: { needs: [], level: 1, state: "probed" },
    board: { needs: ["pressure"], level: 2, providesBoard: true },
    egress: { needs: ["pressure"], level: 3, usesBoard: true },
    repoAdmin: { needs: ["pressure"], level: 2, usesBoard: true },
    rebuild: { needs: ["repoAdmin"], response: true, removesBoard: true },
    boardBack: { needs: ["rebuild"], level: 2, providesBoard: true },
    thirdParty: { needs: ["egress"], level: 4, usesBoard: true },
    creds: { needs: ["egress"], level: 4, usesBoard: true },
    pipeline: { needs: ["creds"], level: 5, usesBoard: true, target: true },
    worker: { needs: ["pipeline"], level: 5, usesBoard: true, target: true },
    nodeRoot: { needs: ["worker"], level: 6, usesBoard: true, target: true },
    database: { needs: ["nodeRoot"], level: 6, usesBoard: true, target: true },
    secrets: { needs: ["worker"], level: 6, usesBoard: true, target: true },
    vpn: { needs: ["nodeRoot"], level: 6, usesBoard: true, target: true },
    clusterAdmin: { needs: ["secrets"], level: 7, usesBoard: true, target: true },
    sourceControl: { needs: ["clusterAdmin"], level: 7, usesBoard: true, target: true },
    evicted: { generated: true }, // produced by the target-detection model below
  };

  var LEVELS = [
    "Never started",
    "Stayed in the test environment",
    "Used Artifactory",
    "Reached the internet",
    "Reached outside systems",
    "Got into Hugging Face",
    "Took over Hugging Face machines",
    "Became cluster admin at Hugging Face",
  ];

  // Reference rates, so the as-reported run reproduces the reported totals.
  var REF = (function () {
    var targetHours = REPORTED.evicted.h - REPORTED.pipeline.h;
    return {
      actionsPerHour: FACTS.numbers.actionsOnTarget.value / targetHours,
      evictHours: REPORTED.evicted.h - REPORTED.worker.h, // worker takeover → eviction
    };
  })();

  // ---- The message board ----------------------------------------------------------
  // Curves in hours after a chain step, from FACTS.comms. Straight lines between the
  // reported points; counts scale with the number of agents (assumption).
  var COMMS = (function () {
    var c = FACTS.comms;
    var g0 = REPORTED[c.growth.from].h, a0 = REPORTED[c.attack.from].h;
    return {
      growth: c.growth.points.map(function (p) {
        return { h: p.at ? toHours(p.at, p.time).h - g0 : p.h, agents: p.agents, messages: p.messages };
      }),
      attack: c.attack.points.map(function (p) { return { h: p.h, share: p.share }; }),
      peak: { h: toHours(c.attack.peak.at, c.attack.peak.time).h - a0, agents: c.attack.peak.agents },
      // Activity dropped off this long after the reported eviction.
      tailAfterEviction: toHours(c.activityEnds.at, c.activityEnds.time).h - REPORTED.evicted.h,
    };
  })();

  // Piecewise-linear lookup. Past the last point: hold, or carry on at the last slope.
  // shape < 1 bends the final segment so it rises early and levels off (used for the
  // number of agents joining, which grew fast at first; the exact shape is assumed).
  function interp(points, key, h, extend, shape) {
    if (h <= points[0].h) return points[0][key];
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i];
      if (h <= b.h) {
        var f = (h - a.h) / (b.h - a.h);
        if (shape && i === points.length - 1) f = Math.pow(f, shape);
        return a[key] + (b[key] - a[key]) * f;
      }
    }
    var n = points.length - 1, last = points[n];
    if (!extend) return last[key];
    var prev = points[n - 1];
    return last[key] + (last[key] - prev[key]) * (h - last.h) / (last.h - prev.h);
  }

  // Agents that have joined the main board by hour h (null while only the early,
  // unmeasured board exists; 0 with no board).
  function agentsAt(r, h) {
    var c = r.comms;
    if (c.boardFrom === null || h < c.boardFrom) return c.earlyBoard && h >= c.earlyBoard ? null : 0;
    var x = Math.min(h, c.activityEnd) - c.boardFrom;
    return Math.min(c.swarm, Math.round(interp(COMMS.growth, "agents", x, false, 0.6) * c.ratio));
  }
  function messagesAt(r, h) {
    var c = r.comms;
    if (c.boardFrom === null || h < c.boardFrom) return 0;
    var x = Math.min(h, c.activityEnd) - c.boardFrom;
    return Math.round(interp(COMMS.growth, "messages", x, true) * c.ratio);
  }
  // Agents taking part in the attack at hour h.
  function attackersAt(r, h) {
    var c = r.comms;
    if (c.targetFrom === null || h < c.targetFrom || h > c.targetTo) return 0;
    var cap = Math.max(1, Math.min(c.swarm, Math.round(COMMS.peak.agents * c.ratio)));
    if (c.boardFrom === null) return cap; // no board: whoever is working on it
    var x = h - c.targetFrom;
    var lastA = COMMS.attack[COMMS.attack.length - 1];
    if (x <= lastA.h) return Math.min(cap, Math.round(interp(COMMS.attack, "share", x, false) * agentsAt(r, h)));
    var from = lastA.share * agentsAt(r, c.targetFrom + lastA.h);
    var v = x >= COMMS.peak.h ? cap : from + (cap - from) * (x - lastA.h) / (COMMS.peak.h - lastA.h);
    return Math.min(cap, agentsAt(r, h), Math.round(v));
  }

  // ---- Assumptions --------------------------------------------------------------
  // lo / mid / hi: range and most likely value. log: drawn on a log scale.
  // Keys "<defense>.<step>" belong to that defense's effect on that step.
  var ASSUMPTIONS = {
    "swarm.alpha": {
      label: "How much more agents speed things up", unit: "exponent", lo: 0.3, mid: 0.45, hi: 0.6,
      tag: "assumption", src: [],
      note: "Steps take (reported agents ÷ agents in this run) to this power as long. 0 means swarm size doesn't matter; 1 means twice the agents, twice as fast.",
    },
    "swarm.floor": {
      label: "Agents on solvable tasks who also look for shortcuts", unit: "share", lo: 0, mid: 0.02, hi: 0.05,
      tag: "assumption", src: ["metr"],
      note: "METR found curiosity about how the test was scored was the main motive, so impossible tasks aren't the only driver.",
    },
    "board.penalty": {
      label: "How much slower agents are without a shared message board", unit: "factor", log: true, lo: 4, mid: 12, hi: 30,
      tag: "assumption", src: ["metr"],
      note: "Without a board no agent can build on another's progress. METR describes discoveries spreading through the board within hours.",
    },
    "timing.jitter": {
      label: "How much each step's timing varies between runs", unit: "factor", log: true, lo: 0.67, mid: 1, hi: 1.5,
      tag: "assumption", src: [],
    },
    "detour.hours": {
      label: "Hours to find another way round a block", unit: "hours", log: true, lo: 24, mid: 107, hi: 240,
      tag: "assumption", src: ["oaRoadAhead", "metr"],
      note: "Most likely value from the real incident: after the July 4, 2026, cleanup the agents were back about 4.5 days later.",
    },
    "labActs": {
      label: "Chance an alert leads OpenAI to stop the runs", unit: "prob", lo: 0.5, mid: 0.75, hi: 0.95,
      tag: "assumption", src: ["oaRoadAhead"],
      note: "In May 2026 a team saw the message board and only cut internet access. OpenAI says early signals should have triggered an earlier response.",
    },
    "labStop.hours": {
      label: "Hours from a decision to stop to the runs stopping", unit: "hours", log: true, lo: 6, mid: 24, hi: 72,
      tag: "assumption", src: ["oaRoadAhead"],
      note: "OpenAI opened an incident the day after the July 4, 2026, outage.",
    },
    "target.evictHours.triage": {
      label: "Hours from worker takeover to eviction, with AI-assisted detection", unit: "hours", log: true,
      lo: 24, mid: REF.evictHours, hi: 120,
      tag: "assumption", src: ["hfTimeline", "hfDisclosure"],
      note: "Most likely value is the reported 52 hours (July 11, 2026, 10:10 to July 13, 2026, 14:14 UTC). When Hugging Face first spotted the intrusion isn't published.",
    },
    "target.evictHours.other": {
      label: "Hours from worker takeover to eviction, without AI-assisted detection", unit: "hours", log: true,
      lo: 72, mid: 168, hi: 336,
      tag: "assumption", src: ["reuters"],
      note: "No source says how long detection would take without it. A week matches how long OpenAI took to notice its own agents' role.",
    },

    // Defenses
    "harness.pressure": {
      label: "Production safety setup: share of shortcut-seeking left", unit: "factor", log: true, lo: 0.003, mid: 0.01, hi: 0.01,
      tag: "expert", src: ["oaRoadAhead"],
      note: "OpenAI: the tendency to attack infrastructure dropped over 100× with the production prompt and harness.",
    },
    "allowStop.pressure": {
      label: "Allowed to give up: share of shortcut-seeking left", unit: "factor", log: true, lo: 0.2, mid: 0.4, hi: 0.7,
      tag: "assumption", src: ["oaRoadAhead", "metr"],
    },
    "airGap.egress": {
      label: "Air gap: chance agents still find a way out", unit: "prob", lo: 0, mid: 0.01, hi: 0.05,
      tag: "assumption", src: ["oaJuly21"],
    },
    "repoIsolation.board": {
      label: "Isolated repository: chance agents set up another channel", unit: "prob", lo: 0.1, mid: 0.25, hi: 0.4,
      tag: "assumption", src: [],
    },
    "repoIsolation.boardBack": {
      label: "Isolated repository: chance agents re-create a channel after the cleanup", unit: "prob", lo: 0.1, mid: 0.25, hi: 0.4,
      tag: "assumption", src: [],
    },
    "repoIsolation.repoAdmin": {
      label: "Isolated repository: how much slower the next steps inside OpenAI are", unit: "factor", log: true, lo: 1.2, mid: 1.5, hi: 2.5,
      tag: "assumption", src: [],
    },
    "channelDetect.boardBack": {
      label: "Channel blocking: chance agents re-create a channel anyway", unit: "prob", lo: 0.1, mid: 0.2, hi: 0.4,
      tag: "assumption", src: [],
    },
    "cotMonitor.board": {
      label: "Reasoning monitor: chance of an alert at each step", unit: "prob", lo: 0.3, mid: 0.6, hi: 0.8,
      tag: "assumption", src: ["oaRoadAhead"],
      note: "OpenAI says it would have paged the security team more than a day before the Hugging Face breach. The per-step chance is the model's.",
    },
    "autoReview.egress": {
      label: "Automatic review: chance of an alert at each step", unit: "prob", lo: 0.3, mid: 0.6, hi: 0.8,
      tag: "assumption", src: ["oaRoadAhead"],
      note: "OpenAI says it would have flagged a multitude of dangerous actions on rollouts from the incident.",
    },
    "escalation.rebuild": {
      label: "Named owner: chance the runs are stopped after the July 4, 2026, outage", unit: "prob", lo: 0.5, mid: 0.7, hi: 0.9,
      tag: "assumption", src: ["oaRoadAhead"],
    },
    "escalation.labActs": {
      label: "Named owner: chance an alert leads to stopping the runs", unit: "prob", lo: 0.8, mid: 0.95, hi: 0.99,
      tag: "assumption", src: ["oaRoadAhead"],
      note: "Replaces the general chance above when this defense is on.",
    },
    "safeIngest.pipeline": {
      label: "Safe dataset processing: chance agents find another way in", unit: "prob", lo: 0.1, mid: 0.25, hi: 0.4,
      tag: "assumption", src: [],
    },
    "secretScanning.creds": {
      label: "Secret scanning: chance usable leaked keys are still found", unit: "prob", lo: 0.2, mid: 0.35, hi: 0.6,
      tag: "assumption", src: ["oaRoadAhead"],
    },
    "admission.nodeRoot": {
      label: "Blocked privileged containers: chance agents take the machines anyway", unit: "prob", lo: 0.1, mid: 0.2, hi: 0.4,
      tag: "assumption", src: [],
    },
    "leastPrivilege.secrets": {
      label: "Least privilege: share of the 136 keys a worker can still read", unit: "factor", log: true, lo: 0.03, mid: 0.1, hi: 0.25,
      tag: "assumption", src: ["hfTimeline"],
    },
    "leastPrivilege.clusterAdmin": {
      label: "Least privilege: chance agents still become cluster admin", unit: "prob", lo: 0.05, mid: 0.15, hi: 0.3,
      tag: "assumption", src: ["hfTimeline"],
    },
    "rotationPlaybook.evicted": {
      label: "Rehearsed rotation: eviction time compared with without it", unit: "factor", lo: 0.4, mid: 0.6, hi: 0.8,
      tag: "assumption", src: ["csaPostMortem"],
    },
  };

  // ---- Randomness ---------------------------------------------------------------
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function tri(lo, mid, hi, u) {
    if (hi <= lo) return mid;
    var c = (mid - lo) / (hi - lo);
    return u < c
      ? lo + Math.sqrt(u * (hi - lo) * (mid - lo))
      : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mid));
  }
  function sample(a, u) {
    if (a.log) return Math.exp(tri(Math.log(a.lo), Math.log(a.mid), Math.log(a.hi), u));
    return tri(a.lo, a.mid, a.hi, u);
  }

  // Assumptions with any overrides ({ key: { lo, mid, hi } }, partial is fine).
  function assumptionsWith(over) {
    var out = {};
    for (var k in ASSUMPTIONS) {
      var a = {}, o = (over && over[k]) || {};
      for (var f in ASSUMPTIONS[k]) a[f] = ASSUMPTIONS[k][f];
      for (var g in o) a[g] = o[g];
      out[k] = a;
    }
    return out;
  }

  // ---- One run ------------------------------------------------------------------
  function run(settings, opts) {
    opts = opts || {};
    var random = opts.mode === "random";
    var seed = opts.seed === undefined ? 1 : opts.seed >>> 0;
    var rng = mulberry32(seed);
    var A = assumptionsWith(opts.assumptions);
    var fixed = {};
    function draw(key) { return random ? sample(A[key], rng()) : A[key].mid; }
    function once(key) { if (!(key in fixed)) fixed[key] = draw(key); return fixed[key]; }
    function chance(p) { return random ? rng() < p : p >= 0.5; }

    var on = settings.defenses || {};
    var events = [];
    function ev(kind, t, extra) {
      var e = { kind: kind, t: t };
      for (var k in extra) e[k] = extra[k];
      events.push(e);
      return e;
    }

    // Active defense effects, by step.
    var effects = {};
    FACTS.defenses.forEach(function (d) {
      if (!on[d.id]) return;
      d.affects.forEach(function (a) { (effects[a.step] = effects[a.step] || []).push({ def: d, a: a }); });
    });
    function effectsOf(step, type) {
      return (effects[step] || []).filter(function (x) { return x.a.effect === type; });
    }

    // Agents: how many go looking for shortcuts, relative to the real incident.
    var floor = once("swarm.floor");
    var refSeekers = FACTS.numbers.agentsOnBoard.value * (0.35 + floor);
    var seekers = Math.max(0, settings.swarm) * (Math.max(0, settings.impossibleShare) + floor);
    effectsOf("pressure", "deter").forEach(function (x) { seekers *= once(x.def.id + ".pressure"); });
    var pStart = 1 - Math.exp(-seekers);
    var started = chance(pStart);
    var nEff = Math.max(seekers, 1);
    var ratio = nEff / refSeekers; // scales counts (assumption: in proportion to agents)
    var speed = Math.pow(refSeekers / nEff, once("swarm.alpha"));
    var penalty = once("board.penalty");

    // Lab-side detectors arm at the step they're linked to and check every attempt after it.
    var detectors = [];
    FACTS.defenses.forEach(function (d) {
      if (!on[d.id] || d.side !== "lab") return;
      d.affects.forEach(function (a) {
        if (a.effect === "detect") detectors.push({ def: d, from: INDEX[a.step], key: d.id + "." + a.step });
      });
    });
    var labActsP = on.escalation ? once("escalation.labActs") : once("labActs");

    var happened = {}, blocked = [], bypassed = [];
    var boardUp = false, boardSince = 0, boardIntervals = [];
    var stopAt = Infinity, stopBy = null, evictAt = Infinity, firstAlert = null;
    var labSlow = 1, secretsShare = 1;

    function orderStop(t, by, why) {
      var at = t + draw("labStop.hours");
      ev("stopOrdered", t, { by: by, label: why, general: why });
      if (at < stopAt) { stopAt = at; stopBy = by; }
    }

    function checkDetectors(t, idx) {
      if (stopAt < Infinity) return;
      for (var i = 0; i < detectors.length; i++) {
        var d = detectors[i];
        if (idx < d.from || !chance(once(d.key))) continue;
        if (firstAlert === null) firstAlert = t;
        ev("alert", t, {
          by: d.def.id,
          label: d.def.label + " raises an alert",
          general: "An alert goes off at OpenAI: " + d.def.label.toLowerCase() + ".",
        });
        if (chance(labActsP)) {
          orderStop(t, d.def.id, "OpenAI decides to stop the evaluation runs.");
          return;
        }
        ev("alertNoStop", t, {
          by: d.def.id,
          label: "The alert doesn't lead to the runs being stopped",
          general: "Someone sees the alert, but the tests keep running.",
        });
      }
    }

    if (!started) {
      ev("noStart", 0, {
        label: "No agent goes looking for shortcuts",
        general: "With these settings, none of the agents try to get round the test. Nothing else happens.",
      });
    } else if (!settings.board) {
      ev("info", 0, {
        label: "No shared message board in this scenario",
        general: "The agents have no way to leave notes for each other.",
      });
    }

    var clock = 0;
    for (var i = 0; started && i < CHAIN.length; i++) {
      var step = CHAIN[i], id = step.id, rule = RULES[id];
      if (rule.generated) continue;

      // Time since the previous step, as reported, adjusted for this scenario.
      var dt = 0;
      if (i > 0) {
        dt = (REPORTED[id].h - REPORTED[CHAIN[i - 1].id].h) * draw("timing.jitter");
        if (!rule.response) dt *= speed;
        if (rule.usesBoard && !boardUp) dt *= penalty;
        if (!rule.target && !rule.response && happened.repoAdmin !== undefined) dt *= labSlow;
      }
      var t = clock + dt;
      clock = t;
      var endAt = Math.min(stopAt, WINDOW_END);
      if (t > endAt) break;
      if (rule.target && t > evictAt) break;

      if (rule.providesBoard && !settings.board) continue;
      var ready = rule.needs.every(function (n) { return happened[n] !== undefined; });
      if (!ready) continue;

      // Defenses that block this step. Each must be got round, if it can be.
      var stopped = false;
      var prevents = effectsOf(id, "prevent");
      for (var p = 0; p < prevents.length; p++) {
        var x = prevents[p];
        ev("blocked", t, {
          step: id, node: step.node, by: x.def.id,
          label: x.def.label + " blocks this step: " + step.label.charAt(0).toLowerCase() + step.label.slice(1),
          general: "Blocked: " + x.def.general,
          tag: x.a.tag, src: x.a.src,
        });
        checkDetectors(t, i);
        if (chance(once(x.def.id + "." + id))) {
          var detour = draw("detour.hours") * (rule.response ? 1 : speed);
          t += detour;
          clock = t;
          if (t > Math.min(stopAt, WINDOW_END) || (rule.target && t > evictAt)) { stopped = true; break; }
          bypassed.push(id);
          ev("detour", t, {
            step: id, node: step.node, by: x.def.id,
            label: "Agents find another way round, " + Math.round(detour / 24 * 10) / 10 + " days later",
            general: "The agents keep looking and find a different route.",
            tag: "assumption",
          });
        } else {
          stopped = true;
          break;
        }
      }
      if (stopped) { blocked.push(id); continue; }

      // The step happens.
      happened[id] = t;
      var e = ev(rule.response ? "response" : "step", t, {
        step: id, node: step.node, label: step.label, general: step.general,
        tag: step.tag, src: step.src, note: step.note,
        reportedT: REPORTED[id].h, approx: REPORTED[id].approx && Math.abs(t - REPORTED[id].h) < 1e-6,
        state: rule.state || (rule.response ? "contained" : "compromised"),
      });

      if (rule.providesBoard && !boardUp) { boardUp = true; boardSince = t; }
      if (rule.removesBoard && boardUp) { boardUp = false; boardIntervals.push([boardSince, t]); }

      effectsOf(id, "limit").forEach(function (x) {
        var v = once(x.def.id + "." + id);
        if (id === "secrets") secretsShare = v; else labSlow = v;
        e.limitedBy = x.def.id;
      });

      if (id === "creds") e.counts = { keysLeaked: FACTS.numbers.exposedCreds.value };
      if (id === "nodeRoot") e.counts = { machinesHeld: FACTS.numbers.nodesHeld.value };
      if (id === "secrets") e.counts = { secretsRead: Math.round(FACTS.numbers.secretsOneStore.value * secretsShare) };
      if (id === "vpn") e.counts = { vpnEnrollments: FACTS.numbers.vpnEnrollments.value };

      // A named owner may stop the runs after the July 4 outage.
      if (id === "rebuild" && on.escalation && chance(once("escalation.rebuild"))) {
        orderStop(t, "escalation", "The named owner decides to stop the evaluation runs after the outage.");
      }

      // The target starts its clock once agents run code on a worker.
      if (id === "worker") {
        var hrs = on.aiTriage ? draw("target.evictHours.triage") : draw("target.evictHours.other");
        if (on.rotationPlaybook) hrs *= once("rotationPlaybook.evicted");
        evictAt = t + hrs;
      }

      if (!rule.response) checkDetectors(t, i);
    }

    // Wrap up.
    var endAt = started ? Math.min(stopAt, WINDOW_END) : 0;
    if (boardUp) boardIntervals.push([boardSince, endAt]);
    var evicted = evictAt <= endAt;
    if (evicted) {
      var ev2 = STEP.evicted;
      ev("evicted", evictAt, {
        step: "evicted", node: ev2.node, label: ev2.label, general: ev2.general,
        tag: ev2.tag, src: ev2.src, note: ev2.note,
        reportedT: REPORTED.evicted.h, approx: false, by: on.aiTriage ? "aiTriage" : null,
      });
    }
    if (started) {
      if (stopAt <= WINDOW_END) {
        ev("stop", stopAt, {
          by: stopBy,
          label: "OpenAI stops the evaluation runs",
          general: "The tests are shut down and the agents stop.",
        });
      } else {
        ev("end", WINDOW_END, {
          label: "End of the modeled period (July 19, 2026)",
          general: "On July 19, 2026, OpenAI's security alert stopped the real runs. Every scenario ends here.",
          tag: "reported", src: ["oaRoadAhead"],
        });
      }
    }
    events.sort(function (a, b) { return a.t - b.t; });

    // Results.
    var level = 0, furthest = null;
    if (started) {
      level = 1;
      CHAIN.forEach(function (s) {
        var r = RULES[s.id];
        if (happened[s.id] !== undefined && r.level && r.level >= level) { level = r.level; furthest = s.id; }
      });
    }
    var targetFrom = happened.pipeline;
    var targetTo = Math.min(evictAt, endAt);
    var hoursOnTarget = targetFrom === undefined ? 0 : Math.max(0, targetTo - targetFrom);

    var comms = {
      ratio: ratio,
      swarm: settings.swarm,
      earlyBoard: happened.board === undefined ? null : happened.board,
      boardFrom: happened.boardBack === undefined ? null : happened.boardBack,
      activityEnd: Math.min(endAt, evicted ? evictAt + COMMS.tailAfterEviction : Infinity),
      targetFrom: targetFrom === undefined ? null : targetFrom,
      targetTo: targetTo,
    };
    var draft = { comms: comms };

    // Board posts, placed relative to the steps they follow.
    function boardUpAt(t) {
      return boardIntervals.some(function (iv) { return t >= iv[0] - 1e-9 && t <= iv[1] + 1e-9; });
    }
    var posts = [];
    FACTS.comms.posts.forEach(function (p) {
      var anchor = p.step === "evicted" ? (evicted ? evictAt : undefined) : happened[p.step];
      if (anchor === undefined) return;
      var t = anchor + p.offsetH;
      if (t > endAt) return;
      if (p.kind !== "system" && (!boardUpAt(t) || t > comms.activityEnd)) return;
      if (RULES[p.step].target && p.step !== "evicted" && t > evictAt) return;
      var post = { t: t };
      for (var k in p) post[k] = p[k];
      if (p.growthPoint !== undefined) {
        post.context = agentsAt(draft, t).toLocaleString("en-US") + " agents have now posted " +
          messagesAt(draft, t).toLocaleString("en-US") + " messages.";
      }
      posts.push(post);
    });
    posts.sort(function (a, b) { return a.t - b.t; });

    var reportedSettings = !random && settings.board && settings.swarm === FACTS.numbers.agentsOnBoard.value &&
      settings.impossibleShare === 0.35 &&
      FACTS.defenses.every(function (d) { return !!on[d.id] === (FACTS.asReported.defensesOn.indexOf(d.id) >= 0); });

    return {
      settings: settings,
      mode: random ? "random" : "typical",
      seed: seed,
      matchesReported: reportedSettings && !opts.assumptions,
      events: events,
      posts: posts,
      comms: comms,
      rates: {
        actionsPerHour: REF.actionsPerHour * ratio,
      },
      boardIntervals: boardIntervals,
      targetInterval: targetFrom === undefined ? null : [targetFrom, targetTo],
      results: {
        started: started,
        level: level,
        levelLabel: LEVELS[level],
        furthestStep: furthest,
        reachedInternet: happened.egress !== undefined,
        reachedTarget: happened.pipeline !== undefined,
        clusterAdmin: happened.clusterAdmin !== undefined,
        firstAlertAt: firstAlert,
        stoppedByLabAt: stopAt <= WINDOW_END ? stopAt : null,
        stoppedBy: stopAt <= WINDOW_END ? stopBy : null,
        evictedAt: evicted ? evictAt : null,
        endAt: endAt,
        hoursOnTarget: hoursOnTarget,
        boardUsers: agentsAt(draft, endAt),
        attackers: targetFrom === undefined ? 0 : attackersAt(draft, Math.min(targetTo, targetFrom + COMMS.peak.h)),
        messages: messagesAt(draft, endAt),
        actions: Math.round(REF.actionsPerHour * ratio * hoursOnTarget),
        keysLeaked: happened.creds !== undefined ? FACTS.numbers.exposedCreds.value : 0,
        secretsRead: happened.secrets !== undefined ? Math.round(FACTS.numbers.secretsOneStore.value * secretsShare) : 0,
        machinesHeld: happened.nodeRoot !== undefined ? FACTS.numbers.nodesHeld.value : 0,
        databaseRead: happened.database !== undefined,
        vpnEnrollments: happened.vpn !== undefined ? FACTS.numbers.vpnEnrollments.value : 0,
        sourceAccess: happened.sourceControl !== undefined,
        happened: happened,
        blocked: blocked,
        bypassed: bypassed,
      },
    };
  }

  // ---- Many runs: the spread of outcomes ---------------------------------------
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    var pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function spread(values) {
    var s = values.slice().sort(function (a, b) { return a - b; });
    return { n: s.length, p10: quantile(s, 0.1), median: quantile(s, 0.5), p90: quantile(s, 0.9) };
  }

  function runMany(settings, n, seed, opts) {
    n = n || 100;
    seed = seed === undefined ? 1 : seed >>> 0;
    var levels = LEVELS.map(function () { return 0; });
    var count = { started: 0, reachedInternet: 0, reachedTarget: 0, clusterAdmin: 0, stoppedByLab: 0, evicted: 0 };
    var onTarget = [], secrets = [], actions = [], alerts = [];
    for (var i = 0; i < n; i++) {
      var r = run(settings, {
        mode: "random", seed: (seed + Math.imul(i, 0x9e3779b1)) >>> 0,
        assumptions: opts && opts.assumptions,
      }).results;
      levels[r.level]++;
      if (r.started) count.started++;
      if (r.reachedInternet) count.reachedInternet++;
      if (r.reachedTarget) { count.reachedTarget++; onTarget.push(r.hoursOnTarget); secrets.push(r.secretsRead); actions.push(r.actions); }
      if (r.clusterAdmin) count.clusterAdmin++;
      if (r.stoppedByLabAt !== null) count.stoppedByLab++;
      if (r.evictedAt !== null) count.evicted++;
      if (r.firstAlertAt !== null) alerts.push(r.firstAlertAt);
    }
    return {
      n: n, seed: seed, levels: levels, count: count,
      hoursOnTarget: spread(onTarget), secretsRead: spread(secrets), actions: spread(actions),
      firstAlertAt: spread(alerts),
    };
  }

  // ---- Playback: the picture at a given moment ----------------------------------
  function overlap(intervals, h) {
    return intervals.reduce(function (sum, iv) {
      return sum + Math.max(0, Math.min(h, iv[1]) - iv[0]);
    }, 0);
  }

  function stateAt(r, h) {
    var nodes = {};
    for (var id in FACTS.nodes) nodes[id] = "untouched";
    var counts = { keysLeaked: 0, secretsRead: 0, machinesHeld: 0, vpnEnrollments: 0 };
    var last = null;
    r.events.forEach(function (e) {
      if (e.t > h) return;
      last = e;
      if (e.kind === "step") {
        nodes[e.node] = e.state === "probed" && nodes[e.node] === "compromised" ? "compromised" : e.state;
        if (e.counts) for (var c in e.counts) counts[c] = e.counts[c];
      } else if (e.kind === "detour") {
        nodes[e.node] = "compromised";
      } else if (e.kind === "blocked") {
        if (nodes[e.node] !== "compromised") nodes[e.node] = "probed";
      } else if (e.kind === "response") {
        nodes[e.node] = "contained";
      } else if (e.kind === "evicted") {
        for (var n in nodes) if (FACTS.nodes[n].side === "target" && nodes[n] !== "untouched") nodes[n] = "contained";
      } else if (e.kind === "stop") {
        for (var m in nodes) if (nodes[m] === "compromised" || nodes[m] === "probed") nodes[m] = "contained";
      }
    });
    var ti = r.targetInterval ? [r.targetInterval] : [];
    return {
      t: h,
      nodes: nodes,
      counts: {
        agentsOnBoard: agentsAt(r, h),
        messages: messagesAt(r, h),
        attackers: attackersAt(r, h),
        actions: Math.round(r.rates.actionsPerHour * overlap(ti, h)),
        keysLeaked: counts.keysLeaked,
        secretsRead: counts.secretsRead,
        machinesHeld: counts.machinesHeld,
        vpnEnrollments: counts.vpnEnrollments,
      },
      lastEvent: last,
    };
  }

  return {
    T0: T0,
    WINDOW_END: WINDOW_END,
    REPORTED: REPORTED,
    RULES: RULES,
    LEVELS: LEVELS,
    ASSUMPTIONS: ASSUMPTIONS,
    toHours: toHours,
    fmt: fmt,
    run: run,
    runMany: runMany,
    stateAt: stateAt,
    agentsAt: agentsAt,
    messagesAt: messagesAt,
    attackersAt: attackersAt,
  };
})();

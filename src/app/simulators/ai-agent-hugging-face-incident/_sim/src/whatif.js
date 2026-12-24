// What if: change the defenses or the agents and replay. Uses ENGINE and window.SIM.
"use strict";
(function () {
  var S = SIM.S, el = SIM.el, button = SIM.button, num = SIM.num, pane = document.getElementById("paneWhatif");
  var settings = SCENARIOS.settings(), preset = "asReported", edits = {}, random = false, seed = 1, back = null, many = null, baseline = null, timer = 0;
  var MAIN = ["airGap", "repoIsolation", "cotMonitor", "allowStop", "escalation", "safeIngest", "secretScanning", "leastPrivilege"];
  function clone(s) { var d = {}; for (var k in s.defenses) d[k] = s.defenses[k]; return { swarm: s.swarm, impossibleShare: s.impossibleShare, board: s.board, defenses: d }; }
  function opts() {
    var o = {};
    if (Object.keys(edits).length) o.assumptions = edits;
    if (random) { o.mode = "random"; o.seed = seed; }
    return o;
  }
  function same(a, b) { return JSON.stringify([a.swarm, a.impossibleShare, a.board, a.defenses]) === JSON.stringify([b.swarm, b.impossibleShare, b.board, b.defenses]); }

  function outcome(r) {
    if (!r.started) return "No agent goes looking for a way around the test. Nothing happens.";
    var stop = r.stoppedByLabAt !== null ? ENGINE.fmt(r.stoppedByLabAt, false) : null;
    if (stop && !r.reachedTarget) return "OpenAI stops the tests around " + stop + ". Hugging Face is never touched.";
    if (stop) return "The agents get into Hugging Face, and OpenAI stops the tests around " + stop + ".";
    if (r.clusterAdmin) return "The agents still take over Hugging Face's main clusters" + (r.evictedAt !== null ? ", until they're cut off around " + ENGINE.fmt(r.evictedAt, false) + "." : ".");
    if (r.reachedTarget) return "The agents get into Hugging Face but never control its main clusters.";
    if (r.reachedInternet) return "The agents reach the internet but never get into Hugging Face.";
    return "The agents never leave OpenAI's systems.";
  }

  function rerun(replay) {
    var run = ENGINE.run(settings, opts());
    S.stopAt = Infinity;
    SIM.setRun(run);
    many = null;
    clearTimeout(timer);
    timer = setTimeout(function () { // after the click has been drawn
      var o = { assumptions: Object.keys(edits).length ? edits : undefined };
      many = ENGINE.runMany(settings, 100, 1, o);
      baseline = ENGINE.runMany(SIM.REAL.settings, 100, 1, o);
      paintRuns();
    }, 30);
    if (replay) SIM.seek(startSec(run)); else SIM.apply(false);
    paint();
    if (replay) SIM.play();
  }
  // Start a replay a little before this run first differs from what happened.
  function startSec(run) {
    var real = SIM.REAL.events.filter(function (e) { return e.kind === "step" || e.kind === "response"; });
    for (var i = 0; i < real.length; i++) {
      var e = run.events.filter(function (x) { return x.kind !== "info"; })[i];
      if (!e || e.step !== real[i].step || Math.abs(e.t - real[i].t) > 1 || e.kind !== real[i].kind) return Math.max(0, SIM.secAt(i ? real[i - 1].t : 0) - 0.5);
    }
    return 0;
  }

  var runsBox = null;
  function paintRuns() {
    if (!runsBox || !many) return;
    runsBox.textContent = "";
    var lv = many.levels, groups = [["", lv[0] + lv[1] + lv[2], "Stayed inside OpenAI"], ["net", lv[3] + lv[4], "Got outside, not into Hugging Face"], ["in", lv[5] + lv[6], "Got into Hugging Face"], ["admin", lv[7], "Controlled its clusters"]];
    var grid = el("div", "runs", null, runsBox), key = el("div", "runkey", null, runsBox);
    grid.setAttribute("aria-hidden", "true");
    groups.forEach(function (g) {
      for (var i = 0; i < g[1]; i++) el("i", g[0], null, grid);
      var k = el("span", null, null, key), b = el("b", null, null, k);
      b.style.background = { "": "#2a4459", net: "#dcae5c", in: "#b8452a", admin: "#ff7650" }[g[0]];
      k.appendChild(document.createTextNode(g[2] + ": " + g[1]));
    });
    el("p", "note", "With nothing changed, agents get into Hugging Face in " + baseline.count.reachedTarget + " of 100.", runsBox);
  }

  function field(label, value, min, max, step, show, parent, fn) {
    var f = el("label", "field", null, parent), t = el("span", null, null, f);
    el("span", null, label, t);
    var out = el("output", null, show(value), t), r = el("input", null, null, f);
    r.type = "range"; r.min = min; r.max = max; r.step = step; r.value = value;
    r.addEventListener("input", function () { out.textContent = show(+r.value); });
    r.addEventListener("change", function () { fn(+r.value); });
  }
  function custom() { preset = "custom"; SCENARIOS.forEach(function (s) { if (same(s.settings, settings)) preset = s.id; }); }

  function paint() {
    var y = document.getElementById("panel").scrollTop, active = document.activeElement && document.activeElement.id;
    pane.textContent = "";
    var tech = SIM.tech(), r = S.mode === "whatif" ? S.run.results : ENGINE.run(settings, opts()).results;
    if (back !== null) button("btn", "Back to the story", el("div", "nav", null, pane), function () { var c = back; back = null; S.chapter = c; SIM.setMode("story"); SIM.goChapter(c + 1, true); });
    if (back !== null) pane.firstChild.style.margin = "0 0 18px";
    el("p", "when", r.started && same(settings, SIM.REAL.settings) && !random && !Object.keys(edits).length ? "Nothing changed yet" : "The model's estimate", pane);
    var h = el("h2", "outcome", outcome(r), pane); h.setAttribute("aria-live", "polite");
    var ul = el("ol", "ladder", null, pane);
    [["Agents share a message board", r.happened.board !== undefined], ["Reach the internet", r.reachedInternet], ["Get into Hugging Face", r.reachedTarget],
      [tech ? "Node root on worker machines" : "Control its machines", r.happened.nodeRoot !== undefined], [tech ? "Cluster admin" : "Control its main clusters", r.clusterAdmin]].forEach(function (x) {
      var li = el("li", x[1] ? "hit" : "", null, ul); el("span", null, x[0], li); el("small", null, x[1] ? "happens" : "doesn't happen", li);
    });
    button("btn main", "Replay it on the model", el("div", "nav", null, pane), function () { SIM.seek(0); SIM.play(); });

    el("h3", null, "Change something", pane);
    var sel = el("select", null, null, pane); sel.id = "wiPreset"; sel.setAttribute("aria-label", "Ready-made scenarios");
    SCENARIOS.forEach(function (s) { var o = el("option", null, s.name, sel); o.value = s.id; });
    if (preset === "custom") { var o = el("option", null, "Your own mix", sel); o.value = "custom"; }
    sel.value = preset;
    sel.addEventListener("change", function () { if (sel.value !== "custom") loadPreset(sel.value, true); });
    [["lab", "At OpenAI"], ["target", "At Hugging Face"]].forEach(function (side) {
      el("h3", null, side[1], pane);
      FACTS.defenses.forEach(function (d) {
        var on = !!settings.defenses[d.id];
        if (d.side !== side[0] || (!tech && !on && MAIN.indexOf(d.id) < 0)) return;
        var l = el("label", "sw", null, pane), c = el("input", null, null, l), t = el("span", null, tech ? d.label : STORY.defenseNames[d.id], l);
        c.type = "checkbox"; c.checked = on; c.id = "def-" + d.id;
        c.setAttribute("role", "switch");
        if (d.id === "aiTriage") el("small", null, "In place in the real incident", t);
        else if (!tech) el("small", null, d.general, t);
        else el("small", null, d.affects.map(function (a) { return { prevent: "Blocks", deter: "Reduces", detect: "Can detect", limit: "Limits", respond: "Speeds the response at" }[a.effect] + ": " +
          FACTS.chain.find(function (s) { return s.id === a.step; }).label + " (" + (a.tag === "expert" ? "expert-cited" : a.tag) + ")"; }).join(". "), t);
        c.addEventListener("change", function () { settings.defenses[d.id] = c.checked; custom(); rerun(true); });
      });
    });

    el("h3", null, "The agents", pane);
    field("How many agents", Math.log2(settings.swarm), 0, Math.log2(2400), 0.01, function (v) { return num(Math.pow(2, v)); }, pane, function (v) { settings.swarm = Math.round(Math.pow(2, v)); custom(); rerun(true); });
    var bl = el("label", "sw", null, pane), bc = el("input", null, null, bl); bc.type = "checkbox"; bc.id = "wiBoard"; bc.checked = settings.board; bc.setAttribute("role", "switch");
    el("span", null, "They can leave each other messages", bl);
    bc.addEventListener("change", function () { settings.board = bc.checked; custom(); rerun(true); });
    if (tech) field("Share of impossible tasks", settings.impossibleShare, 0, 0.8, 0.05, function (v) { return Math.round(v * 100) + "%"; }, pane, function (v) { settings.impossibleShare = v; custom(); rerun(true); });

    el("h3", null, "The same settings, 100 times", pane);
    el("p", "note", "Luck and guesswork matter, so the model runs your settings 100 times with its estimates varied. Each square is one run.", pane);
    runsBox = el("div", null, null, pane); paintRuns();

    if (tech) {
      el("h3", null, "This run against what happened", pane);
      var tb = el("table", null, null, pane), hd = el("tr", null, null, el("thead", null, null, tb)), bd = el("tbody", null, null, tb), R = SIM.REAL.results;
      ["", "This run", "Reported"].forEach(function (x, i) { el("th", i ? "n" : "", x, hd); });
      [["Hours inside Hugging Face", Math.round(r.hoursOnTarget), Math.round(R.hoursOnTarget)], ["Agents in the attack", r.attackers, R.attackers], ["Actions on target", r.actions, R.actions],
        ["Stored keys read", r.secretsRead, R.secretsRead], ["Machines held", r.machinesHeld, R.machinesHeld], ["Messages and files", r.messages, R.messages]].forEach(function (x) {
        var tr = el("tr", null, null, bd); el("th", null, x[0], tr); el("td", "n", num(x[1]), tr); el("td", "n", num(x[2]), tr);
      });
      el("p", "note", "Hours inside are counted from the dataset breakthrough at 04:40 on July 11, 2026, so the reported figure is shorter than the full intrusion.", pane);
      var rl = el("label", "sw", null, pane), rc = el("input", null, null, rl); rc.type = "checkbox"; rc.id = "wiRandom"; rc.checked = random; rc.setAttribute("role", "switch");
      var rt = el("span", null, "Draw one random run", rl); el("small", null, random ? "Run " + seed : "Otherwise every estimate takes its most likely value", rt);
      rc.addEventListener("change", function () { random = rc.checked; rerun(true); });
      if (random) button("btn", "Draw another", pane, function () { seed++; rerun(true); });

      var dt = el("details", null, null, pane); dt.open = !!paint.open; dt.addEventListener("toggle", function () { paint.open = dt.open; });
      el("summary", null, "The model's estimates", dt);
      el("p", "note", "Nobody can know these numbers. Move one to see how much the result depends on it. The slider covers the range the model draws from.", dt);
      Object.keys(ENGINE.ASSUMPTIONS).forEach(function (k) {
        var a = ENGINE.ASSUMPTIONS[k], def = k.split(".")[0];
        if (settings.defenses[def] === false) return;
        if (k === "escalation.labActs" && !settings.defenses.escalation) return;
        if (a.hi <= a.lo) return;
        var v = edits[k] ? edits[k].mid : a.mid, fmt = a.unit === "prob" || a.unit === "share" || (a.unit === "factor" && a.hi <= 1) ? function (x) { return (x * 100 < 2 ? (x * 100).toFixed(1) : Math.round(x * 100)) + "%"; } : a.unit === "hours" ? function (x) { return Math.round(x) + " h"; } : function (x) { return (+x).toFixed(x < 10 ? 2 : 0); };
        field(a.label, v, a.lo, a.hi, (a.hi - a.lo) / 200, fmt, dt, function (x) { edits[k] = { mid: x }; rerun(false); });
      });
      if (Object.keys(edits).length) button("btn", "Reset estimates", el("div", "nav", null, dt), function () { edits = {}; rerun(false); });
    }
    document.getElementById("panel").scrollTop = y;
    if (active && document.getElementById(active) && pane.contains(document.getElementById(active))) document.getElementById(active).focus({ preventScroll: true });
  }
  function loadPreset(id, replay) { preset = id; settings = clone(SCENARIOS.byId(id).settings); random = false; edits = {}; rerun(replay); }

  SIM.whatif = {
    paint: paint, preset: function (id) { loadPreset(id, false); },
    enter: function () { if (S.run === SIM.REAL) rerun(false); else paint(); SIM.seek(SIM.total()); },
    fromStory: function (defs, chapter) {
      settings = SCENARIOS.settings(); defs.forEach(function (d) { settings.defenses[d] = true; });
      random = false; edits = {}; custom();
      SIM.setMode("whatif"); back = chapter; rerun(true);
      document.getElementById("panel").scrollTop = 0;
    },
  };
})();

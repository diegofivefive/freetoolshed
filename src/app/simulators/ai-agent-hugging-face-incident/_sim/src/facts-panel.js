// Facts tab: the real incident's timeline (tied to the playback and to the current
// run), key reported numbers, where sources disagree, how to read the tags, and
// every source with how often the simulator cites it.
// Uses window.SIM from ui.js. Content comes from FACTS (facts.js) only.
"use strict";
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function h(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function num(n) { return Math.round(n).toLocaleString("en-US"); }
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
    "September", "October", "November", "December"];
  function dateLabel(d) { // "2026-05-12" -> "May 12"; "2026-05" -> "May"
    var p = d.split("-").map(Number);
    var m = MONTHS[p[1] - 1];
    return p.length < 3 ? m : m.slice(0, 3) + " " + p[2];
  }
  function links(ids, parent) { // source names as links, shown in both views
    if (!ids || !ids.length) return;
    var wrap = h("span", "srcs", null, parent);
    ids.forEach(function (id, i) {
      var s = FACTS.sources[id];
      if (!s) return;
      if (i) wrap.appendChild(document.createTextNode(" · "));
      var a = h("a", null, s.publisher, wrap);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.title = s.title + " (" + dateLabel(s.date) + ")";
    });
  }
  function chip(tag, parent) {
    h("span", "chip detailed-only " + tag, tag === "expert" ? "expert-cited" : tag, parent);
  }

  // ---- Real timeline -----------------------------------------------------------------------
  // When an entry falls inside the replay (May 7 to July 19), clicking it moves the
  // playback there; entries the clock has passed are marked.
  function realHours(e) {
    if (e.step === "labStop") return ENGINE.WINDOW_END;
    if (e.step && ENGINE.REPORTED[e.step]) return ENGINE.REPORTED[e.step].h;
    if (e.date.split("-").length < 3) return null; // month only: no exact point
    return ENGINE.toHours(e.date).h;
  }
  var tlItems = [];
  var tl = $("factTimeline");
  FACTS.timeline.forEach(function (e) {
    var t = realHours(e);
    var inReplay = t !== null && t >= 0 && t <= ENGINE.WINDOW_END + 1e-6;
    var div = h("div", "tl" + (inReplay ? " in" : ""), null, tl);
    h("div", "when", dateLabel(e.date), div);
    var body = h("div", "body", null, div);
    var txt = h("div", "txt", e.label + " ", body);
    chip(e.tag, txt);
    var run = h("div", "inrun", null, body);
    var more = h("div", "more", null, body);
    if (e.note) h("span", "detailed-only", e.note, more);
    links(e.src, more);
    if (inReplay) {
      div.title = "Show this moment in the replay";
      div.addEventListener("click", function (ev) {
        if (ev.target.tagName === "A") return;
        window.SIM.pause();
        window.SIM.seek(t);
      });
    }
    tlItems.push({ e: e, t: inReplay ? t : null, el: div, run: run });
  });

  // What happened to each entry's step in the current run.
  function days(d) {
    var n = Math.round(Math.abs(d) / 24);
    if (n === 0) return "the same day";
    return n + (n === 1 ? " day " : " days ") + (d < 0 ? "earlier" : "later");
  }
  var STEP = {};
  FACTS.chain.forEach(function (s) { STEP[s.id] = s; });
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  // The first blocked step this one depends on, directly or through other steps.
  function blockedBefore(step, r) {
    var rule = ENGINE.RULES[step];
    if (!rule) return null;
    for (var i = 0; i < rule.needs.length; i++) {
      var n = rule.needs[i];
      if (r.blocked.indexOf(n) >= 0) return n;
      var deeper = blockedBefore(n, r);
      if (deeper) return deeper;
    }
    return null;
  }
  function inRun(e, run) {
    var r = run.results, real = realHours(e);
    var stoppedFirst = r.stoppedByLabAt !== null && real > r.stoppedByLabAt;
    if (e.step === "labStop") {
      if (r.stoppedByLabAt !== null) return ["better", "The lab stopped the runs on " + ENGINE.fmt(r.stoppedByLabAt, false) + ", " + days(r.stoppedByLabAt - real) + "."];
      return ["", "No earlier stop: the runs went on to July 19."];
    }
    if (e.step === "evicted") {
      if (r.evictedAt !== null) return ["", "Cut off on " + ENGINE.fmt(r.evictedAt, false) + ", " + days(r.evictedAt - real) + "."];
      if (r.reachedTarget) return ["worse", "Not cut off before July 19."];
      return ["better", "Never needed: the agents didn't get into Hugging Face."];
    }
    var at = r.happened[e.step];
    if (at !== undefined && at !== null) {
      var d = days(at - real);
      return [at < real - 24 ? "worse" : "", d === "the same day" ? "Happened on the same day." :
        "Happened on " + ENGINE.fmt(at, false) + ", " + d + "."];
    }
    if (r.blocked.indexOf(e.step) >= 0) return ["better", "Blocked by a defense."];
    if (stoppedFirst) return ["better", "Didn't happen: the lab had already stopped the runs."];
    var cause = blockedBefore(e.step, r);
    if (cause) return ["better", "Didn't happen: an earlier step was blocked (" + lower(STEP[cause].label) + ")."];
    if (!r.started) return ["better", "Didn't happen: no agent went looking for shortcuts."];
    return ["better", "Didn't happen."];
  }
  function onRun(run) {
    var same = run.matchesReported;
    $("factRunNote").textContent = same ?
      "The current run matches what happened, so the replay shows these events at their real times. Pick another scenario to see each one compared." :
      "Under each event: what happened to it in the current run (" + $("scenarioName").textContent + ").";
    tlItems.forEach(function (it) {
      it.run.textContent = "";
      it.run.className = "inrun";
      if (same || !it.e.step) return;
      var res = inRun(it.e, run);
      it.run.className = "inrun " + res[0];
      h("b", null, "This run: ", it.run);
      it.run.appendChild(document.createTextNode(res[1]));
    });
  }

  var lastPast = -1;
  function onTime(t) {
    var past = 0;
    tlItems.forEach(function (it) { if (it.t !== null && it.t <= t + 1e-6) past++; });
    if (past === lastPast) return;
    lastPast = past;
    var k = 0;
    tlItems.forEach(function (it) {
      if (it.t === null) return;
      k++;
      it.el.classList.toggle("past", k <= past);
      it.el.classList.toggle("now", k === past);
    });
  }

  // ---- Key numbers ----------------------------------------------------------------------------
  function showValue(key, n) {
    var v = n.value;
    if (Array.isArray(v)) return Math.round(v[0] * 100) + "–" + Math.round(v[1] * 100) + "%";
    if (n.of) return num(v) + " of " + num(n.of);
    if (key === "apiCostUsd") return "$" + num(v);
    return num(v);
  }
  var numsEl = $("factNumbers");
  Object.keys(FACTS.numbers).forEach(function (key) {
    var n = FACTS.numbers[key];
    var row = h("div", "fnum", null, numsEl);
    var top = h("div", "top", null, row);
    h("span", null, n.label, top);
    h("b", null, showValue(key, n), top);
    var more = h("div", "more", null, row);
    if (n.note) h("span", "detailed-only", n.note + " ", more);
    links(n.src, more);
  });

  // ---- Where sources disagree (Detailed) ---------------------------------------------------
  var cf = $("factConflicts");
  FACTS.conflicts.forEach(function (c) {
    var d = h("div", "conflict", null, cf);
    h("div", "topic", c.topic, d);
    var ul = h("ul", null, null, d);
    c.versions.forEach(function (v) {
      var li = h("li", null, v.text + " — ", ul);
      links(v.src, li);
    });
  });

  // ---- Sources ---------------------------------------------------------------------------------
  // Count every place the simulator cites a source: facts, posts, defenses, estimates.
  var cites = {};
  (function walk(o, seen) {
    if (!o || typeof o !== "object" || seen.indexOf(o) >= 0) return;
    seen.push(o);
    if (Array.isArray(o.src)) o.src.forEach(function (id) { cites[id] = (cites[id] || 0) + 1; });
    for (var k in o) if (k !== "sources") walk(o[k], seen);
  })({ facts: FACTS, assumptions: ENGINE.ASSUMPTIONS }, []);

  var GROUPS = [
    ["primary", "From the companies involved and the investigators"],
    ["analysis", "Security analysis"],
    ["news", "News reporting"],
    ["reference", "Reference"],
  ];
  var srcEl = $("factSources");
  GROUPS.forEach(function (g) {
    var ids = Object.keys(FACTS.sources).filter(function (id) { return FACTS.sources[id].type === g[0]; })
      .sort(function (a, b) { return FACTS.sources[a].date < FACTS.sources[b].date ? -1 : 1; });
    if (!ids.length) return;
    h("h3", "sub", g[1], srcEl);
    ids.forEach(function (id) {
      var s = FACTS.sources[id];
      var d = h("div", "src", null, srcEl);
      h("div", "pub", s.publisher + " · " + dateLabel(s.date) + (id === "wikipedia" ? " (as read)" : ""), d);
      var a = h("a", null, s.title, d);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener";
      h("div", "cites detailed-only", "Cited " + (cites[id] || 0) + (cites[id] === 1 ? " time" : " times") + " in the simulator", d);
    });
  });
  $("factAsOf").textContent = "Facts checked " + dateLabel(FACTS.asOf) + ", 2026.";

  window.SIM.onRun(onRun);
  window.SIM.onTime(onTime);
  if (window.SIM.state.run) { onRun(window.SIM.state.run); onTime(window.SIM.state.t); }

  // Exposed for tests in the browser.
  window.SIM.facts = { cites: cites, inRun: inRun };
})();

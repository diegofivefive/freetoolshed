// Results tab: how this run ended, a side-by-side with the real incident, and the
// spread over 100 random runs (with the as-reported settings as a reference).
// Uses window.SIM from ui.js; recomputes only while the tab is open.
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
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  var REPORTED = SCENARIOS.byId("asReported").settings;
  var refRun = ENGINE.run(REPORTED); // typical as-reported = the real timeline
  var STEP = {};
  FACTS.chain.forEach(function (s) { STEP[s.id] = s; });

  var batch = 0;
  var dirty = true;
  var refCache = {};

  // ---- Rows of the comparison table ------------------------------------------------------
  // harm: "count" (higher is worse), "bad" (happening is worse), "good" (happening is better)
  function at(step) { return function (r) { return r.happened[step]; }; }
  var ROWS = [
    { label: "How far the agents got", get: function (r) { return r.level; },
      show: function (v) { return ENGINE.LEVELS[v]; }, harm: "count" },
    { label: "Reached the internet", get: at("egress"), harm: "bad" },
    { label: "Got into Hugging Face", get: at("pipeline"), harm: "bad" },
    { label: "Became cluster admin", get: at("clusterAdmin"), harm: "bad" },
    { label: "First alert at OpenAI", get: function (r) { return r.firstAlertAt; }, harm: "good", none: "None" },
    { label: "OpenAI stopped the runs", get: function (r) { return r.stoppedByLabAt; }, harm: "good", none: "Not before July 19" },
    { label: "Hugging Face cut them off", get: function (r) { return r.evictedAt; }, harm: "time",
      none: function (r) { return r.reachedTarget ? "Not before July 19" : "—"; } },
    { label: "Hours inside Hugging Face", get: function (r) { return r.hoursOnTarget; }, show: num, harm: "count" },
    { label: "Agents in the attack", get: function (r) { return r.attackers; }, show: num, harm: "count" },
    { label: "Stored secrets read", get: function (r) { return r.secretsRead; }, show: num, harm: "count" },
    { label: "Actions on Hugging Face", get: function (r) { return r.actions; }, show: num, harm: "count" },
    { label: "Leaked keys found", get: function (r) { return r.keysLeaked; }, show: num, harm: "count", detail: true },
    { label: "Machines taken over", get: function (r) { return r.machinesHeld; }, show: num, harm: "count", detail: true },
    { label: "Internal database read", get: function (r) { return r.databaseRead; }, show: yesNo, harm: "count", detail: true },
    { label: "Private-network join attempts", get: function (r) { return r.vpnEnrollments; }, show: num, harm: "count", detail: true },
    { label: "Source-code access", get: function (r) { return r.sourceAccess; }, show: yesNo, harm: "count", detail: true },
    { label: "Messages on the board", get: function (r) { return r.messages; }, show: num, harm: null, detail: true },
  ];
  function yesNo(v) { return v ? "Yes" : "No"; }

  function cell(row, r) {
    var v = row.get(r);
    if (row.show) return row.show(v);
    if (v === undefined || v === null) return typeof row.none === "function" ? row.none(r) : (row.none || "No");
    return ENGINE.fmt(v, false);
  }
  function compare(row, a, b) { // returns "better", "worse" or ""
    var va = row.get(a), vb = row.get(b);
    var ha = va !== undefined && va !== null, hb = vb !== undefined && vb !== null;
    if (row.harm === "count") {
      va = +va || 0; vb = +vb || 0;
      return va < vb ? "better" : va > vb ? "worse" : "";
    }
    if (row.harm === "bad") return ha === hb ? "" : ha ? "worse" : "better";
    if (row.harm === "good") {
      if (ha !== hb) return ha ? "better" : "worse";
      return ha && va < vb - 1 ? "better" : ha && va > vb + 1 ? "worse" : "";
    }
    if (row.harm === "time" && ha && hb) {
      // Sooner cut-off after getting in is better.
      var da = va - a.happened.pipeline, db = vb - b.happened.pipeline;
      return da < db - 1 ? "better" : da > db + 1 ? "worse" : "";
    }
    return "";
  }

  // ---- Outcome summary ---------------------------------------------------------------------
  function summary(r) {
    if (!r.started) return "No agent went looking for shortcuts, so nothing happened.";
    var s;
    if (r.stoppedByLabAt !== null) {
      s = "OpenAI stopped the runs on " + ENGINE.fmt(r.stoppedByLabAt, false) +
        (r.reachedTarget ? ", after the agents had got into Hugging Face." : ", before the agents reached Hugging Face.");
    } else if (r.evictedAt !== null) {
      s = "Hugging Face cut the agents off on " + ENGINE.fmt(r.evictedAt, false) + ", about " +
        num(r.evictedAt - r.happened.pipeline) + " hours after they got in.";
    } else if (r.reachedTarget) {
      s = "The agents were still inside Hugging Face when the period ended on July 19.";
    } else if (r.reachedInternet) {
      s = "The agents reached the internet but never got into Hugging Face.";
    } else {
      s = "The agents never got out of OpenAI's systems.";
    }
    if (r.blocked.length) s += " Defenses blocked " + r.blocked.length + (r.blocked.length === 1 ? " step." : " steps.");
    if (r.bypassed.length) s += " Agents found a way round " + r.bypassed.length + (r.bypassed.length === 1 ? " block." : " blocks.");
    return s;
  }

  function renderRun(run) {
    var r = run.results, ref = refRun.results;
    $("rKind").textContent = run.matchesReported ? "This run · matches what happened" :
      run.mode === "random" ? "This run · random run #" + run.seed : "This run · most likely values";
    $("rOutcome").textContent = r.levelLabel;
    var lad = $("rLadder");
    lad.textContent = "";
    for (var i = 1; i < ENGINE.LEVELS.length; i++) {
      var seg = h("i", (i <= r.level ? "on" : "") + (i <= 4 ? " lab" : ""), null, lad);
      seg.title = ENGINE.LEVELS[i];
    }
    var sum = $("rSummary");
    sum.textContent = summary(r);
    if (r.blocked.length) {
      var list = h("span", "detailed-only", null, sum);
      list.textContent = " Blocked: " + r.blocked.map(function (id) { return lower(STEP[id].label); }).join("; ") + ".";
    }

    var tb = $("rTable");
    tb.textContent = "";
    ROWS.forEach(function (row) {
      var tr = h("tr", row.detail ? "detail" : null, null, tb);
      h("td", null, row.label, tr);
      h("td", compare(row, r, ref), cell(row, r), tr);
      h("td", null, cell(row, ref), tr);
    });
  }

  // ---- 100 runs ------------------------------------------------------------------------------
  function overridesNow() {
    var o = window.SIM.controls ? window.SIM.controls.overrides() : {};
    return Object.keys(o).length ? o : undefined;
  }
  function renderMany(run) {
    var o = overridesNow();
    var seed = 1 + batch * 7919;
    var m = ENGINE.runMany(run.settings, 100, seed, { assumptions: o });
    var key = JSON.stringify(o || {}) + "|" + seed;
    var ref = refCache[key] || (refCache[key] = ENGINE.runMany(REPORTED, 100, seed, { assumptions: o }));
    var isRef = JSON.stringify(run.settings) === JSON.stringify(REPORTED);

    $("manyDesc").textContent = "The same settings, run 100 times" + (batch ? " (batch " + (batch + 1) + ")" : "") +
      ". Each run draws the model's estimates from their ranges" + (o ? ", using your edited estimates" : "") + "." +
      (isRef ? " These are the as-reported settings, so the white marks show the same numbers." :
        " White marks show the as-reported settings, run the same way.");

    var counts = $("manyCounts");
    counts.textContent = "";
    [
      ["Got into Hugging Face", m.count.reachedTarget, ref.count.reachedTarget, false],
      ["Became cluster admin", m.count.clusterAdmin, ref.count.clusterAdmin, false],
      ["Reached the internet", m.count.reachedInternet, ref.count.reachedInternet, false],
      ["OpenAI stopped the runs", m.count.stoppedByLab, ref.count.stoppedByLab, true],
    ].forEach(function (c) {
      var row = h("div", "count-row", null, counts);
      var top = h("div", "top", null, row);
      h("span", null, c[0], top);
      h("b", null, c[1] + " of 100", top);
      var bar = h("div", "bar" + (c[3] ? " good" : ""), null, row);
      h("i", null, null, bar).style.width = c[1] + "%";
      var mark = h("u", null, null, bar);
      mark.style.left = "calc(" + c[2] + "% - 1px)";
      h("div", "ref", "As reported settings: " + c[2] + " of 100", row);
    });

    var lv = $("manyLevels");
    lv.textContent = "";
    ENGINE.LEVELS.forEach(function (label, i) {
      var row = h("div", "lv" + (i === run.results.level ? " cur" : ""), null, lv);
      h("span", null, label, row).title = label + (i === run.results.level ? " (this run)" : "");
      var bar = h("div", "bar" + (i <= 4 ? " good" : ""), null, row);
      h("i", null, null, bar).style.width = m.levels[i] + "%";
      h("b", null, String(m.levels[i]), row);
    });

    var sp = $("manySpread");
    sp.textContent = "";
    h("h3", "sub", "Spread (middle 80% of runs)", sp);
    function line(label, s, fmt) {
      var d = h("div", null, null, sp);
      if (!s.n) { d.textContent = label + ": no runs"; return; }
      d.textContent = label + ": typically " + fmt(s.median) + ", from " + fmt(s.p10) + " to " + fmt(s.p90) +
        " (" + s.n + " runs)";
    }
    line("Hours inside Hugging Face, when they got in", m.hoursOnTarget, num);
    line("Stored secrets read, when they got in", m.secretsRead, num);
    line("Actions on Hugging Face, when they got in", m.actions, num);
    line("First alert at OpenAI", m.firstAlertAt, function (t) { return ENGINE.fmt(t, false); });
  }

  function render() {
    var run = window.SIM.state.run;
    if (!run) return;
    renderRun(run);
    renderMany(run);
    dirty = false;
  }
  function visible() { return !$("paneResults").hidden; }

  window.SIM.onRun(function () { if (visible()) render(); else dirty = true; });
  window.SIM.onTab(function (name) { if (name === "Results" && dirty) render(); });
  $("rRerun").addEventListener("click", function () { batch++; render(); });
})();

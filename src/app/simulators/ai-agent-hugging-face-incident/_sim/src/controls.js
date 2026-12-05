// Controls: scenario presets, agents, defenses, run mode and (Detailed view) the
// model's estimate ranges. Any change re-runs the engine and keeps the playback
// at the same moment. Uses window.SIM from ui.js.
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
  function srcLinks(ids, parent) {
    if (!ids || !ids.length) return;
    var wrap = h("span", null, " ", parent);
    ids.forEach(function (id, i) {
      var s = FACTS.sources[id];
      if (!s) return;
      if (i) wrap.appendChild(document.createTextNode(" · "));
      var a = h("a", null, s.publisher, wrap);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.title = s.title;
    });
  }
  function tagChip(tag, parent) {
    if (!tag) return;
    var c = h("span", "chip " + tag, tag === "expert" ? "expert-cited" : tag, parent);
    c.style.marginLeft = "5px";
  }

  var REPORTED_SHARE = 0.35;
  var SWARM_MAX = 2400;
  var overrides = {}; // estimate key → { lo, mid, hi }, only where changed
  var seed = 1;
  var UNIT = { prob: "%", share: "%", factor: "×", hours: "hours", exponent: "" };

  // ---- Presets ------------------------------------------------------------------------
  var presetSel = $("preset");
  SCENARIOS.forEach(function (sc) { h("option", null, sc.name, presetSel).value = sc.id; });
  h("option", null, "Custom", presetSel).value = "custom";

  // ---- Agents ---------------------------------------------------------------------------
  function niceSwarm(v) {
    if (v < 20) return Math.max(1, Math.round(v));
    if (v < 200) return Math.round(v / 5) * 5;
    if (v < 1000) return Math.round(v / 10) * 10;
    return Math.round(v / 50) * 50;
  }
  function swarmFromPos(p) { return niceSwarm(Math.pow(SWARM_MAX, p / 100)); }
  function posFromSwarm(v) { return 100 * Math.log(Math.max(1, v)) / Math.log(SWARM_MAX); }
  $("swarm").step = "0.1";

  // ---- Defenses -------------------------------------------------------------------------
  var VERB = {
    prevent: "Blocks", deter: "Discourages", detect: "Can raise an alert from",
    limit: "Limits", respond: "Speeds up the response to",
  };
  var STEP = {};
  FACTS.chain.forEach(function (s) { STEP[s.id] = s; });
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  var claimed = {}; // estimate keys shown under a defense
  var asmInputs = {}; // key → { lo, mid, hi } input elements
  var defBoxes = {};

  FACTS.defenses.forEach(function (d) {
    var wrap = h("div", "def", null, $(d.side === "lab" ? "defLab" : "defTarget"));
    var lab = h("label", "check", null, wrap);
    var box = h("input", null, null, lab);
    box.type = "checkbox";
    box.id = "def-" + d.id;
    defBoxes[d.id] = box;
    var txt = h("span", null, null, lab);
    h("span", null, d.label, txt);
    h("span", "hint", d.general, txt);

    var det = h("div", "detailed-only", null, wrap);
    d.affects.forEach(function (a) {
      var eff = h("div", "eff", null, det);
      h("span", "what", VERB[a.effect] + ": ", eff);
      eff.appendChild(document.createTextNode(lower(STEP[a.step].label) + "."));
      tagChip(a.tag, eff);
      if (a.note) h("div", null, a.note, eff).style.color = "var(--muted)";
      srcLinks(a.src, eff);
    });
    var keys = Object.keys(ENGINE.ASSUMPTIONS).filter(function (k) {
      return k.indexOf(d.id + ".") === 0 || (d.id === "aiTriage" && k === "target.evictHours.triage");
    });
    keys.forEach(function (k) { claimed[k] = true; asmRow(k, det); });
    box.addEventListener("change", function () { wrap.classList.toggle("on", box.checked); apply(); });
  });

  // ---- Estimate ranges (Detailed view) ----------------------------------------------------
  function toShow(v, unit) {
    if (unit === "prob" || unit === "share") return Math.round(v * 1000) / 10;
    if (unit === "hours") return Math.round(v * 10) / 10;
    return Math.round(v * 1000) / 1000;
  }
  function fromShow(v, unit) { return unit === "prob" || unit === "share" ? v / 100 : v; }

  function asmRow(key, parent) {
    var a = ENGINE.ASSUMPTIONS[key];
    var row = h("div", "asm", null, parent);
    var top = h("div", null, null, row);
    h("span", "lbl", a.label, top);
    tagChip(a.tag, top);
    var nums = h("div", "nums", null, row);
    var inputs = {};
    ["lo", "mid", "hi"].forEach(function (f, i) {
      if (i) h("span", "unit", "–", nums);
      var inp = h("input", null, null, nums);
      inp.type = "number";
      inp.step = "any";
      inp.setAttribute("aria-label", a.label + ": " + (f === "lo" ? "low" : f === "mid" ? "most likely" : "high"));
      inp.title = f === "lo" ? "Low" : f === "mid" ? "Most likely" : "High";
      inp.addEventListener("change", function () { onAsmChange(key); });
      inputs[f] = inp;
    });
    h("span", "unit", UNIT[a.unit], nums);
    if (a.note || a.src.length) {
      var why = h("div", "why", a.note ? a.note : "", row);
      srcLinks(a.src, why);
    }
    asmInputs[key] = inputs;
    showAsm(key);
  }
  function showAsm(key) {
    var a = ENGINE.ASSUMPTIONS[key], o = overrides[key] || {}, inp = asmInputs[key];
    ["lo", "mid", "hi"].forEach(function (f) {
      inp[f].value = toShow(o[f] !== undefined ? o[f] : a[f], a.unit);
      inp[f].classList.toggle("changed", o[f] !== undefined);
      inp[f].classList.remove("bad");
    });
  }
  function onAsmChange(key) {
    var a = ENGINE.ASSUMPTIONS[key], inp = asmInputs[key];
    var v = {};
    ["lo", "mid", "hi"].forEach(function (f) { v[f] = fromShow(parseFloat(inp[f].value), a.unit); });
    var ok = isFinite(v.lo) && isFinite(v.mid) && isFinite(v.hi) && v.lo <= v.mid && v.mid <= v.hi &&
      (!a.log || v.lo > 0) && (a.unit !== "prob" && a.unit !== "share" || (v.lo >= 0 && v.hi <= 1));
    ["lo", "mid", "hi"].forEach(function (f) { inp[f].classList.toggle("bad", !ok); });
    if (!ok) return;
    var same = ["lo", "mid", "hi"].every(function (f) { return Math.abs(v[f] - a[f]) < 1e-9 * Math.max(1, Math.abs(a[f])) || toShow(v[f], a.unit) === toShow(a[f], a.unit); });
    if (same) delete overrides[key]; else overrides[key] = v;
    showAsm(key);
    apply();
  }

  // Estimates not tied to one defense.
  var GROUPS = [
    ["Agents and timing", ["swarm.alpha", "swarm.floor", "board.penalty", "timing.jitter", "detour.hours"]],
    ["OpenAI's response", ["labActs", "labStop.hours"]],
    ["Hugging Face's response", ["target.evictHours.other"]],
  ];
  GROUPS.forEach(function (g) {
    h("h3", null, g[0], $("asmGeneral"));
    g[1].forEach(function (k) { if (ENGINE.ASSUMPTIONS[k] && !claimed[k]) { claimed[k] = true; asmRow(k, $("asmGeneral")); } });
  });
  var rest = Object.keys(ENGINE.ASSUMPTIONS).filter(function (k) { return !claimed[k]; });
  if (rest.length) {
    h("h3", null, "Other", $("asmGeneral"));
    rest.forEach(function (k) { asmRow(k, $("asmGeneral")); });
  }

  // ---- Reading and applying the settings ------------------------------------------------
  function readSettings() {
    var s = {
      swarm: swarmFromPos(+$("swarm").value),
      impossibleShare: +$("share").value / 100,
      board: $("board").checked,
      defenses: {},
    };
    FACTS.defenses.forEach(function (d) { s.defenses[d.id] = defBoxes[d.id].checked; });
    return s;
  }
  function sameSettings(a, b) {
    return a.swarm === b.swarm && Math.abs(a.impossibleShare - b.impossibleShare) < 1e-9 && a.board === b.board &&
      FACTS.defenses.every(function (d) { return !!a.defenses[d.id] === !!b.defenses[d.id]; });
  }
  function matchPreset(s) {
    for (var i = 0; i < SCENARIOS.length; i++) if (sameSettings(s, SCENARIOS[i].settings)) return SCENARIOS[i];
    return null;
  }
  function writeSettings(s) {
    $("swarm").value = posFromSwarm(s.swarm);
    $("share").value = Math.round(s.impossibleShare * 100);
    $("board").checked = s.board;
    FACTS.defenses.forEach(function (d) {
      defBoxes[d.id].checked = !!s.defenses[d.id];
      defBoxes[d.id].closest(".def").classList.toggle("on", !!s.defenses[d.id]);
    });
    showLabels();
  }
  function showLabels() {
    $("swarmVal").textContent = swarmFromPos(+$("swarm").value).toLocaleString("en-US");
    $("shareVal").textContent = $("share").value + "%";
  }

  var timer = null;
  function applySoon() {
    showLabels();
    clearTimeout(timer);
    timer = setTimeout(apply, 80);
  }
  function apply() {
    var s = readSettings();
    var preset = matchPreset(s);
    presetSel.value = preset ? preset.id : "custom";
    $("presetDesc").textContent = preset ? preset.general :
      "Your own mix of settings. Pick a preset to start again from one of the ready-made scenarios.";
    var random = $("random").checked;
    var edited = Object.keys(overrides).length > 0;
    var run = ENGINE.run(s, { mode: random ? "random" : "typical", seed: seed, assumptions: edited ? overrides : undefined });
    var name = (preset ? preset.name : "Custom") + (random ? " · random run #" + seed : "") + (edited ? " · edited estimates" : "");
    SIM.setRun(run, name, true);
  }
  function loadPreset(id) {
    var sc = SCENARIOS.byId(id);
    if (!sc) return;
    writeSettings(sc.settings);
    apply();
  }

  presetSel.addEventListener("change", function () {
    if (presetSel.value === "custom") { apply(); return; }
    loadPreset(presetSel.value);
  });
  $("swarm").addEventListener("input", applySoon);
  $("share").addEventListener("input", applySoon);
  $("board").addEventListener("change", apply);
  $("random").addEventListener("change", function () {
    $("seedRow").hidden = !$("random").checked;
    apply();
  });
  $("seed").addEventListener("change", function () {
    var v = Math.max(1, Math.min(999999, Math.round(+$("seed").value) || 1));
    $("seed").value = v;
    seed = v;
    apply();
  });
  $("reroll").addEventListener("click", function () {
    seed = 1 + Math.floor(Math.random() * 99999);
    $("seed").value = seed;
    apply();
  });
  $("resetAsm").addEventListener("click", function () {
    overrides = {};
    Object.keys(asmInputs).forEach(showAsm);
    apply();
  });

  // Left-column tabs.
  function selectTab(now) {
    $("tabScenario").setAttribute("aria-selected", String(!now));
    $("tabNow").setAttribute("aria-selected", String(now));
    $("paneScenario").hidden = now;
    $("paneNow").hidden = !now;
  }
  $("tabScenario").addEventListener("click", function () { selectTab(false); });
  $("tabNow").addEventListener("click", function () { selectTab(true); });

  // ---- Start ------------------------------------------------------------------------------
  var m = /[#&]scenario=([^&]*)/.exec(location.hash);
  var start = (m && SCENARIOS.byId(decodeURIComponent(m[1]))) || SCENARIOS[0];
  $("seed").value = seed;
  writeSettings(start.settings);
  apply();

  window.SIM.controls = { apply: apply, loadPreset: loadPreset, overrides: function () { return overrides; } };
})();

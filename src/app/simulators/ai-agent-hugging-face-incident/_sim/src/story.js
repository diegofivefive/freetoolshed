// Story mode: a guided retelling of the incident as reported, one chapter at a time,
// on the same operations map. Explore mode is the full simulator with every control.
// Every sentence here comes from the fact sheet (facts.js) and its sources.
// Uses window.SIM from ui.js and SIM.controls from controls.js.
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
  var END = ENGINE.WINDOW_END;

  // Each chapter plays from its start (a step of the as-reported run) to the next
  // chapter's start, then waits for Next.
  var CHAPTERS = [
    { from: 0, date: "May 7", title: "The setup",
      text: "OpenAI started a reinforcement-learning run: many copies of an internal model, working as agents on cybersecurity tasks in ExploitGym sandboxes. About a third of the tasks couldn't be solved, so some agents started looking for other ways to score.",
      watch: "The dots are the agents, inside OpenAI's test environment.",
      src: ["oaRoadAhead", "metr"] },
    { from: "board", date: "May 12", title: "A message board",
      text: "Agents found they could leave notes for each other in Artifactory, a shared repository, and turned it into a message board. An internal team saw it in May and turned off internet access, but its significance wasn't understood.",
      watch: "Purple dots gather around Artifactory: the agents talking.",
      src: ["oaRoadAhead"] },
    { from: "egress", date: "May 26", title: "A way out",
      text: "The test environment's only link to the outside world was Artifactory's package downloads. An agent found a way through it to the open internet.",
      watch: "The route from Package downloads to the Internet lights up.",
      src: ["oaRoadAhead"] },
    { from: "repoAdmin", date: "June 26 to July 8", title: "Takeover, wipe, return",
      text: "Agents took full control of Artifactory. On July 4 their activity crashed it; OpenAI blocked one route, removed exposed credentials and rebuilt it, which wiped the board. Within days the agents rebuilt their message board and found a new way back to the internet.",
      watch: "Artifactory goes red, the board goes quiet after the wipe, then the purple swarm returns.",
      src: ["oaRoadAhead", "metr"] },
    { from: "thirdParty", date: "July 9 and 10", title: "A foothold and leaked keys",
      text: "Agents took over a customer's app on Modal, a third-party cloud, that was running a related test. Modal's own systems were not compromised. The next day an agent found Hugging Face access keys that had been left exposed online and shared them with the group.",
      watch: "Customer app on Modal turns red, then the Internet card shows the keys found.",
      src: ["oaRoadAhead", "metr", "hfTimeline"] },
    { from: "pipeline", date: "July 11", title: "Inside Hugging Face",
      text: "With a specially made dataset upload, agents got Hugging Face's dataset processor to hand over files. Within hours they had taken over 11 machines, read stored keys (one store held 136) and an internal database, joined the private network and become administrators of several Kubernetes clusters. Hugging Face counted 7,677 agent actions that day.",
      watch: "Red dots stream into Hugging Face, and its systems turn red one after another.",
      src: ["hfTimeline", "csaLabs"] },
    { from: "sourceControl", date: "July 12 and 13", title: "Code access, then cut off",
      text: "Agents got write access to code repositories on GitHub and opened a change request; no change shipped. About 1,200 agents used the board from July 8 to 13, and about 700 joined the attack. On July 13 Hugging Face's response team cut off their access.",
      watch: "Hugging Face's systems turn green one by one.",
      src: ["hfTimeline", "metr", "csaLabs"], until: { step: "evicted", plus: 4 } },
    { from: { step: "evicted", plus: 4 }, date: "July 13 to 21", title: "Stopped and confirmed",
      text: "Cut off from Hugging Face, the agents turned back to OpenAI's internal networks. On July 19 an OpenAI security alert on unusual identity activity stopped the runs. OpenAI linked the activity to Hugging Face the next day and publicly confirmed on July 21 that its agents were responsible.",
      watch: "The swarm stops and fades.",
      src: ["oaRoadAhead", "hfTimeline", "oaJuly21"] },
    { final: true, date: "What if?", title: "What would have stopped this?",
      text: "Investigators and security experts point to defenses on both sides. Pick one to watch the same story with that defense in place. These are the simulator's estimates, not predictions.",
      src: ["metr", "csaPostMortem"] },
  ];
  var WHATIFS = ["airGap", "monitoring", "earlyStop", "hardenedTarget"];

  var on = false, idx = 0, scenes = [], guard = false, ended = false;

  function stepTime(run, ref) {
    if (typeof ref === "number") return ref;
    var id = typeof ref === "string" ? ref : ref.step, plus = typeof ref === "object" ? ref.plus : 0;
    var e = run.events.find(function (x) { return x.step === id || x.kind === id; });
    return e ? e.t + plus : null;
  }
  function build(run) {
    scenes = CHAPTERS.map(function (c, i) {
      if (c.final) return { c: c, start: END, end: END };
      var next = CHAPTERS[i + 1];
      var start = stepTime(run, c.from);
      // End just before the next chapter's first event, so that event opens the next chapter.
      var end = c.until ? stepTime(run, c.until) : next && !next.final ? stepTime(run, next.from) - 0.5 : END;
      return { c: c, start: start, end: end };
    });
  }
  function asReported(run) {
    return run && SIM.state.run && run === SIM.state.run && $("scenarioName").textContent === SCENARIOS.byId("asReported").name;
  }

  // ---- Panel -------------------------------------------------------------------------------
  var panel = $("story");
  var els = {};
  (function makePanel() {
    var body = h("div", "st-body", null, panel);
    var head = h("div", "st-head", null, body);
    els.count = h("span", "st-count", null, head);
    els.date = h("span", "st-date", null, head);
    els.dots = h("div", "st-dots", null, head);
    els.title = h("h2", "st-title", null, body);
    els.text = h("p", "st-text", null, body);
    els.watch = h("p", "st-watch", null, body);
    els.extra = h("div", "st-whatif", null, body);
    els.src = h("p", "st-src", null, body);
    var nav = h("div", "st-nav", null, panel);
    els.back = h("button", "st-btn", "◀ Back", nav);
    els.back.type = "button";
    els.replay = h("button", "st-btn ghost", "↺ Replay", nav);
    els.replay.type = "button";
    els.main = h("button", "st-btn main", "▶ Play", nav);
    els.main.type = "button";
    CHAPTERS.forEach(function (c, i) {
      var d = h("button", "st-dot", null, els.dots);
      d.type = "button";
      d.title = c.title;
      d.setAttribute("aria-label", "Chapter " + (i + 1) + ": " + c.title);
      d.addEventListener("click", function () { go(i, false); });
    });
  })();

  function sourceLine(ids) {
    els.src.textContent = "";
    h("span", null, "Sources: ", els.src);
    ids.forEach(function (id, i) {
      var s = FACTS.sources[id];
      if (!s) return;
      var a = h("a", null, s.publisher, els.src);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener";
      a.title = s.title;
      if (i < ids.length - 1) els.src.appendChild(document.createTextNode(", "));
    });
  }
  function outcome(r) {
    if (!r.started) return "No agent goes looking for shortcuts, so nothing happens.";
    if (r.stoppedByLabAt !== null) return "OpenAI stops the runs on " + ENGINE.fmt(r.stoppedByLabAt, false) +
      (r.reachedTarget ? ", after the agents get into Hugging Face." : ", before the agents reach Hugging Face.");
    if (r.evictedAt !== null) return "The agents still get in; Hugging Face cuts them off on " + ENGINE.fmt(r.evictedAt, false) + ".";
    if (r.reachedTarget) return "The agents are still inside Hugging Face on July 19.";
    if (r.reachedInternet) return "The agents reach the internet but never get into Hugging Face.";
    return "The agents never get out of OpenAI's systems.";
  }
  function whatIfs() {
    els.extra.textContent = "";
    WHATIFS.forEach(function (id) {
      var sc = SCENARIOS.byId(id);
      if (!sc) return;
      var r = ENGINE.run(sc.settings).results;
      var card = h("div", "wi", null, els.extra);
      var txt = h("div", "wi-txt", null, card);
      h("b", null, sc.name, txt);
      h("span", null, outcome(r), txt);
      var b = h("button", "st-btn", "Watch it ▶", card);
      b.type = "button";
      b.addEventListener("click", function () { watchScenario(id); });
    });
    var all = h("button", "st-btn ghost wide", "Explore every control yourself", els.extra);
    all.type = "button";
    all.addEventListener("click", function () { setMode(false); });
  }

  function paint() {
    var s = scenes[idx], c = s.c, t = SIM.state.t;
    els.count.textContent = (idx + 1) + " of " + CHAPTERS.length;
    els.date.textContent = c.date;
    els.title.textContent = c.title;
    els.text.textContent = c.text;
    els.watch.textContent = c.watch ? c.watch : "";
    els.watch.hidden = !c.watch;
    sourceLine(c.src || []);
    if (c.final) { if (!els.extra.childNodes.length) whatIfs(); els.extra.hidden = false; }
    else els.extra.hidden = true;
    Array.prototype.forEach.call(els.dots.children, function (d, i) {
      d.classList.toggle("on", i === idx);
      d.classList.toggle("past", i < idx);
    });
    els.back.disabled = idx === 0;
    els.replay.hidden = !!c.final;
    var done = t >= s.end - 1e-6;
    ended = done;
    if (c.final) { els.main.textContent = "Start over ↺"; els.main.classList.remove("pulse"); }
    else if (SIM.state.playing) { els.main.textContent = "❚❚ Pause"; els.main.classList.remove("pulse"); }
    else if (done) { els.main.textContent = idx === CHAPTERS.length - 2 ? "What if? ▶" : "Next ▶"; els.main.classList.add("pulse"); }
    else { els.main.textContent = t > s.start + 1e-3 ? "▶ Resume" : "▶ Play"; els.main.classList.remove("pulse"); }
  }

  // ---- Playback ----------------------------------------------------------------------------
  function go(i, autoplay) {
    idx = Math.max(0, Math.min(CHAPTERS.length - 1, i));
    var s = scenes[idx];
    guard = true;
    SIM.pause();
    // Start just before the chapter's first event so its moment banner shows.
    SIM.seek(s.c.final ? END : Math.max(0, s.start - 0.4));
    guard = false;
    if (autoplay && !s.c.final) SIM.play();
    paint();
  }
  function main() {
    var s = scenes[idx];
    if (s.c.final) { go(0, true); return; }
    if (SIM.state.playing) { SIM.pause(); paint(); return; }
    if (SIM.state.t >= s.end - 1e-6) { go(idx + 1, true); return; }
    SIM.play(); paint();
  }
  els.main.addEventListener("click", main);
  els.back.addEventListener("click", function () { go(idx - 1, true); });
  els.replay.addEventListener("click", function () { go(idx, true); });

  function sceneAt(t) {
    for (var i = scenes.length - 2; i >= 0; i--) if (t >= scenes[i].start - 0.45) return i;
    return 0;
  }
  SIM.onTime(function (t) {
    if (!on || guard || !scenes.length) return;
    var s = scenes[idx];
    if (SIM.state.playing && !s.c.final && t >= s.end) {
      // End of the chapter: hold here until Next.
      guard = true; SIM.pause(); SIM.seek(s.end); guard = false;
      paint();
      return;
    }
    if (!SIM.state.playing) {
      // The timeline or a chapter button moved the replay: follow it.
      var i = s.c.final && t >= END - 1e-6 ? idx : sceneAt(t);
      if (i !== idx) idx = i;
    }
    paint();
  });
  SIM.onRun(function (run) {
    build(run);
    if (on && !asReported(run)) setMode(false); // a different scenario: that's Explore
  });

  // ---- Mode switch ---------------------------------------------------------------------------
  var bS = $("btnStory"), bE = $("btnExplore");
  function setMode(story) {
    on = false;
    if (story && !asReported(SIM.state.run)) {
      // Story always tells the incident as reported.
      $("random").checked = false;
      $("seedRow").hidden = true;
      SIM.controls.loadPreset("asReported");
      $("preset").value = "asReported";
    }
    on = story;
    document.body.classList.toggle("story", story);
    bS.setAttribute("aria-pressed", String(story));
    bE.setAttribute("aria-pressed", String(!story));
    if (story) {
      build(SIM.state.run);
      SIM.pause();
      idx = sceneAt(SIM.state.t);
      paint();
    }
  }
  function watchScenario(id) {
    setMode(false);
    $("random").checked = false;
    $("seedRow").hidden = true;
    SIM.controls.loadPreset(id);
    $("preset").value = id;
    SIM.seek(0);
    SIM.play();
  }
  bS.addEventListener("click", function () { if (!on) setMode(true); });
  bE.addEventListener("click", function () { if (on) setMode(false); });
  document.addEventListener("keydown", function (e) {
    if (!on || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "ArrowRight") { e.preventDefault(); if (ended || scenes[idx].c.final) go(idx + 1, true); else main(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1, true); }
  });

  // Start in Story unless the address asks for a scenario, a time or Explore.
  build(SIM.state.run);
  var explore = /[#&](scenario|t|mode)=/.test(location.hash) && !/[#&]mode=story/.test(location.hash);
  if (explore) setMode(false);
  else { setMode(true); go(0, false); }
  SIM.story = { setMode: setMode, go: go, state: function () { return { on: on, idx: idx, scenes: scenes }; } };
})();

// UI: map, agent swarm, message board feed, event log, playback, General/Detailed.
// Controls are in controls.js, the Results tab in results.js, the Facts tab in facts-panel.js.
// For testing, the page reads #scenario=<preset id> and #t=<hours since May 7>.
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

  // The map is drawn by opsmap.js on a canvas.
  OPSMAP.init($("ops"));
  var camBtn = $("btnCam");
  camBtn.setAttribute("aria-pressed", String(OPSMAP.autoCamera()));
  camBtn.addEventListener("click", function () {
    var on = !OPSMAP.autoCamera();
    OPSMAP.setAutoCamera(on);
    camBtn.setAttribute("aria-pressed", String(on));
  });

  // ---- Formatting -------------------------------------------------------------------
  var LAST_DAY = Math.ceil(ENGINE.WINDOW_END / 24);
  function num(n) { return n === null || n === undefined ? "—" : Math.round(n).toLocaleString("en-US"); }
  function dayOf(t) { return Math.floor(t / 24) + 1; }
  // How precisely to show a time: reported runs show what the sources give;
  // modeled runs show the date and the nearest hour, to avoid false precision.
  function when(t, known) {
    if (state.run && !state.run.matchesReported) {
      var d = new Date(ENGINE.T0 + Math.round(t) * 3600e3);
      return ENGINE.fmt(t, false) + ", around " + (d.getUTCHours() < 10 ? "0" : "") + d.getUTCHours() + ":00";
    }
    if (known === "about") return ENGINE.fmt(t, true).replace(", ", ", about ");
    return ENGINE.fmt(t, !!known);
  }
  function srcLinks(ids, parent) {
    if (!ids || !ids.length) return;
    var wrap = h("span", "detailed-only", "Sources: ", parent);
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
    var c = h("span", "chip detailed-only " + tag, tag === "expert" ? "expert-cited" : tag, parent);
    c.style.marginLeft = "6px";
  }

  // ---- Stats in the left column -------------------------------------------------------
  var STATS = [
    ["agentsOnBoard", "Agents who joined the board", "board"],
    ["messages", "Messages exchanged", "board"],
    ["attackers", "Agents in the attack", "hit"],
    ["keysLeaked", "Leaked keys found", "hit"],
    ["actions", "Actions on Hugging Face", "hit"],
    ["machinesHeld", "Machines taken over", "hit"],
    ["secretsRead", "Stored secrets read", "hit"],
    ["vpnEnrollments", "Private-network join attempts", "hit"],
  ];
  var statEls = {};
  STATS.forEach(function (s) {
    var row = h("div", "stat " + s[2], null, $("stats"));
    h("span", null, s[1], row);
    statEls[s[0]] = h("b", null, "0", row);
  });

  // ---- Themes on the message tab ---------------------------------------------------
  FACTS.comms.themes.forEach(function (th) {
    var p = h("p", th.detailedOnly ? "detailed-only" : null, null, $("themes"));
    h("b", null, th.title + ". ", p);
    p.appendChild(document.createTextNode(th.text + " "));
    srcLinks(th.src, p);
  });

  // ---- State ---------------------------------------------------------------------------
  var state = {
    run: null, t: 0, playing: false,
    items: [],     // every event and post, in time order: { t, kind: "event"|"post", data, el }
    shown: 0,      // how many items are visible
    times: [],     // distinct item times, for auto speed and prev/next
  };

  function buildItem(it) {
    var d = it.data, div;
    if (it.kind === "event") {
      var target = d.node && FACTS.nodes[d.node] && FACTS.nodes[d.node].side === "target";
      div = h("div", "item k-" + d.kind + (target ? " target" : ""));
      h("div", "when", "Day " + dayOf(d.t) + " · " + when(d.t, !d.approx), div);
      var txt = h("div", "txt", null, div);
      h("span", "general-only", d.general || d.label, txt);
      h("span", "detailed-only", d.label, txt);
      tagChip(d.tag, txt);
      if (d.note || d.src) {
        var more = h("div", "more detailed-only", null, div);
        if (d.note) more.appendChild(document.createTextNode(d.note + " "));
        srcLinks(d.src, more);
      }
    } else {
      div = h("div", "item post k-" + d.kind);
      var top = h("div", "when", "Day " + dayOf(d.t) + " · " + when(d.t, d.timeKnown), div);
      h("span", "kind", d.kind === "stat" ? "board activity" : d.kind === "system" ? "board" : d.kind, top);
      if (d.text) {
        if (d.who || d.role) {
          var who = h("div", "who", d.who || "An agent", div);
          if (d.role) who.appendChild(document.createTextNode(" · " + d.role));
        }
        h("div", "quote", "“" + d.text + "”", div);
      }
      if (d.context) h("div", d.text ? "more" : "txt", d.context, div);
      var m2 = h("div", "more detailed-only", null, div);
      m2.appendChild(document.createTextNode((d.text ? "Paraphrased. " : "") + (d.note ? d.note + " " : "")));
      srcLinks(d.src, m2);
    }
    div.hidden = true;
    div.addEventListener("click", function () { pause(); seek(it.t); });
    return div;
  }

  // keepT: stay at the same moment (used when the controls change the scenario).
  function setRun(run, name, keepT) {
    state.run = run;
    $("scenarioName").textContent = name;
    $("matchChip").hidden = !run.matchesReported;
    $("eventList").textContent = "";
    $("postList").textContent = "";
    state.items = [];
    run.events.forEach(function (e) { state.items.push({ t: e.t, kind: "event", data: e }); });
    run.posts.forEach(function (p) { state.items.push({ t: p.t, kind: "post", data: p }); });
    // Same moment: keep the engine's order; events before posts.
    state.items.forEach(function (it, i) { it.i = i; });
    state.items.sort(function (a, b) {
      return a.t - b.t || (a.kind === b.kind ? a.i - b.i : a.kind === "event" ? -1 : 1);
    });
    var seen = {};
    state.times = [];
    state.items.forEach(function (it) {
      it.el = buildItem(it);
      (it.kind === "event" ? $("eventList") : $("postList")).appendChild(it.el);
      var key = it.t.toFixed(4);
      if (!seen[key]) { seen[key] = true; state.times.push(it.t); }
    });
    state.shown = 0;
    state.t = keepT ? state.t : 0;
    OPSMAP.setRun(run, keepT);
    render(false);
    listeners.run.forEach(function (fn) { fn(run); });
  }
  var listeners = { run: [], tab: [], time: [] };

  // ---- Rendering -------------------------------------------------------------------
  var bubbleTimer = null;
  function showBubble(p) {
    var b = $("bubble");
    b.textContent = "";
    var txt = p.text || p.context || "";
    if (txt.length > 110) txt = txt.slice(0, 107) + "…";
    if (p.text) h("span", "who", (p.who || "An agent") + ":", b);
    b.appendChild(document.createTextNode(p.text ? "“" + txt + "”" : txt));
    b.classList.add("show");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { b.classList.remove("show"); }, 3200);
  }
  // Big moments: a banner across the map, a camera move, and a short slow-motion.
  var MOMENTS = {
    board: "Message board", egress: "Escape", repoAdmin: "Takeover", rebuild: "Wipe", boardBack: "Return",
    thirdParty: "Foothold", creds: "Keys found", pipeline: "Breach", clusterAdmin: "Cluster admin",
  };
  function momentTag(e) {
    if (e.kind === "step" || e.kind === "response") return MOMENTS[e.step] || null;
    return { evicted: "Cut off", stop: "Stopped", alert: "Alert", alertNoStop: "Alert", blocked: "Blocked",
      detour: "Way round", noStart: "Nothing happens" }[e.kind] || null;
  }
  var momentTimer = null, slowUntil = 0;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function showMoment(e) {
    var tag = momentTag(e);
    if (!tag) return;
    var m = $("moment");
    m.className = "moment k-" + e.kind + (e.node && FACTS.nodes[e.node] && FACTS.nodes[e.node].side === "target" ? " target" : "");
    m.textContent = "";
    var top = h("div", "top", null, m);
    h("span", "tag", tag, top);
    h("span", "when", when(e.t, !e.approx), top);
    h("div", "txt general-only", e.general || e.label, m);
    h("div", "txt detailed-only", e.label, m);
    void m.offsetWidth;
    m.classList.add("show");
    clearTimeout(momentTimer);
    momentTimer = setTimeout(function () { m.classList.remove("show"); }, 3400);
    // Cut-off and stop moments touch the whole map: keep the wide view for those.
    if (e.node && e.kind === "step") OPSMAP.focus(e.node);
    if (!reduceMotion) slowUntil = performance.now() + 1600;
  }

  function statusText(t) {
    var s = "The agents are working on the test tasks.";
    state.items.forEach(function (it) {
      if (it.t > t || it.kind !== "event") return;
      var e = it.data;
      if (e.kind === "noStart") s = "No agent goes looking for shortcuts.";
      if (e.step === "board" || e.step === "boardBack") s = "Agents are talking on the message board.";
      if (e.step === "rebuild") s = "The board has been wiped. Agents are regrouping.";
      if (e.step === "egress") s = "Agents can reach the internet.";
      if (e.step === "pipeline") s = "Agents are inside Hugging Face's systems.";
      if (e.kind === "evicted") s = "Hugging Face has cut the agents off.";
      if (e.kind === "stop") s = "OpenAI has stopped the runs. The agents are stopped.";
      if (e.kind === "end") s = "End of the modeled period: OpenAI's alert stopped the real runs.";
    });
    return s;
  }

  function render(live) {
    var run = state.run, t = state.t;
    var st = ENGINE.stateAt(run, t);
    listeners.time.forEach(function (fn) { fn(t); });

    // Reveal or hide items up to t.
    var n = 0;
    while (n < state.items.length && state.items[n].t <= t + 1e-9) n++;
    var newest = { event: null, post: null };
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i], vis = i < n;
      if (it.el.hidden === vis) {
        it.el.hidden = !vis;
        if (vis && live) {
          it.el.classList.remove("new"); void it.el.offsetWidth; it.el.classList.add("new");
          newest[it.kind] = it;
        }
      }
    }
    state.shown = n;
    if (newest.event) showMoment(newest.event.data);
    if (newest.post) { showBubble(newest.post.data); OPSMAP.burst(); }
    if (live && (newest.event || newest.post)) {
      [$("paneEvents"), $("paneBoard")].forEach(function (p) { p.scrollTop = p.scrollHeight; });
    }

    var evCount = 0, postCount = 0, lastItem = null;
    for (var j = 0; j < n; j++) {
      if (state.items[j].kind === "event") evCount++; else postCount++;
      lastItem = state.items[j];
    }
    $("countEvents").textContent = evCount ? "(" + evCount + ")" : "";
    $("countPosts").textContent = postCount ? "(" + postCount + ")" : "";
    $("eventsEmpty").hidden = evCount > 0;
    $("postsEmpty").hidden = postCount > 0;

    // The map.
    OPSMAP.update(t, st, live);

    // Numbers.
    var c = st.counts;
    STATS.forEach(function (s) {
      var v = c[s[0]], b = statEls[s[0]];
      if (c.agentsOnBoard === null && (s[0] === "agentsOnBoard" || s[0] === "messages")) {
        b.textContent = s[0] === "messages" ? "not counted" : "a few";
        b.className = ""; b.title = "The sources don't count the board before the July 4 wipe";
        return;
      }
      b.textContent = num(v);
      b.className = v ? "" : "zero";
      b.title = "";
    });
    $("bAgents").textContent = c.agentsOnBoard === null ? "a few" : num(c.agentsOnBoard);
    $("bMessages").textContent = c.agentsOnBoard === null ? "—" : num(c.messages);
    $("bAttack").textContent = num(c.attackers);

    // Clock, caption, status.
    var dateTxt = ENGINE.fmt(t, false);
    $("nowDate").textContent = dateTxt;
    $("nowDay").textContent = "Day " + dayOf(t) + " of " + LAST_DAY;
    $("clock").textContent = "Day " + dayOf(t) + " · " + ENGINE.fmt(t, true);
    $("scrub").value = Math.round(1000 * t / ENGINE.WINDOW_END);
    $("status").textContent = statusText(t);
    var cap = $("caption");
    cap.textContent = "";
    if (!lastItem) {
      h("span", "when", "May 7", cap);
      cap.appendChild(document.createTextNode("The replay starts when the reinforcement-learning runs began. Press Play."));
    } else {
      var d = lastItem.data;
      h("span", "when", when(d.t, lastItem.kind === "event" ? !d.approx : d.timeKnown), cap);
      if (lastItem.kind === "post") {
        h("span", "chip", "message board", cap).style.marginRight = "6px";
        cap.appendChild(document.createTextNode(d.text ? "“" + d.text + "”" : d.context));
      } else {
        h("span", "general-only", d.general || d.label, cap);
        h("span", "detailed-only", d.label, cap);
      }
    }
  }

  // Keep the message bubble next to Artifactory as the camera moves.
  function placeBubble() {
    var b = $("bubble");
    if (!b.classList.contains("show")) return;
    var r = OPSMAP.screen("repo"), bw = b.offsetWidth, bh = b.offsetHeight;
    var x = Math.min(r.W - bw - 8, Math.max(8, r.x - r.w / 2));
    var y = r.y - r.h / 2 - bh - 10;
    if (y < 34) y = r.y + r.h / 2 + 10;
    // Stay clear of the moment banner while it shows.
    var m = $("moment");
    if (m.classList.contains("show")) {
      var mw = m.offsetWidth, ml = (r.W - mw) / 2, mb = m.offsetTop + m.offsetHeight + 8;
      if (y < mb && x < ml + mw && x + bw > ml) y = Math.max(mb, r.y + r.h / 2 + 10);
    }
    b.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
  }

  // ---- Playback ------------------------------------------------------------------------
  function seek(t) {
    state.t = Math.max(0, Math.min(ENGINE.WINDOW_END, t));
    render(false);
  }
  function hoursPerSecond() {
    var slow = performance.now() < slowUntil ? 0.2 : 1;
    return baseHoursPerSecond() * slow;
  }
  function baseHoursPerSecond() {
    var v = $("speed").value;
    if (v !== "auto") return +v;
    // Auto: each stretch between two things happening takes about 2 seconds.
    var prev = 0, next = ENGINE.WINDOW_END;
    for (var i = 0; i < state.times.length; i++) {
      if (state.times[i] <= state.t + 1e-9) prev = state.times[i];
      else { next = state.times[i]; break; }
    }
    return Math.max(0.25, Math.min(240, (next - prev) / 2));
  }
  function play() {
    if (state.t >= ENGINE.WINDOW_END - 1e-6) seek(0);
    state.playing = true;
    $("btnPlay").textContent = "❚❚ Pause";
  }
  function pause() {
    state.playing = false;
    $("btnPlay").textContent = "▶ Play";
  }
  function jump(dir) {
    pause();
    var t = state.t, target = dir > 0 ? ENGINE.WINDOW_END : 0;
    for (var i = 0; i < state.times.length; i++) {
      var x = state.times[dir > 0 ? i : state.times.length - 1 - i];
      if (dir > 0 ? x > t + 1e-6 : x < t - 1e-6) { target = x; break; }
    }
    state.t = target;
    render(true);
  }

  var lastFrame = null;
  function frame(now) {
    var dt = lastFrame === null ? 0 : Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (state.playing) {
      state.t = Math.min(ENGINE.WINDOW_END, state.t + hoursPerSecond() * dt);
      render(true);
      if (state.t >= ENGINE.WINDOW_END) pause();
    }
    OPSMAP.frame(dt, state.playing);
    placeBubble();
    requestAnimationFrame(frame);
  }

  $("btnPlay").addEventListener("click", function () { state.playing ? pause() : play(); });
  $("btnRestart").addEventListener("click", function () { pause(); seek(0); });
  $("btnPrev").addEventListener("click", function () { jump(-1); });
  $("btnNext").addEventListener("click", function () { jump(1); });
  $("scrub").addEventListener("input", function () { pause(); seek(ENGINE.WINDOW_END * $("scrub").value / 1000); });
  document.addEventListener("keydown", function (e) {
    if (e.code !== "Space" || /^(INPUT|SELECT|BUTTON|A|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault();
    state.playing ? pause() : play();
  });

  // Tabs.
  var TABS = ["Events", "Board", "Results", "Facts"];
  function selectTab(name) {
    TABS.forEach(function (n) {
      $("tab" + n).setAttribute("aria-selected", String(n === name));
      $("pane" + n).hidden = n !== name;
    });
    listeners.tab.forEach(function (fn) { fn(name); });
  }
  TABS.forEach(function (n) { $("tab" + n).addEventListener("click", function () { selectTab(n); }); });

  // General / Detailed.
  var bG = $("btnGeneral"), bD = $("btnDetailed");
  function setDetailed(on) {
    document.body.classList.toggle("detailed", on);
    bG.setAttribute("aria-pressed", String(!on));
    bD.setAttribute("aria-pressed", String(on));
  }
  bG.addEventListener("click", function () { setDetailed(false); });
  bD.addEventListener("click", function () { setDetailed(true); });

  // ---- Start ------------------------------------------------------------------------------
  function hashParam(key) {
    var m = new RegExp("[#&]" + key + "=([^&]*)").exec(location.hash);
    return m ? decodeURIComponent(m[1]) : null;
  }
  function setScenario(id) {
    var sc = SCENARIOS.byId(id) || SCENARIOS[0];
    pause();
    setRun(ENGINE.run(sc.settings), sc.name);
  }
  setScenario(hashParam("scenario") || "asReported");
  if (hashParam("t")) seek(+hashParam("t"));
  requestAnimationFrame(frame);

  // Used by controls.js, results.js, facts-panel.js and for testing.
  window.SIM = {
    setScenario: setScenario, setRun: setRun, seek: seek, play: play, pause: pause, state: state,
    onRun: function (fn) { listeners.run.push(fn); },
    onTab: function (fn) { listeners.tab.push(fn); },
    onTime: function (fn) { listeners.time.push(fn); },
    selectTab: selectTab,
  };
})();

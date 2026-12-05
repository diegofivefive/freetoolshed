// Timeline with a heartbeat: message traffic (purple) and agents in the attack (red)
// drawn behind the playback slider, event ticks along the bottom, and chapter
// buttons for the big turns of the story. Uses window.SIM from ui.js.
"use strict";
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var cv = $("beat"), ctx = cv.getContext("2d"), chipsEl = $("chapters");
  var N = 420, series = null, ticks = [], chapters = [], chipEls = [], W = 0, H = 0, dpr = 1, lastT = -1, lastCh = -2;
  var END = ENGINE.WINDOW_END;

  var CHAPTERS = [
    { match: function (e) { return e.step === "board"; }, name: "Message board" },
    { match: function (e) { return e.step === "egress"; }, name: "Escape" },
    { match: function (e) { return e.step === "rebuild"; }, name: "Wipe" },
    { match: function (e) { return e.step === "boardBack"; }, name: "Return" },
    { match: function (e) { return e.step === "pipeline"; }, name: "Breach" },
    { match: function (e) { return e.kind === "evicted"; }, name: "Cut off" },
    { match: function (e) { return e.kind === "stop"; }, name: "Stopped" },
  ];

  function size() {
    var r = cv.parentNode.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    lastT = -1;
    draw(window.SIM ? window.SIM.state.t : 0);
  }
  new ResizeObserver(size).observe(cv.parentNode);

  function build(run) {
    var msg = [], atk = [], maxM = 1, maxA = 1, dt = END / N;
    for (var i = 0; i <= N; i++) {
      var t = i * dt;
      var m = Math.max(0, ENGINE.messagesAt(run, t + dt) - ENGINE.messagesAt(run, t));
      // The early board isn't counted: show a low, steady murmur while it was up.
      if (!m && ENGINE.agentsAt(run, t) === null) m = -1;
      var a = ENGINE.attackersAt(run, t);
      msg.push(m); atk.push(a);
      if (m > maxM) maxM = m;
      if (a > maxA) maxA = a;
    }
    series = { msg: msg.map(function (m) { return m < 0 ? 0.06 : Math.sqrt(m / maxM); }), atk: atk.map(function (a) { return a / Math.max(maxA, 700); }) };
    ticks = run.events.map(function (e) {
      var target = e.node && FACTS.nodes[e.node] && FACTS.nodes[e.node].side === "target";
      var col = e.kind === "step" ? (target ? "#e5484d" : "#c2410c") :
        /response|evicted|stop/.test(e.kind) ? "#30a46c" : e.kind === "blocked" || e.kind === "detour" ? "#f5a524" :
        /alert/.test(e.kind) ? "#4f8cff" : "#4b5563";
      return { t: e.t, col: col };
    });
    chapters = [];
    CHAPTERS.forEach(function (c) {
      var e = run.events.find(c.match);
      if (e) chapters.push({ name: c.name, t: e.t });
    });
    chapters.sort(function (a, b) { return a.t - b.t; });
    chipsEl.textContent = "";
    chipEls = chapters.map(function (c, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chap";
      b.innerHTML = "<b>" + (i + 1) + "</b>";
      b.appendChild(document.createTextNode(c.name));
      var d = document.createElement("span");
      d.textContent = ENGINE.fmt(c.t, false);
      b.appendChild(d);
      b.title = "Jump to " + c.name.toLowerCase() + " (" + ENGINE.fmt(c.t, false) + ")";
      b.addEventListener("click", function () { window.SIM.pause(); window.SIM.seek(c.t); });
      chipsEl.appendChild(b);
      return b;
    });
    lastT = -1; lastCh = -2;
  }

  function x(t) { var pad = 8; return pad + (W - pad * 2) * t / END; }
  function draw(t) {
    if (!series || !W) return;
    if (Math.abs(t - lastT) < END / 2000) return;
    lastT = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var base = H - 7, top = 3, h = base - top, xt = x(t);
    function area(vals, col, scale) {
      ctx.beginPath();
      ctx.moveTo(x(0), base);
      for (var i = 0; i <= N; i++) ctx.lineTo(x(i * END / N), base - vals[i] * h * scale);
      ctx.lineTo(x(END), base); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    }
    // Future part dim, played part bright.
    ctx.save();
    ctx.beginPath(); ctx.rect(xt, 0, W - xt, H); ctx.clip();
    area(series.msg, "rgba(167,139,250,0.16)", 0.85);
    area(series.atk, "rgba(229,72,77,0.2)", 1);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, xt, H); ctx.clip();
    area(series.msg, "rgba(167,139,250,0.5)", 0.85);
    area(series.atk, "rgba(255,90,95,0.7)", 1);
    ctx.restore();
    // Chapter lines
    chapters.forEach(function (c) {
      ctx.fillStyle = c.t <= t ? "rgba(245,165,36,0.55)" : "rgba(138,150,171,0.3)";
      ctx.fillRect(Math.round(x(c.t)), top, 1, base - top);
    });
    // Event ticks
    ticks.forEach(function (k) {
      ctx.fillStyle = k.col;
      ctx.globalAlpha = k.t <= t ? 1 : 0.45;
      ctx.fillRect(Math.round(x(k.t)) - 1, base + 1, 2, 6);
    });
    ctx.globalAlpha = 1;
    // Base line and the played part
    ctx.fillStyle = "#243047"; ctx.fillRect(x(0), base, x(END) - x(0), 1);
    ctx.fillStyle = "#f5a524"; ctx.fillRect(x(0), base, xt - x(0), 1.5);

    // Current chapter
    var cur = -1;
    chapters.forEach(function (c, i) { if (c.t <= t + 1e-6) cur = i; });
    if (cur !== lastCh) {
      chipEls.forEach(function (b, i) { b.classList.toggle("on", i === cur); b.classList.toggle("past", i < cur); });
      lastCh = cur;
    }
  }

  window.SIM.onRun(function (run) { build(run); draw(window.SIM.state.t); });
  window.SIM.onTime(draw);
  if (window.SIM.state.run) { build(window.SIM.state.run); size(); }
})();

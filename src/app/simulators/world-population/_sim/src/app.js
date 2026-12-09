// The page: map, timeline, place panel and what-if controls. Numbers come from
// MODEL (model.js); the map is drawn by MAP (map.js).
"use strict";

(function () {
  var M = MODEL, D = WPS_DATA;
  var $ = function (id) { return document.getElementById(id); };
  var R = RELIGION;
  // view: "pop" (population) or "rel" (religion). rel: "largest" or a group.
  var state = { view: "pop", measure: "growth", rel: "largest", year: 2024, popYear: 2024, key: "W", playing: false };
  var REL_BREAKS = [1, 5, 10, 25, 50, 75, 90];
  var REL_SEQ = ["#f7fbff", "#d2e3f3", "#a6cbe3", "#6aaed6", "#3787c0", "#1764ab", "#0a4a90", "#08306b"];
  function bounds() { return state.view === "rel" ? [R.FIRST, R.LAST] : [M.FIRST, M.LAST]; }
  var ready = false; // UN-path engine runs warmed up (needed for regional pyramids)

  // ---- Formatting ----------------------------------------------------------

  /** Population in thousands → words. */
  function fmtPop(k) {
    if (k == null || !isFinite(k)) return "–";
    if (k >= 1e6) return (k / 1e6).toFixed(k >= 1e7 ? 1 : 2) + " billion";
    if (k >= 1e3) return (k / 1e3).toFixed(k >= 1e5 ? 0 : 1) + " million";
    if (k >= 1) return Math.round(k).toLocaleString("en-US") + ",000";
    return Math.round(k * 1000).toLocaleString("en-US");
  }
  function fmtPct(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%"; }
  function signed(v, d) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d == null ? 1 : d); }

  // ---- Map -----------------------------------------------------------------

  function valueAt(iso) {
    var c = M.byIso[iso];
    return c ? M.countryValue(c, state.measure, state.year) : null;
  }
  function relColor(iso) {
    var c = R.country(iso, state.year);
    if (!c) return MAP.NO_DATA;
    if (state.rel === "largest") return R.COLORS[R.GROUPS[R.largest(c.shares)]];
    var v = c.shares[R.GROUPS.indexOf(state.rel)], k = 0;
    while (k < REL_BREAKS.length && v >= REL_BREAKS[k]) k++;
    return REL_SEQ[k];
  }
  function colorMap() {
    var cache = {};
    MAP.setColors(function (iso) {
      if (!(iso in cache)) cache[iso] = state.view === "rel" ? relColor(iso) : MAP.colorFor(state.measure, valueAt(iso));
      return cache[iso];
    });
  }
  function renderLegend() {
    if (state.view === "rel") {
      var h;
      if (state.rel === "largest") {
        h = '<div class="title">Largest religious group · ' + state.year + "</div>";
        h += '<div class="rkey" style="margin-top:2px">' + R.GROUPS.map(function (g) {
          return '<span><i style="background:' + R.COLORS[g] + '"></i>' + R.PLURAL[g] + "</span>";
        }).join("") + "</div>";
      } else {
        h = '<div class="title">' + R.NAMES[state.rel] + " share of the population (%) · " + state.year + '</div><div class="scale"><div class="bar">';
        REL_SEQ.forEach(function (c) { h += '<span style="background:' + c + '"></span>'; });
        h += '</div><div class="ticks">';
        REL_BREAKS.forEach(function (b, k) { h += '<span style="left:' + (((k + 1) / REL_SEQ.length) * 100).toFixed(2) + '%">' + b + "</span>"; });
        h += "</div></div>";
      }
      h += '<div class="note">Pew Research Center projection' + (state.year > R.FIRST && state.year < R.LAST ? "; in-between years estimated" : "") + ". Gray: no data.</div>";
      $("legend").innerHTML = h;
      return;
    }
    var sc = MAP.SCALES[state.measure];
    var html = '<div class="title">' + sc.label + " · " + state.year + "</div><div class=\"scale\"><div class=\"bar\">";
    sc.colors.forEach(function (c) { html += '<span style="background:' + c + '"></span>'; });
    // Tick k sits between swatch k and k+1.
    html += '</div><div class="ticks">';
    var n = sc.colors.length;
    sc.breaks.forEach(function (b, k) { html += '<span style="left:' + (((k + 1) / n) * 100).toFixed(2) + '%">' + b + "</span>"; });
    html += "</div></div>";
    if (sc.note) html += '<div class="note">' + sc.note + "</div>";
    if (state.measure === "growth" || state.measure === "migRate") html += '<div class="note">Blue: growing / gaining people. Orange: shrinking / losing people.</div>';
    $("legend").innerHTML = html;
  }

  function showTip(iso, e) {
    var tip = $("tip");
    var c = iso && M.byIso[iso];
    if (!c || !e) { tip.hidden = true; return; }
    if (state.view === "rel") {
      var rc = R.country(iso, state.year), rh = "<b>" + M.places["C:" + iso].name + "</b>";
      if (!rc) rh += '<div class="m">No Pew data</div>';
      else {
        var order = R.GROUPS.map(function (g, k) { return k; }).sort(function (a, b) { return rc.shares[b] - rc.shares[a]; });
        var show = state.rel === "largest" ? order.slice(0, 3) : [R.GROUPS.indexOf(state.rel)];
        rh += show.map(function (k) {
          return '<div class="v">' + fmtShare(rc.shares[k]) + ' <span class="m">' + R.NAMES[R.GROUPS[k]].toLowerCase() + "</span></div>";
        }).join("") + '<div class="m">' + state.year + ", Pew projection</div>";
      }
      placeTip(tip, rh, e);
      return;
    }
    var sc = MAP.SCALES[state.measure];
    var v = valueAt(iso);
    var run = state.year > M.BASE ? M.runFor(c) : null;
    var pop = M.countryValue(c, "pop", state.year);
    var html = "<b>" + M.places["C:" + iso].name + "</b>" +
      '<div class="v">' + (v == null || !isFinite(v) ? "no data" : sc.fmt(v)) + ' <span class="m">' + sc.label.toLowerCase() + "</span></div>" +
      '<div class="m">' + fmtPop(pop) + " people in " + state.year + "</div>";
    if (run) html += '<div class="tag">Your scenario</div>';
    placeTip(tip, html, e);
  }
  function fmtShare(v) { return v < 0.1 ? "<0.1%" : v.toFixed(1) + "%"; }
  function placeTip(tip, html, e) {
    tip.innerHTML = html;
    tip.hidden = false;
    var wrap = $("mapwrap").getBoundingClientRect();
    var x = e.clientX - wrap.left + 14, y = e.clientY - wrap.top + 14;
    if (x + tip.offsetWidth > wrap.width - 6) x = e.clientX - wrap.left - tip.offsetWidth - 14;
    if (y + tip.offsetHeight > wrap.height - 6) y = e.clientY - wrap.top - tip.offsetHeight - 14;
    tip.style.left = Math.max(4, x) + "px";
    tip.style.top = Math.max(4, y) + "px";
  }

  function select(key) {
    if (!M.places[key]) return;
    state.key = key;
    var P = M.places[key];
    MAP.setSelected(key === "W" ? [] : P.members.map(function (c) { return c.iso; }));
    if (P.type === "country") MAP.focus(P.iso);
    renderPanel();
  }

  // ---- Timeline ------------------------------------------------------------

  function renderMarks() {
    var html = "", b = bounds();
    var marks = state.view === "rel" ? [2020, 2030, 2040, 2050, 2060, 2070] : [1950, 2000, 2024, 2050, 2100];
    marks.forEach(function (y) {
      var pct = ((y - b[0]) / (b[1] - b[0])) * 100;
      html += '<span style="left:calc(' + pct + "% + " + (8 - pct * 0.16).toFixed(1) + 'px)"' + (y === 2024 ? ' class="now"' : "") + ">" + (y === 2024 ? "today" : y) + "</span>";
    });
    $("marks").innerHTML = html;
  }
  function setYear(y) {
    var b = bounds();
    y = Math.max(b[0], Math.min(b[1], y));
    state.year = y;
    $("year").value = y;
    $("yearLabel").textContent = y;
    redraw();
  }
  var playTimer = null;
  function togglePlay(on) {
    state.playing = on == null ? !state.playing : on;
    $("play").textContent = state.playing ? "❚❚" : "▶";
    $("play").setAttribute("aria-label", state.playing ? "Pause" : "Play");
    clearInterval(playTimer);
    if (!state.playing) return;
    var b = bounds();
    if (state.year >= b[1]) setYear(b[0]);
    playTimer = setInterval(function () {
      if (state.year >= bounds()[1]) { togglePlay(false); return; }
      setYear(state.year + 1);
    }, state.view === "rel" ? 160 : 90);
  }

  var seriesCache = {};
  function series(key) {
    var v = M.version();
    var hit = seriesCache[key];
    if (hit && hit.v === v) return hit.s;
    var s = M.popSeries(key);
    seriesCache[key] = { v: v, s: s };
    return s;
  }
  function peakOf(arr) {
    var best = 0, at = M.FIRST;
    for (var i = 0; i < arr.length; i++) if (arr[i] > best) { best = arr[i]; at = M.FIRST + i; }
    return { pop: best, year: at };
  }
  function renderWorld() {
    if (state.view === "rel") {
      var w = R.place(M.places.W, state.year);
      var top = R.GROUPS.map(function (g, k) { return k; }).sort(function (a, b) { return w.shares[b] - w.shares[a]; }).slice(0, 4);
      $("worldLine").innerHTML = "World in " + state.year + ": " + top.map(function (k) {
        return R.PLURAL[R.GROUPS[k]] + " <b>" + w.shares[k].toFixed(1) + "%</b>";
      }).join(" · ") + " (Pew)";
      return;
    }
    var s = series("W"), i = state.year - M.FIRST;
    var pk = peakOf(s.un);
    var html = "World in " + state.year + ": <b>" + fmtPop(s.un[i]) + "</b>" + (state.year > M.BASE ? " (UN)" : "") +
      " · UN peak " + fmtPop(pk.pop) + " in " + pk.year;
    if (s.scen) {
      var ps = peakOf(s.scen);
      html += ' · <span class="scen">Your scenario: <b class="scen">' + fmtPop(s.scen[i]) + "</b>, " +
        (ps.year >= M.LAST ? "still growing in 2100" : "peak " + fmtPop(ps.pop) + " in " + ps.year) + "</span>";
    }
    $("worldLine").innerHTML = html;
  }

  // ---- Place panel ---------------------------------------------------------

  function kindText(P) {
    var n = P.members.length;
    if (P.type === "world") return n + " countries and areas";
    if (P.type === "country") {
      var parent = M.places[P.parent];
      return "Country or area · " + parent.name;
    }
    return (P.type === "region" ? "Region" : "Subregion") + " · " + n + " countries and areas";
  }

  function renderCrumbs() {
    var lin = M.lineage(state.key);
    $("crumbs").innerHTML = lin.slice(0, -1).map(function (k) {
      return '<button data-key="' + k + '">' + M.places[k].name + '</button><span class="sep">›</span>';
    }).join("") + "<span>" + M.places[state.key].name + "</span>";
  }

  function renderPanel() {
    var P = M.places[state.key], y = state.year, i = y - M.FIRST;
    renderCrumbs();
    $("placeName").textContent = P.name;
    $("placeKind").textContent = kindText(P);
    $("popPanel").hidden = state.view === "rel";
    $("relPanel").hidden = state.view !== "rel";
    if (state.view === "rel") { renderReligion(P, y); return; }
    var s = series(state.key);
    var cur = s.scen || s.un;
    // With a scenario, the headline is the scenario and the UN is the comparison.
    var useScen = s.scen && y > M.BASE;
    var main = useScen ? s.scen : s.un;
    $("pPop").textContent = fmtPop(main[i]);
    var g = i > 0 ? (main[i] / main[i - 1] - 1) * 100 : null;
    var gEl = $("pGrowth");
    if (g == null) { gEl.textContent = ""; }
    else {
      gEl.textContent = (g >= 0 ? "▲ " : "▼ ") + fmtPct(g) + " a year";
      gEl.className = "gr " + (g >= 0.05 ? "up" : g <= -0.05 ? "down" : "");
    }
    var sub = "";
    if (g != null) {
      var yrs = 70 / Math.abs(g); // rule of 70
      yrs = yrs > 100 ? Math.round(yrs / 10) * 10 : Math.round(yrs);
      if (Math.abs(g) < 0.05) sub = "About stable in " + y + ".";
      else if (g > 0) sub = "At this rate it would double in about " + yrs + " years.";
      else sub = "At this rate it would halve in about " + yrs + " years.";
    }
    if (y > M.BASE) sub += useScen ? " Your scenario." : " UN projection.";
    $("pSub").textContent = sub;
    if (useScen) {
      var diff = (s.scen[i] / s.un[i] - 1) * 100;
      $("pScen").textContent = "UN projection: " + fmtPop(s.un[i]) + ". Yours is " +
        (Math.abs(diff) < 0.05 ? "about the same." : Math.abs(diff).toFixed(Math.abs(diff) < 10 ? 1 : 0) + "% " + (diff > 0 ? "higher." : "lower."));
    } else $("pScen").textContent = "";
    $("keyScen").hidden = !s.scen;

    drawPopChart(s, y);
    renderPyramid(P, y);
    renderStats(P, y, cur);
    renderControls();
  }

  function renderStats(P, y, cur) {
    var sm;
    if (P.type !== "country" && !ready && y >= M.BASE) {
      // Before the regional pyramids are computed: the UN's own numbers.
      var u = P.un, i = y - M.FIRST;
      sm = { tfr: u.tfr[i], e0: u.e0[i], migRate: u.migRate[i], median: u.median[i], workers: null, replacement: null };
    } else sm = M.summary(state.key, y);
    var pk = peakOf(cur);
    var stats = [
      ["Children per woman", sm.tfr != null ? sm.tfr.toFixed(2) : "–", sm.replacement ? "Replacement ≈ " + sm.replacement.toFixed(2) : ""],
      ["Life expectancy at birth", sm.e0 != null ? sm.e0.toFixed(1) + " yrs" : "–", ""],
      ["Net migration", sm.migRate != null ? signed(sm.migRate) : "–", "per 1,000 people a year"],
      ["Median age", sm.median != null ? sm.median.toFixed(1) + " yrs" : "–", "half are older"],
      ["Working-age per 65+", sm.workers != null && isFinite(sm.workers) ? sm.workers.toFixed(1) : "–", "people 15–64 for each person 65+"],
      ["Peak population", fmtPop(pk.pop), pk.year >= M.LAST ? "still growing in 2100" : "in " + pk.year + (pk.year <= M.BASE ? " (already past)" : "")],
    ];
    $("statsTitle").textContent = "Numbers in " + y + (M.hasScenario(state.key) && y > M.BASE ? " (your scenario)" : "");
    $("stats").innerHTML = stats.map(function (s) {
      return '<div class="stat"><div class="l">' + s[0] + '</div><div class="n">' + s[1] + '</div><div class="h">' + s[2] + "</div></div>";
    }).join("");
  }

  // ---- Religion panel ------------------------------------------------------

  function stackBar(label, d, now) {
    var segs = d ? R.GROUPS.map(function (g, k) {
      return '<span style="width:' + d.shares[k].toFixed(2) + "%;background:" + R.COLORS[g] + '" title="' + R.NAMES[g] + " " + fmtShare(d.shares[k]) + '"></span>';
    }).join("") : "";
    return '<div class="rbar' + (now ? " now" : "") + '"><b>' + label + '</b><div class="stack">' + segs + "</div></div>";
  }

  function renderReligion(P, y) {
    var a = R.place(P, R.FIRST), b = R.place(P, R.LAST), cur = R.place(P, y);
    if (!cur) {
      $("rSub").textContent = "Pew doesn't publish religion figures for " + P.name + ".";
      $("rBars").innerHTML = "";
      $("rTab").innerHTML = "";
      $("rKey").innerHTML = "";
      return;
    }
    var big = R.largest(cur.shares);
    var sub = "Largest group in " + y + ": " + R.PLURAL[R.GROUPS[big]] + " (" + fmtShare(cur.shares[big]) + ").";
    if (cur.summed) sub += " Added up from Pew's figures for " + cur.covered + " of its " + cur.total + " countries and areas.";
    $("rSub").textContent = sub;
    $("rTitle").textContent = "Religious makeup";
    var bars = stackBar(R.FIRST, a, y === R.FIRST);
    if (y !== R.FIRST && y !== R.LAST) bars += stackBar(y, cur, true);
    bars += stackBar(R.LAST, b, y === R.LAST);
    $("rBars").innerHTML = bars;
    $("rKey").innerHTML = R.GROUPS.map(function (g) { return '<span><i style="background:' + R.COLORS[g] + '"></i>' + R.PLURAL[g] + "</span>"; }).join("");
    // Largest in 2020 first.
    var rows = R.GROUPS.map(function (g, k) { return k; }).sort(function (p, q) { return a.shares[q] - a.shares[p]; });
    $("rTab").innerHTML = "<tr><th>Group</th><th class=\"num\">2020</th><th class=\"num\">2070</th><th class=\"num\">Change</th></tr>" +
      rows.map(function (k) {
        var d = b.shares[k] - a.shares[k];
        var ch = Math.abs(d) < 0.1 ? "–" : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(1) + " pts";
        return '<tr><td><i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:' + R.COLORS[R.GROUPS[k]] + '"></i>' +
          R.NAMES[R.GROUPS[k]] + '</td><td class="num">' + fmtShare(a.shares[k]) + '</td><td class="num">' + fmtShare(b.shares[k]) + '</td><td class="num">' + ch + "</td></tr>";
      }).join("");
  }

  // ---- Charts --------------------------------------------------------------

  function setupCanvas(cv) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  function niceStep(v) {
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var steps = [1, 2, 2.5, 5, 10];
    for (var k = 0; k < steps.length; k++) if (steps[k] * p >= v) return steps[k] * p;
    return 10 * p;
  }

  function drawPopChart(s, year) {
    var g = setupCanvas($("popChart")), ctx = g.ctx;
    var L = 44, R = 8, T = 8, B = 18, W = g.w - L - R, H = g.h - T - B;
    var max = 0;
    for (var i = 0; i < s.un.length; i++) {
      max = Math.max(max, s.un[i]);
      if (s.scen) max = Math.max(max, s.scen[i]);
    }
    if (s.hi95) for (var j = 0; j < s.hi95.length; j++) if (s.hi95[j] != null) max = Math.max(max, s.hi95[j]);
    var stepV = niceStep(max / 4);
    max = Math.ceil((max * 1.02) / stepV) * stepV;
    var nTicks = Math.round(max / stepV);
    var X = function (y) { return L + ((y - M.FIRST) / (M.LAST - M.FIRST)) * W; };
    var Y = function (v) { return T + H - (v / max) * H; };
    // Grid and labels
    ctx.font = "10.5px system-ui, sans-serif";
    ctx.fillStyle = "#8a96ab";
    ctx.strokeStyle = "rgba(140,160,200,.12)";
    ctx.lineWidth = 1;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (var t = 0; t <= nTicks; t++) {
      var v = stepV * t, yy = Math.round(Y(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + W, yy); ctx.stroke();
      ctx.fillText(shortPop(v), L - 5, yy);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    [1950, 2000, 2050, 2100].forEach(function (y) { ctx.fillText(y, Math.min(L + W - 12, X(y)), T + H + 4); });
    // UN 95% range
    if (s.lo95) {
      ctx.beginPath();
      var first = true;
      for (var a = 0; a < s.lo95.length; a++) {
        if (s.lo95[a] == null) continue;
        var ya = s.bandStart + a;
        if (first) { ctx.moveTo(X(ya), Y(s.hi95[a])); first = false; } else ctx.lineTo(X(ya), Y(s.hi95[a]));
      }
      for (var b = s.lo95.length - 1; b >= 0; b--) if (s.lo95[b] != null) ctx.lineTo(X(s.bandStart + b), Y(s.lo95[b]));
      ctx.closePath();
      ctx.fillStyle = "rgba(159,179,209,.18)";
      ctx.fill();
    }
    // Lines
    function line(arr, from, color, width, dash) {
      ctx.beginPath();
      for (var k = from - M.FIRST; k < arr.length; k++) {
        var px = X(M.FIRST + k), py = Y(arr[k]);
        if (k === from - M.FIRST) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    line(s.un, M.FIRST, "#9fb3d1", 1.8);
    if (s.scen) line(s.scen, M.BASE, "#f5a524", 2.2);
    // Year marker
    var xm = Math.round(X(year)) + 0.5;
    ctx.beginPath(); ctx.moveTo(xm, T); ctx.lineTo(xm, T + H);
    ctx.strokeStyle = "rgba(229,233,240,.35)"; ctx.lineWidth = 1; ctx.stroke();
    var cur = s.scen && year >= M.BASE ? s.scen : s.un;
    ctx.beginPath(); ctx.arc(xm, Y(cur[year - M.FIRST]), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = s.scen && year >= M.BASE ? "#f5a524" : "#e5e9f0"; ctx.fill();
  }
  function shortPop(k) {
    if (k === 0) return "0";
    if (k >= 1e6) return +(k / 1e6).toFixed(1) + "B";
    if (k >= 1e3) return +(k / 1e3).toFixed(1) + "M";
    if (k >= 1) return +k.toFixed(1) + "K";
    return Math.round(k * 1000) + "";
  }

  function renderPyramid(P, year) {
    var g = setupCanvas($("pyr")), ctx = g.ctx;
    if (P.type !== "country" && !ready && year >= M.BASE) {
      ctx.fillStyle = "#8a96ab";
      ctx.font = "12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Calculating…", g.w / 2, g.h / 2);
      $("pyrTitle").textContent = "People by age";
      return;
    }
    var pyr = M.pyramid(state.key, year);
    $("pyrTitle").textContent = "People by age, " + pyr.year + (pyr.hist && pyr.year !== year ? " (nearest UN estimate)" : "");
    $("keyPyrScen").hidden = !pyr.scen;
    var main = pyr.scen || pyr.un;
    var max = 0;
    for (var k = 0; k < 42; k++) max = Math.max(max, main[k], pyr.scen ? pyr.un[k] : 0);
    if (!max) return;
    var mid = g.w / 2, gap = 15, half = mid - gap - 4, rows = 21, rh = (g.h - 4) / rows;
    var Wd = function (v) { return (v / max) * half; };
    for (var r = 0; r < rows; r++) {
      var yTop = g.h - 2 - (r + 1) * rh;
      var m = main[r], f = main[21 + r];
      ctx.fillStyle = "#5b9bd5";
      ctx.fillRect(mid - gap - Wd(m), yTop + 0.5, Wd(m), rh - 1);
      ctx.fillStyle = "#e07b91";
      ctx.fillRect(mid + gap, yTop + 0.5, Wd(f), rh - 1);
      if (pyr.scen) {
        ctx.strokeStyle = "rgba(229,233,240,.75)";
        ctx.lineWidth = 1;
        ctx.strokeRect(mid - gap - Wd(pyr.un[r]) + 0.5, yTop + 0.5, Wd(pyr.un[r]), rh - 1);
        ctx.strokeRect(mid + gap + 0.5, yTop + 0.5, Wd(pyr.un[21 + r]), rh - 1);
      }
      if (r % 4 === 0) {
        ctx.fillStyle = "#8a96ab";
        ctx.font = "10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(r === 20 ? "100+" : r * 5, mid, yTop + rh / 2);
      }
    }
  }

  // ---- Controls ------------------------------------------------------------

  function inheritedFrom(field) {
    if (field in M.ownChanges(state.key)) return null;
    var lin = M.lineage(state.key).slice(0, -1).reverse();
    for (var k = 0; k < lin.length; k++) if (field in M.ownChanges(lin[k])) return M.places[lin[k]].name;
    return null;
  }
  function inhNote(fields) {
    for (var k = 0; k < fields.length; k++) {
      var from = inheritedFrom(fields[k]);
      if (from) return "Set for " + from + ". A change here applies to " + M.places[state.key].name + " only.";
    }
    return "";
  }

  function renderControls() {
    var P = M.places[state.key], s = M.settingsFor(state.key);
    var scope = P.type === "world" ? "Changes apply to <b>every country</b> unless a country or region has its own." :
      P.type === "country" ? "Changes apply to <b>" + P.name + "</b>." :
      "Changes apply to <b>every country in " + P.name + "</b> (" + P.members.length + ").";
    $("scope").innerHTML = scope;

    $("fertMode").value = s.fertMode;
    $("fertDelta").hidden = s.fertMode !== "un";
    $("fertTarget").hidden = s.fertMode !== "target";
    $("fertDelta").value = s.fertDelta;
    $("fertTarget").value = s.fertTarget;
    $("fertVal").textContent =
      s.fertMode === "un" ? (s.fertDelta ? "UN " + signed(s.fertDelta) + " by 2050" : "UN path") :
      s.fertMode === "target" ? s.fertTarget.toFixed(1) + " by 2050" :
      s.fertMode === "hold" ? "today's level" : "replacement";
    $("fertInh").textContent = inhNote(["fertMode", "fertDelta", "fertTarget"]);

    $("lifeDelta").value = s.lifeDelta;
    $("lifeHold").checked = s.lifeHold;
    $("lifeVal").textContent = (s.lifeHold ? "frozen" : "UN path") + (s.lifeDelta ? " " + signed(s.lifeDelta, 0) + " yrs" : "");
    $("lifeInh").textContent = inhNote(["lifeDelta", "lifeHold"]);

    $("mig").value = s.mig;
    $("migVal").textContent = s.mig === 0 ? "closed borders" : Math.round(s.mig * 100) + "% of UN";
    $("migInh").textContent = inhNote(["mig"]);

    $("mac").value = s.mac;
    $("macVal").textContent = s.mac ? "+" + s.mac + " yrs" : "UN path";
    $("srbNatural").checked = s.srbNatural;
    $("shockType").value = s.shockType;
    $("shockRow").hidden = !s.shockType;
    $("shockYear").value = s.shockYear;
    $("shockSize").value = s.shockSize;
    $("shockYearVal").textContent = s.shockYear;
    var pand = s.shockType === "pandemic";
    $("shockSize").max = pand ? 20 : 1;
    $("shockSize").step = pand ? 1 : 0.1;
    $("shockSizeLab").textContent = pand ? "Extra deaths per 1,000 people" : "Children per woman " + (s.shockType === "bust" ? "fewer" : "more");
    $("shockSizeVal").textContent = pand ? s.shockSize : (+s.shockSize).toFixed(1);

    $("resetPlace").disabled = !Object.keys(M.ownChanges(state.key)).length;
    $("resetAll").disabled = !M.changedPlaces().length;
    renderChanges();
  }

  function describe(key) {
    var c = M.ownChanges(key), out = [];
    var t = function (field, text) { out.push({ field: field, text: text }); };
    if ("fertMode" in c) t("fertMode", c.fertMode === "hold" ? "children per woman held at today's level" :
      c.fertMode === "replacement" ? "replacement-level fertility" : (c.fertTarget != null ? c.fertTarget : M.DEFAULTS.fertTarget).toFixed(1) + " children per woman by 2050");
    if ("fertDelta" in c) t("fertDelta", signed(c.fertDelta) + " children per woman");
    if ("lifeHold" in c) t("lifeHold", "life expectancy frozen");
    if ("lifeDelta" in c) t("lifeDelta", signed(c.lifeDelta, 0) + " yrs life expectancy");
    if ("mig" in c) t("mig", c.mig === 0 ? "closed borders" : Math.round(c.mig * 100) + "% migration");
    if ("mac" in c) t("mac", "mothers +" + c.mac + " yrs older");
    if ("srbNatural" in c) t("srbNatural", "natural boys-to-girls ratio");
    if ("shockType" in c) t("shockType", c.shockType + " in " + M.settingsFor(key).shockYear);
    return out;
  }
  function renderChanges() {
    var keys = M.changedPlaces();
    if (!keys.length) { $("changes").innerHTML = ""; return; }
    var html = '<div class="note" style="margin-bottom:4px">Your changes:</div>';
    keys.forEach(function (k) {
      describe(k).forEach(function (d) {
        html += '<span class="chip"><span>' + M.places[k].name + ": " + d.text + '</span><button aria-label="Remove" data-key="' + k + '" data-field="' + d.field + '">×</button></span>';
      });
    });
    $("changes").innerHTML = html;
  }

  function change(field, value) {
    M.set(state.key, field, value);
    scheduleRedraw();
  }

  var pending = false;
  function scheduleRedraw() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; redraw(); });
  }
  function redraw() {
    colorMap();
    renderLegend();
    renderWorld();
    renderPanel();
  }

  // ---- Find a place --------------------------------------------------------

  var findItems = [], findSel = -1;
  function renderFind() {
    var q = $("findInput").value.trim().toLowerCase();
    var list = $("findList");
    if (!q) { list.hidden = true; $("findInput").setAttribute("aria-expanded", "false"); return; }
    findItems = M.order.filter(function (k) {
      var P = M.places[k];
      return P.name.toLowerCase().indexOf(q) >= 0 || (P.fullName && P.fullName.toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) {
      var pa = M.places[a].name.toLowerCase().indexOf(q) === 0 ? 0 : 1, pb = M.places[b].name.toLowerCase().indexOf(q) === 0 ? 0 : 1;
      return pa - pb;
    }).slice(0, 12);
    findSel = findItems.length ? 0 : -1;
    list.innerHTML = findItems.map(function (k, n) {
      var P = M.places[k];
      var kind = P.type === "country" ? "" : P.type === "world" ? "" : " <small>" + (P.type === "region" ? "region" : "subregion") + "</small>";
      return '<li role="option" id="fi' + n + '" data-key="' + k + '" aria-selected="' + (n === findSel) + '">' + P.name + kind + "</li>";
    }).join("") || '<li aria-disabled="true"><small>No match</small></li>';
    list.hidden = false;
    $("findInput").setAttribute("aria-expanded", "true");
  }
  function pick(k) {
    $("findInput").value = "";
    $("findList").hidden = true;
    $("findInput").setAttribute("aria-expanded", "false");
    select(k);
  }

  // ---- Wire up -------------------------------------------------------------

  function bind() {
    $("measure").addEventListener("change", function (e) {
      if (state.view === "rel") state.rel = e.target.value; else state.measure = e.target.value;
      redraw();
    });
    $("vPop").addEventListener("click", function () { setDataView("pop"); });
    $("vRel").addEventListener("click", function () { setDataView("rel"); });
    $("vFlat").addEventListener("click", function () { setView("flat"); });
    $("vGlobe").addEventListener("click", function () { setView("globe"); });
    $("zIn").addEventListener("click", function () { MAP.zoomBy(1.5); });
    $("zOut").addEventListener("click", function () { MAP.zoomBy(1 / 1.5); });
    $("year").addEventListener("input", function (e) { togglePlay(false); setYear(+e.target.value); });
    $("play").addEventListener("click", function () { togglePlay(); });
    $("crumbs").addEventListener("click", function (e) { var k = e.target.getAttribute("data-key"); if (k) select(k); });

    $("findInput").addEventListener("input", renderFind);
    $("findInput").addEventListener("keydown", function (e) {
      if ($("findList").hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        findSel = Math.max(0, Math.min(findItems.length - 1, findSel + (e.key === "ArrowDown" ? 1 : -1)));
        Array.prototype.forEach.call($("findList").children, function (li, n) { li.setAttribute("aria-selected", n === findSel); });
      } else if (e.key === "Enter" && findSel >= 0) { e.preventDefault(); pick(findItems[findSel]); }
      else if (e.key === "Escape") { $("findInput").value = ""; renderFind(); }
    });
    $("findList").addEventListener("mousedown", function (e) {
      var li = e.target.closest("li[data-key]");
      if (li) { e.preventDefault(); pick(li.getAttribute("data-key")); }
    });
    $("findInput").addEventListener("blur", function () { setTimeout(function () { $("findList").hidden = true; }, 150); });

    $("fertMode").addEventListener("change", function (e) {
      M.set(state.key, "fertMode", e.target.value);
      if (e.target.value !== "un") M.set(state.key, "fertDelta", 0);
      scheduleRedraw();
    });
    $("fertDelta").addEventListener("input", function (e) { change("fertDelta", Math.round(+e.target.value * 10) / 10); });
    $("fertTarget").addEventListener("input", function (e) { change("fertTarget", Math.round(+e.target.value * 10) / 10); });
    $("lifeDelta").addEventListener("input", function (e) { change("lifeDelta", +e.target.value); });
    $("lifeHold").addEventListener("change", function (e) { change("lifeHold", e.target.checked); });
    $("mig").addEventListener("input", function (e) { change("mig", Math.round(+e.target.value * 10) / 10); });
    $("migOff").addEventListener("click", function () { change("mig", 0); });
    $("migUn").addEventListener("click", function () { change("mig", 1); });
    $("momentum").addEventListener("click", function () {
      M.set(state.key, "fertMode", "replacement");
      M.set(state.key, "fertDelta", 0);
      M.set(state.key, "mig", 0);
      M.set(state.key, "lifeHold", true);
      M.set(state.key, "lifeDelta", 0);
      scheduleRedraw();
    });
    $("mac").addEventListener("input", function (e) { change("mac", +e.target.value); });
    $("srbNatural").addEventListener("change", function (e) { change("srbNatural", e.target.checked); });
    $("shockType").addEventListener("change", function (e) {
      var v = e.target.value;
      M.set(state.key, "shockType", v);
      M.set(state.key, "shockSize", v === "pandemic" ? 5 : v ? 0.5 : 0);
      if (!v) M.set(state.key, "shockYear", M.DEFAULTS.shockYear);
      scheduleRedraw();
    });
    $("shockYear").addEventListener("input", function (e) { change("shockYear", +e.target.value); });
    $("shockSize").addEventListener("input", function (e) { change("shockSize", +e.target.value); });
    $("resetPlace").addEventListener("click", function () { M.reset(state.key); scheduleRedraw(); });
    $("resetAll").addEventListener("click", function () { M.reset(); scheduleRedraw(); });
    $("changes").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-field]");
      if (!b) return;
      var k = b.getAttribute("data-key"), f = b.getAttribute("data-field");
      M.set(k, f, M.DEFAULTS[f]);
      if (f === "fertMode") M.set(k, "fertTarget", M.DEFAULTS.fertTarget);
      if (f === "shockType") { M.set(k, "shockYear", M.DEFAULTS.shockYear); M.set(k, "shockSize", M.DEFAULTS.shockSize); }
      scheduleRedraw();
    });
    window.addEventListener("resize", function () { renderPanel(); });
  }

  var POP_OPTIONS = $("measure").innerHTML;
  function setDataView(v) {
    if (v === state.view) return;
    togglePlay(false);
    if (v === "rel") state.popYear = state.year;
    state.view = v;
    $("vPop").setAttribute("aria-pressed", v === "pop");
    $("vRel").setAttribute("aria-pressed", v === "rel");
    var sel = $("measure");
    if (v === "rel") {
      sel.innerHTML = '<option value="largest">Largest group</option>' + R.GROUPS.map(function (g) {
        return '<option value="' + g + '">Share ' + (g === "unaffiliated" ? "religiously unaffiliated" : g === "other" ? "other religions" : R.NAMES[g]) + "</option>";
      }).join("");
      sel.value = state.rel;
    } else {
      sel.innerHTML = POP_OPTIONS;
      sel.value = state.measure;
    }
    var b = bounds();
    $("year").min = b[0];
    $("year").max = b[1];
    renderMarks();
    setYear(v === "rel" ? Math.max(R.FIRST, Math.min(R.LAST, state.year)) : state.popYear);
  }

  function setView(v) {
    $("vFlat").setAttribute("aria-pressed", v === "flat");
    $("vGlobe").setAttribute("aria-pressed", v === "globe");
    MAP.setView(v);
    if (v === "globe" && M.places[state.key].type === "country") MAP.focus(M.places[state.key].iso);
  }

  function start() {
    renderMarks();
    bind();
    MAP.init($("map"), {
      onHover: function (iso, e) { showTip(iso, e); },
      onClick: function (iso, e) {
        $("tip").hidden = true;
        select(iso && M.places["C:" + iso] ? "C:" + iso : "W");
        // No hover on touch screens: show the country's numbers on tap.
        if (e && e.pointerType === "touch" && iso) showTip(iso, e);
      },
    });
    $("loading").hidden = true;
    setYear(state.year);
    // Compute the UN path for every country in the background (for regional
    // pyramids and the workers-per-retiree map), then refresh.
    setTimeout(function () {
      M.warmUp(function () { ready = true; redraw(); });
    }, 50);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

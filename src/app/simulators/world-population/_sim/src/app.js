// The page: map, timeline, place panel and what-if controls. Numbers come from
// MODEL (model.js); the map is drawn by MAP (map.js).
"use strict";

(function () {
  var M = MODEL, D = WPS_DATA;
  var C = THEME.c, CATS = THEME.CATS;
  var $ = function (id) { return document.getElementById(id); };
  var R = RELIGION, E = ETHNICITY;
  // view: "pop" (population), "rel" (religion) or "eth" (race and ethnicity).
  // rel: "largest" or a group. eth: a key of ETHNICITY.MEASURES.
  // The year it is now: where the timeline opens, and its "today" mark.
  var TODAY = Math.max(M.BASE + 1, Math.min(M.LAST, new Date().getFullYear()));
  var state = { view: "pop", measure: "growth", rel: "largest", eth: "largest", bubbles: false, year: TODAY, popYear: TODAY, key: "W", playing: false };
  var REL_BREAKS = [1, 5, 10, 25, 50, 75, 90];
  var REL_SEQ = MAP.SCALES.e0.colors;
  /** Timeline range for the current view and measure, or null when the measure doesn't change over time. */
  function bounds() {
    if (state.view === "rel") return [R.FIRST, R.LAST];
    if (state.view === "eth") return state.bubbles ? BUB_YEARS : E.MEASURES[state.eth].years || null;
    return [M.FIRST, M.LAST];
  }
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
    if (!c) return C.nodata;
    if (state.rel === "largest") return R.COLORS[R.GROUPS[R.largest(c.shares)]];
    var v = c.shares[R.GROUPS.indexOf(state.rel)], k = 0;
    while (k < REL_BREAKS.length && v >= REL_BREAKS[k]) k++;
    return REL_SEQ[k];
  }
  function colorMap() {
    var cache = {};
    MAP.setColors(function (iso) {
      if (!(iso in cache)) cache[iso] = state.view === "rel" ? relColor(iso) :
        state.view === "eth" ? (E.colorFor(state.eth, E.value(iso, state.eth, state.year)) || C.nodata) :
        MAP.colorFor(state.measure, valueAt(iso));
      return cache[iso];
    });
  }
  function renderLegend() {
    if (state.view === "eth") { $("legend").innerHTML = state.bubbles ? bubLegend() : ethLegend(); return; }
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
    if (state.measure === "growth" || state.measure === "migRate") html += '<div class="note">Blue: growing / gaining people. Brown: shrinking / losing people.</div>';
    $("legend").innerHTML = html;
  }

  function showTip(iso, e) {
    var tip = $("tip");
    var c = iso && M.byIso[iso];
    if (!c || !e) { tip.hidden = true; return; }
    if (state.view === "eth") { placeTip(tip, ethTip(iso), e); return; }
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
    if (!b) { $("marks").innerHTML = ""; return; }
    var marks = state.view === "rel" ? [2020, 2030, 2040, 2050, 2060, 2070] :
      state.view === "eth" ? (state.bubbles ? [1990, 2000, 2013] : state.eth === "diversity" ? [1950, 1970, 1990, 2013] : [1990, 2000, 2010, 2024]) :
      [1950, 2000, TODAY, 2050, 2100];
    marks.forEach(function (y) {
      var pct = ((y - b[0]) / (b[1] - b[0])) * 100;
      var today = y === TODAY && state.view === "pop";
      html += '<span style="left:calc(' + pct + "% + " + (8 - pct * 0.16).toFixed(1) + 'px)"' + (today ? ' class="now"' : "") + ">" + (today ? "today" : y) + "</span>";
    });
    $("marks").innerHTML = html;
  }
  function setYear(y) {
    var b = bounds();
    if (!b) { redraw(); return; }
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
    var b = bounds();
    if (!b) state.playing = false;
    if (!state.playing) return;
    if (state.year >= b[1]) setYear(b[0]);
    playTimer = setInterval(function () {
      if (state.year >= bounds()[1]) { togglePlay(false); return; }
      setYear(state.year + 1);
    }, state.view === "pop" ? 90 : 160);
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
    if (state.view === "eth") { $("worldLine").innerHTML = ethWorldLine(); return; }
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
    $("popPanel").hidden = state.view !== "pop";
    $("relPanel").hidden = state.view !== "rel";
    $("ethPanel").hidden = state.view !== "eth";
    if (state.view === "rel") { renderReligion(P, y); return; }
    if (state.view === "eth") { renderEthnicity(P, y); return; }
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
    var t = TODAY - M.FIRST, more = main[i] - cur[t];
    $("pSince").textContent = y === TODAY ? "" : fmtPop(Math.abs(more)) + (more >= 0 ? " more" : " fewer") + " people than in " + TODAY +
      " (" + signed((main[i] / cur[t] - 1) * 100, 1) + "%).";
    if (useScen) {
      var diff = (s.scen[i] / s.un[i] - 1) * 100;
      $("pScen").textContent = "UN projection: " + fmtPop(s.un[i]) + ". Yours is " +
        (Math.abs(diff) < 0.05 ? "about the same." : Math.abs(diff).toFixed(Math.abs(diff) < 10 ? 1 : 0) + "% " + (diff > 0 ? "higher." : "lower."));
    } else $("pScen").textContent = "";
    $("keyScen").hidden = !s.scen;

    drawPopChart(s, y);
    renderPyramid(P, y);
    renderAges(P, y);
    renderStats(P, y, cur);
    renderControls();
  }

  /** A table cell with a share and, under it, how many people that is. */
  function shareCell(share, people) {
    return '<td class="num now">' + fmtShare(share) + "<small>" + (share < 0.1 ? "&nbsp;" : shortPop(people >= 10 && people < 1000 ? Math.round(people) : people)) + "</small></td>";
  }
  function ptsChange(d) { return d == null || Math.abs(d) < 0.05 ? "–" : signed(d) + " pts"; }

  // Age bands of the pyramid's 21 five-year groups (first, one past the last).
  var AGE_BANDS = [["Under 15", 0, 3], ["15 to 64", 3, 13], ["65 and over", 13, 21]];
  function ageBands(key, year) {
    var pyr = M.pyramid(key, year), g = pyr.scen || pyr.un, total = 0;
    var people = AGE_BANDS.map(function (b) {
      var n = 0;
      for (var k = b[1]; k < b[2]; k++) n += g[k] + g[21 + k];
      total += n;
      return n;
    });
    return { year: pyr.year, people: people, total: total };
  }
  var agesNow = { sig: "" }; // this year's bands, the table's fixed column
  /** Share and number of people in each age band, this year and in the year on the timeline. */
  function renderAges(P, y) {
    if (P.type !== "country" && !ready) { $("ageTab").innerHTML = ""; return; }
    var sig = state.key + "|" + M.version();
    if (agesNow.sig !== sig) agesNow = { sig: sig, d: ageBands(state.key, TODAY) };
    var a = agesNow.d, b = ageBands(state.key, y);
    if (!a.total || !b.total) { $("ageTab").innerHTML = ""; return; }
    $("ageTab").innerHTML = '<tr><th>Age</th><th class="num">' + TODAY + '</th><th class="num now">' + b.year + '</th><th class="num">vs ' + TODAY + "</th></tr>" +
      AGE_BANDS.map(function (band, k) {
        var sa = (a.people[k] / a.total) * 100, sb = (b.people[k] / b.total) * 100;
        return "<tr><td>" + band[0] + '</td><td class="num">' + fmtShare(sa) + "</td>" + shareCell(sb, b.people[k]) + '<td class="num">' + ptsChange(sb - sa) + "</td></tr>";
      }).join("");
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
    var bars = stackBar(R.FIRST, a, false);
    bars += stackBar(y, cur, true) + stackBar(R.LAST, b, false);
    $("rBars").innerHTML = bars;
    $("rKey").innerHTML = R.GROUPS.map(function (g) { return '<span><i style="background:' + R.COLORS[g] + '"></i>' + R.PLURAL[g] + "</span>"; }).join("");
    // Largest in 2020 first.
    var rows = R.GROUPS.map(function (g, k) { return k; }).sort(function (p, q) { return a.shares[q] - a.shares[p]; });
    $("rTab").innerHTML = "<tr><th>Group</th><th class=\"num\">" + R.FIRST + "</th><th class=\"num now\">" + y + "</th><th class=\"num\">Change</th><th class=\"num\">" + R.LAST + "</th></tr>" +
      rows.map(function (k) {
        return '<tr><td><i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:' + R.COLORS[R.GROUPS[k]] + '"></i>' +
          R.NAMES[R.GROUPS[k]] + '</td><td class="num">' + fmtShare(a.shares[k]) + "</td>" + shareCell(cur.shares[k], (cur.pop * cur.shares[k]) / 100) +
          '<td class="num">' + ptsChange(cur.shares[k] - a.shares[k]) + '</td><td class="num">' + fmtShare(b.shares[k]) + "</td></tr>";
      }).join("");
    $("rTabNote").textContent = "The highlighted column follows the timeline: share, and number of people under it. Change is since " + R.FIRST +
      ". Pew publishes " + R.FIRST + " and " + R.LAST + "; the years between are straight-line estimates.";
  }

  // ---- Race and ethnicity view ---------------------------------------------

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; });
  }
  function popAt(iso, y) {
    var c = M.byIso[iso];
    return c ? M.countryValue(c, "pop", Math.max(M.FIRST, Math.min(M.LAST, y))) : 0;
  }
  function ethYearText() {
    var m = E.MEASURES[state.eth];
    return m.years ? " · " + state.year : "";
  }
  function fmtEth(measure, v) {
    if (v == null) return "no data";
    if (measure === "diversity") return v.toFixed(2);
    if (measure === "source") return E.SOURCES[v].label;
    return (v < 0.1 ? "<0.1" : v < 10 ? v.toFixed(1) : Math.round(v)) + "%";
  }

  function ethLegend() {
    var m = E.MEASURES[state.eth], h = '<div class="title">' + m.label + ethYearText() + "</div>";
    if (state.eth === "source") {
      h += '<div class="cats">' + Object.keys(E.SOURCES).map(function (k) {
        return '<span><i style="background:' + E.SOURCES[k].color + '"></i>' + E.SOURCES[k].label + "</span>";
      }).join("") + "</div>";
      h += '<div class="note">Gray: no data. Research estimates: Ethnic Power Relations and the Historical Index of Ethnic Fractionalization.</div>';
      return h;
    }
    var n = E.SEQ.length;
    h += '<div class="scale"><div class="bar">';
    for (var k = 0; k < n; k++) h += '<span style="background:' + (state.eth === "largest" ? E.SEQ[n - 1 - k] : E.SEQ[k]) + '"></span>';
    h += '</div><div class="ticks">';
    m.breaks.forEach(function (b, k) { h += '<span style="left:' + (((k + 1) / n) * 100).toFixed(2) + '%">' + b + "</span>"; });
    h += '</div></div><div class="note">' + m.note + " Gray: no data.</div>";
    return h;
  }

  function ethTip(iso) {
    var c = E.country(iso) || {}, v = E.value(iso, state.eth, state.year);
    var h = "<b>" + esc(M.places["C:" + iso].name) + "</b>";
    h += '<div class="v">' + fmtEth(state.eth, v) + (state.eth !== "source" && v != null ? ' <span class="m">' + E.MEASURES[state.eth].short + "</span>" : "") + "</div>";
    var lg = state.eth === "largest" && E.largestAt(iso, state.year);
    if (lg) h += '<div class="m">' + esc(lg[0]) + " · " + (lg[2] === "EPR 2021" ? "research estimate" : lg[2]) + "</div>";
    else if ((state.eth === "afro" || state.eth === "indig") && v != null) h += '<div class="m">census ' + E.latestOf(c.latam[state.eth]).year + "</div>";
    else if (E.MEASURES[state.eth].years && v != null) h += '<div class="m">' + state.year + "</div>";
    return h;
  }

  function ethWorldLine() {
    var y = state.year, s = E.summary(M.places.W, y, function (iso) { return popAt(iso, y); });
    var dy = Math.min(y, E.HIEF_LAST), fy = Math.max(E.MIG_YEARS[0], Math.min(E.MIG_YEARS[E.MIG_YEARS.length - 1], y));
    return "World: diversity score <b>" + s.diversity.toFixed(2) + "</b> (" + dy + ", people-weighted average of countries) · born in another country <b>" +
      s.foreign.toFixed(1) + "%</b> (" + fy + ", UN)";
  }

  var CONCEPT_TEXT = {
    ethnicity: "The census asks about ethnicity (sometimes called nationality, meaning ethnic group).",
    race: "The census asks about race.",
    ancestry: "The census asks about ancestry. People can give more than one answer, so the groups add up to more than 100%.",
    citizenship: "This table counts citizenship or country of origin, not ethnicity.",
    indigenous: "The census asks whether people belong to an Indigenous or Afro-descendant group; everyone else is counted together.",
  };
  function groupColor(cen, k) {
    var g = cen.groups[k];
    if (g === "All other groups") return E.OTHER_COLOR;
    if (g === "Not stated") return E.UNSTATED_COLOR;
    return E.GROUP_COLORS[k % E.GROUP_COLORS.length];
  }
  function pct(v) { return v == null ? "–" : v < 0.1 ? "<0.1%" : v.toFixed(1) + "%"; }

  var ethCharts = []; // charts to draw after the panel HTML is in place

  /** The timeline's year, or null for a map measure that doesn't change over time. */
  function ethYear() { return E.MEASURES[state.eth].years || state.bubbles ? state.year : null; }

  /** The newest census up to the timeline's year (the first one when the year is before them all). */
  function censusSection(cen) {
    var years = cen.years, first = years[0], last = years[years.length - 1], y = ethYear();
    if (y != null) { last = first; years.forEach(function (cy) { if (cy <= y) last = cy; }); }
    var h = "<h2>In the census" + (years.length === 1 ? ", " + last : "") + "</h2>";
    h += '<div class="note">' + CONCEPT_TEXT[cen.concept] + "</div>";
    if (cen.multi) {
      if (cen.concept !== "ancestry") h += '<div class="note">People can give more than one answer, so the groups add up to more than 100%.</div>';
      h += '<div class="glist" style="margin-top:8px">' + cen.groups.map(function (g, k) {
        var v = cen.values[last][k];
        return '<div class="grow"><span class="gname" title="' + esc(g) + '">' + esc(g) + '</span><span class="gbar"><span style="width:' + Math.min(100, v || 0) + '%"></span></span><span class="gv">' + pct(v) + "</span></div>";
      }).join("") + '</div><div class="note" style="margin-top:4px">Share of people giving each answer, ' + last + ".</div>";
      return h;
    }
    if (cen.overlap) h += '<div class="note">Some people are counted in more than one group, so the shares add up to a little more than 100%.</div>';
    var show = years.length > 4 ? [first].concat(years.slice(-3)) : years;
    if (show.indexOf(last) < 0) show = [first, last].concat(years.slice(-2));
    h += '<div class="rbars" style="margin-top:8px">' + show.map(function (y) {
      var row = cen.values[y];
      return '<div class="rbar' + (y === last ? " now" : "") + '"><b>' + y + '</b><div class="stack">' + cen.groups.map(function (g, k) {
        var v = row[k] || 0;
        return v > 0 ? '<span style="width:' + v.toFixed(2) + "%;background:" + groupColor(cen, k) + '" title="' + esc(g) + " " + pct(v) + '"></span>' : "";
      }).join("") + "</div></div>";
    }).join("") + "</div>";
    var multi = years.length > 1;
    h += '<table class="rtab" style="margin-top:10px"><tr><th>Group</th>' + (multi ? '<th class="num">' + first + "</th>" : "") + '<th class="num now">' + last + "</th>" + (multi ? '<th class="num">Change</th>' : "") + "</tr>";
    cen.groups.forEach(function (g, k) {
      var a = cen.values[first][k], b = cen.values[last][k];
      // Keep a row for any group counted in some census, so rows don't come and go.
      if (!years.some(function (cy) { return cen.values[cy][k]; })) return;
      var d = a != null && b != null ? b - a : null;
      var ch = d == null ? "–" : Math.abs(d) < 0.1 ? "–" : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(1) + " pts";
      h += '<tr><td><i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:' + groupColor(cen, k) + '"></i>' + esc(g) + "</td>" +
        (multi ? '<td class="num">' + pct(a) + "</td>" : "") + '<td class="num now">' + pct(b) + "</td>" + (multi ? '<td class="num">' + ch + "</td>" : "") + "</tr>";
    });
    h += "</table>";
    if (multi) h += '<div class="note" style="margin-top:4px">The highlighted census is the newest one up to the year on the timeline (or the first one, for earlier years). Shares between censuses aren\'t known, so the numbers step from one census to the next.</div>';
    return h;
  }

  function latamSection(l) {
    var ys = {};
    ["afro", "indig"].forEach(function (k) { Object.keys(l[k] || {}).forEach(function (y) { ys[y] = 1; }); });
    var years = Object.keys(ys).map(Number).sort(function (a, b) { return a - b; });
    var h = "<h2>Afro-descendant and Indigenous people</h2>";
    h += '<table class="rtab"><tr><th>Census</th><th class="num">Afro-descendant</th><th class="num">Indigenous</th></tr>' + years.map(function (y) {
      return '<tr><td>' + y + '</td><td class="num">' + pct(l.afro && l.afro[y]) + '</td><td class="num">' + pct(l.indig && l.indig[y]) + "</td></tr>";
    }).join("") + "</table>";
    return h + '<div class="note" style="margin-top:4px">People who identify as Afro-descendant or Indigenous in the census, by each country\'s own categories (IDB).</div>';
  }

  function eprSection(e) {
    var h = "<h2>Politically relevant groups, 2021</h2>";
    h += '<div class="glist">' + e.groups.map(function (g) {
      return '<div class="grow"><span class="gname" title="' + esc(g[0]) + '">' + esc(g[0]) + '</span><span class="gbar"><span style="width:' + Math.min(100, g[1]) + '%"></span></span><span class="gv">' + pct(g[1]) + "</span></div>";
    }).join("") + "</div>";
    h += '<div class="note" style="margin-top:4px">Research estimate from Ethnic Power Relations: groups that matter in national politics, which can be defined by language, religion or caste as well as origin. Together they cover ' +
      Math.min(100, e.cover).toFixed(0) + "% of people" + (e.more ? "; " + e.more + " smaller groups not shown" : "") + ".</div>";
    return h;
  }

  function seriesSection(title, id, xs, vals, fmt, cur, note) {
    var h = "<h2>" + title + "</h2>";
    h += '<div class="big"><span class="pop">' + cur + "</span></div>";
    h += '<canvas class="spark" id="' + id + '"></canvas><div class="note">' + note + "</div>";
    ethCharts.push(function () { lineChart($(id), xs, [{ v: vals, color: C.scen }], { fmt: fmt, marker: state.year }); });
    return h;
  }

  // ---- Over time: estimates, then the official projection (US, Canada, New Zealand) ----------

  // The panel's own year, scenario and play state, reset when another country is selected.
  var ser = { iso: null, year: null, main: null, scen: 0, timer: null };
  var SCEN_NOTES = {
    USA: "The immigration scenarios change how many people move to the United States each year; births and deaths follow the main series.",
    CAN: "Low and high immigration change only immigration. Low and high growth also change births and life expectancy.",
  };
  var AGE_MIX_COLORS = ["#b9d4e4", "#79aecd", "#3c80ad", "#1f5681"];

  function serIndex(p) { return Math.max(0, p.years.indexOf(ser.year)); }
  function isEstimate(p, y) { return p.histEnd != null && y <= p.histEnd; }
  function fmtThousands(v) { return v == null ? "–" : v >= 1000 ? (v / 1000).toFixed(2) + "M" : Math.round(v) + "K"; }

  function overTimeSection(iso, p) {
    if (ser.iso !== iso) {
      togglePanelPlay(false);
      ser.iso = iso;
      ser.scen = 0;
      ser.main = null;
      ser.year = Math.max(p.years[0], Math.min(p.years[p.years.length - 1], TODAY)); // start at today
    }
    var y0 = p.years[0], y1 = p.years[p.years.length - 1];
    // Moving the main timeline moves this one too, where their years meet.
    if (ser.main !== state.year) {
      if (ser.main != null && state.year >= y0 && state.year <= y1) { togglePanelPlay(false); ser.year = state.year; }
      ser.main = state.year;
    }
    var h = "<h2>Over time, " + y0 + "–" + y1 + "</h2>";
    h += '<div class="sctl"><button class="play" id="ePlay" aria-label="Play">▶</button><b id="eYear"></b><span class="ptag" id="eTag"></span>';
    if (p.scen.length > 1) {
      h += '<label class="inline">Scenario <select id="eScen">' + p.scen.map(function (s, k) {
        return '<option value="' + k + '"' + (k === ser.scen ? " selected" : "") + ">" + esc(s.name) + "</option>";
      }).join("") + "</select></label>";
    }
    h += '</div><input type="range" class="pslide" id="eSlide" min="' + y0 + '" max="' + y1 + '" step="1" value="' + ser.year + '" aria-label="Year">';
    h += '<canvas class="chart" id="eProj" aria-label="Groups over time"></canvas>';
    h += '<div class="note" id="eChartNote"></div>';
    h += '<table class="rtab run" id="eTab" style="margin-top:8px"></table>';
    if (p.ages) h += "<h2>Ages, by group</h2><canvas class=\"pyr\" id=\"ePyr\" aria-label=\"Population by age, sex and group\"></canvas><div class=\"note\" id=\"ePyrNote\"></div>";
    if (p.ageMix) h += "<h2>Ages, by group</h2><div id=\"eMix\"></div>";
    var note = esc(p.src) + ". ";
    if (p.histEnd != null) note += "Solid lines are estimates of the past; dashed lines are the projection. ";
    note += p.unit === "thousands" ? "Number of people. People can identify with more than one group, so the groups add up to more than the population. " : "";
    note += "A projection shows where today's trends lead, not a prediction.";
    if (SCEN_NOTES[iso]) note += " " + SCEN_NOTES[iso];
    h += '<div class="note" style="margin-top:6px">' + note + "</div>";
    if (iso === "USA") h += '<div class="note" style="margin-top:4px">The estimates start a new series in 2020, based on the 2020 census, and the projection was made in 2023 from earlier estimates, so the lines can step slightly at 2020 and 2025.</div>';
    ethCharts.push(function () { bindSeries(p); updateSeries(p); });
    return h;
  }

  function bindSeries(p) {
    $("eSlide").addEventListener("input", function (e) { togglePanelPlay(false); ser.year = +e.target.value; updateSeries(p); });
    $("ePlay").addEventListener("click", function () { togglePanelPlay(!ser.timer, p); });
    if ($("eScen")) $("eScen").addEventListener("change", function (e) { ser.scen = +e.target.value; updateSeries(p); });
  }

  function togglePanelPlay(on, p) {
    if (ser.timer) { clearInterval(ser.timer); ser.timer = null; }
    if ($("ePlay")) { $("ePlay").textContent = on ? "❚❚" : "▶"; $("ePlay").setAttribute("aria-label", on ? "Pause" : "Play"); }
    if (!on || !p) return;
    if (ser.year >= p.years[p.years.length - 1]) ser.year = p.years[0];
    ser.timer = setInterval(function () {
      if (!$("eSlide") || state.view !== "eth" || ser.iso !== state.key.slice(2)) { togglePanelPlay(false); return; }
      if (ser.year >= p.years[p.years.length - 1]) { togglePanelPlay(false); return; }
      ser.year++;
      $("eSlide").value = ser.year;
      updateSeries(p);
    }, 140);
  }

  function updateSeries(p) {
    var i = serIndex(p), y = ser.year, s = p.scen[ser.scen], est = isEstimate(p, y);
    $("eYear").textContent = y;
    $("eTag").textContent = est ? "estimate" : "projection" + (p.scen.length > 1 ? ", " + s.name.toLowerCase() : "");
    $("eTag").className = "ptag" + (est ? "" : " proj");
    // Table: each group in the chosen year, and its change since the first year.
    var thousands = p.unit === "thousands";
    var h = "<tr><th>Group</th><th class=\"num\">" + p.years[0] + '</th><th class="num now">' + y + '</th><th class="num">Change</th></tr>';
    p.groups.forEach(function (g, k) {
      var a = s.values[k][0], b = s.values[k][i];
      var d = a != null && b != null ? b - a : null;
      var ch = d == null ? "–" : thousands ? (d >= 0 ? "+" : "−") + fmtThousands(Math.abs(d)) :
        Math.abs(d) < 0.1 ? "–" : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(1) + " pts";
      h += '<tr><td><i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:' + E.GROUP_COLORS[k % E.GROUP_COLORS.length] + '"></i>' + esc(g) + "</td>" +
        '<td class="num">' + (thousands ? fmtThousands(a) : pct(a)) + '</td><td class="num now">' + (thousands ? fmtThousands(b) : pct(b)) + '</td><td class="num">' + ch + "</td></tr>";
    });
    $("eTab").innerHTML = h;
    drawSeriesChart($("eProj"), p, y);
    $("eChartNote").textContent = thousands ? "Number of people in each group." : "Share of the population in each group.";
    if (p.ages) drawPyramid($("ePyr"), p, i);
    if (p.ageMix) renderAgeMix(p, i);
  }

  /** Lines per group: estimates solid, projection dashed, other scenarios faint, the chosen year marked. */
  function drawSeriesChart(cv, p, year) {
    var g = setupCanvas(cv), ctx = g.ctx, xs = p.years;
    var L = 38, Rm = 8, T = 6, B = 16, W = g.w - L - Rm, H = g.h - T - B;
    var max = 0;
    p.scen.forEach(function (s) { s.values.forEach(function (v) { v.forEach(function (x) { if (x != null) max = Math.max(max, x); }); }); });
    var stepV = niceStep(max / 3);
    max = Math.ceil((max * 1.02) / stepV) * stepV;
    var x0 = xs[0], x1 = xs[xs.length - 1];
    var X = function (x) { return L + ((x - x0) / (x1 - x0 || 1)) * W; };
    var Y = function (v) { return T + H - (v / max) * H; };
    var split = p.histEnd != null ? p.histEnd : null;
    if (split != null && split < x1) {
      ctx.fillStyle = C.ghost;
      ctx.fillRect(X(split), T, X(x1) - X(split), H);
    }
    ctx.font = "10px " + THEME.FONT;
    ctx.fillStyle = C.muted;
    ctx.strokeStyle = C.grid;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    var fmt = p.unit === "thousands" ? function (v) { return v === 0 ? "0" : fmtThousands(v); } : function (v) { return Math.round(v) + "%"; };
    for (var t = 0; t * stepV <= max + 1e-9; t++) {
      var yy = Math.round(Y(t * stepV)) + 0.5;
      ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + W, yy); ctx.stroke();
      ctx.fillText(fmt(t * stepV), L - 5, yy);
    }
    ctx.textBaseline = "top";
    ctx.textAlign = "left"; ctx.fillText(x0, X(x0), T + H + 3);
    ctx.textAlign = "right"; ctx.fillText(x1, X(x1), T + H + 3);
    if (split != null && split < x1 && split > x0) {
      ctx.textAlign = "left"; ctx.fillText("projection →", X(split) + 4, T + 2);
    }
    function line(vals, color, width, alpha, from, to, dash) {
      ctx.beginPath();
      var on = false;
      for (var k = 0; k < xs.length; k++) {
        if (xs[k] < from || xs[k] > to || vals[k] == null) { on = false; continue; }
        if (!on) { ctx.moveTo(X(xs[k]), Y(vals[k])); on = true; } else ctx.lineTo(X(xs[k]), Y(vals[k]));
      }
      ctx.setLineDash(dash ? [5, 3] : []);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
    }
    var hs = split != null ? split : x0 - 1;
    // Other scenarios first, faint, so the chosen one sits on top.
    p.scen.forEach(function (s, si) {
      if (si === ser.scen) return;
      s.values.forEach(function (v, k) { line(v, E.GROUP_COLORS[k % E.GROUP_COLORS.length], 1, 0.28, hs, x1, true); });
    });
    p.scen[ser.scen].values.forEach(function (v, k) {
      var col = E.GROUP_COLORS[k % E.GROUP_COLORS.length];
      if (split != null) line(v, col, 1.9, 1, x0, split, false);
      line(v, col, 1.9, 1, hs, x1, split != null);
    });
    if (year >= x0 && year <= x1) {
      var xm = Math.round(X(year)) + 0.5;
      ctx.beginPath(); ctx.moveTo(xm, T); ctx.lineTo(xm, T + H);
      ctx.strokeStyle = C.marker; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  /** Men on the left, women on the right, each age band stacked by group. Per 5 years of age. */
  function drawPyramid(cv, p, i) {
    var A = p.ages, g = setupCanvas(cv), ctx = g.ctx;
    var nB = A.bands.length, L = 40, Rm = 6, T = 16, B = 16, W = g.w - L - Rm, H = g.h - T - B, cx = L + W / 2;
    // One scale for every year, so bars grow and shrink as the slider moves.
    if (!A.max) {
      A.max = 0;
      A.data.forEach(function (yr) {
        yr.forEach(function (sex) { sex.forEach(function (band, b) {
          var s = band.reduce(function (a, v) { return a + v; }, 0) * 5 / A.widths[b];
          A.max = Math.max(A.max, s);
        }); });
      });
    }
    var sc = (W / 2 - 4) / A.max, bh = H / nB;
    ctx.font = "10px " + THEME.FONT;
    ctx.fillStyle = C.muted;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left"; ctx.fillText("Men", L, 6);
    ctx.textAlign = "right"; ctx.fillText("Women", L + W, 6);
    var yr = A.data[i];
    for (var b = 0; b < nB; b++) {
      var yTop = T + H - (b + 1) * bh, k2 = 5 / A.widths[b];
      ctx.textAlign = "right";
      ctx.fillStyle = C.muted;
      if (nB < 12 || b % 2 === 0) ctx.fillText(A.bands[b], L - 4, yTop + bh / 2);
      [0, 1].forEach(function (sx) {
        var x = cx;
        yr[sx][b].forEach(function (v, k) {
          var w = v * k2 * sc;
          if (w <= 0) return;
          ctx.fillStyle = E.GROUP_COLORS[k % E.GROUP_COLORS.length];
          if (sx === 0) ctx.fillRect(x - w, yTop + 0.5, w, bh - 1); else ctx.fillRect(x, yTop + 0.5, w, bh - 1);
          x += sx === 0 ? -w : w;
        });
      });
    }
    ctx.fillStyle = C.muted;
    ctx.textBaseline = "top";
    var tick = niceStep(A.max / 2);
    [-1, 1].forEach(function (side) {
      ctx.textAlign = "center";
      ctx.fillText(tick >= 1000 ? +(tick / 1000).toFixed(1) + "M" : Math.round(tick) + "K", cx + side * tick * sc, T + H + 3);
    });
    ctx.fillText("0", cx, T + H + 3);
    $("ePyrNote").textContent = "People per 5 years of age, " + p.years[i] + (isEstimate(p, p.years[i]) ? " (estimate)" : " (projection" + (p.scen.length > 1 ? ", " + p.scen[0].name.toLowerCase() : "") + ")") +
      ". Groups with more young people grow even when families are the same size.";
  }

  function renderAgeMix(p, i) {
    var M2 = p.ageMix, row = M2.data[i];
    var h = '<div class="rkey" style="margin:2px 0 6px">' + M2.bands.map(function (b, k) { return '<span><i style="background:' + AGE_MIX_COLORS[k] + '"></i>' + b + "</span>"; }).join("") + "</div>";
    h += '<div class="rbars">' + p.groups.map(function (g, k) {
      var r = row[k] || [];
      return '<div class="rbar mix"><b title="' + esc(g) + '">' + esc(g) + '</b><div class="stack">' + r.map(function (v, b) {
        return v ? '<span style="width:' + v + "%;background:" + AGE_MIX_COLORS[b] + '" title="' + M2.bands[b] + " " + v + '%"></span>' : "";
      }).join("") + '</div><span class="u15">' + (r[0] != null ? Math.round(r[0]) + "% under 15" : "") + "</span></div>";
    }).join("") + "</div>";
    h += '<div class="note" style="margin-top:4px">Share of each group in each age band, ' + p.years[i] + ". Groups with more young people grow even when families are the same size. Stats NZ publishes ages by group in broad bands only.</div>";
    $("eMix").innerHTML = h;
  }

  /** The largest group as of the timeline's year: the same figure the map shows. */
  function largestNow(iso) {
    var y = ethYear(), c = E.country(iso);
    return y != null ? E.largestAt(iso, y) : (c && c.largest) || null;
  }

  function ethCountry(P, y) {
    var c = E.country(P.iso) || {}, h = "", lg = largestNow(P.iso);
    var sub = lg ? "Largest group: " + esc(lg[0]) + " (" + pct(lg[1]) + ", " + (lg[2] === "EPR 2021" ? "research estimate" : lg[2]) + ")." :
      c.census ? "" : "No census counts of ethnicity or race are available for " + esc(P.name) + ".";
    $("eSub").innerHTML = sub;
    if (c.census) h += censusSection(c.census);
    if (c.notes) h += '<div class="flag">' + c.notes.map(function (n) { return "<p>" + esc(n) + "</p>"; }).join("") + "</div>";
    if (c.proj) h += overTimeSection(P.iso, c.proj);
    if (c.latam) h += latamSection(c.latam);
    if (c.gulf) h += "<h2>Citizens and foreign residents</h2><div class=\"note\">Citizens are about <b style=\"color:var(--text)\">" + c.gulf.nationals +
      "%</b> of residents (" + c.gulf.year + ", GLMM estimate). Most other residents are workers from abroad.</div>";
    if (c.epr) h += eprSection(c.epr);
    if (c.hief) {
      var hy = [], hv = [];
      for (var k = 1; k < c.hief.length; k++) { hy.push(c.hief[0] + k - 1); hv.push(c.hief[k]); }
      var dy = Math.min(y, E.HIEF_LAST), dv = E.diversity(P.iso, dy);
      h += seriesSection("Diversity score", "eDiv", hy, hv, function (v) { return String(+v.toFixed(3)); },
        dv != null ? dv.toFixed(2) + ' <span class="sub">in ' + dy + "</span>" : "–",
        "Chance that two people picked at random belong to different groups (0 = everyone in one group). Historical Index of Ethnic Fractionalization, " + c.hief[0] + "–" + E.HIEF_LAST + ".");
    }
    if (c.mig) {
      var fy = Math.max(E.MIG_YEARS[0], Math.min(E.MIG_YEARS[E.MIG_YEARS.length - 1], y)), fv = E.foreign(P.iso, fy);
      h += seriesSection("Born in another country", "eMig", E.MIG_YEARS, c.mig.v, function (v) { return Math.round(v) + "%"; },
        fv != null ? fv.toFixed(1) + '% <span class="sub">in ' + fy + "</span>" : "–",
        (c.mig.basis === "citizenship" ? "Counts foreign citizens, because the country doesn't record birthplace. " : "") + "UN International Migrant Stock 2024.");
    }
    if (!h) h = '<div class="note" style="margin-top:10px">No data for this place yet.</div>';
    return h;
  }

  function ethRegion(P, y) {
    var s = E.summary(P, y, function (iso) { return popAt(iso, y); });
    var n = P.members.length, recent = s.counts.census;
    $("eSub").innerHTML = "Groups can't be added up across countries, because each country defines them differently. These measures do compare.";
    var dy = Math.min(y, E.HIEF_LAST), fy = Math.max(E.MIG_YEARS[0], Math.min(E.MIG_YEARS[E.MIG_YEARS.length - 1], y));
    var h = '<h2>Across ' + (P.type === "world" ? "the world" : esc(P.name)) + '</h2><div class="stats">' +
      '<div class="stat"><div class="l">Diversity score</div><div class="n">' + (s.diversity != null ? s.diversity.toFixed(2) : "–") + '</div><div class="h">' + dy + ", average weighted by people</div></div>" +
      '<div class="stat"><div class="l">Born in another country</div><div class="n">' + (s.foreign != null ? s.foreign.toFixed(1) + "%" : "–") + '</div><div class="h">' + fy + ", UN</div></div>" +
      '<div class="stat"><div class="l">Census since 2010</div><div class="n">' + recent + " of " + n + '</div><div class="h">countries and areas</div></div>' +
      '<div class="stat"><div class="l">Research estimates only</div><div class="n">' + s.counts.research + '</div><div class="h">no census count</div></div></div>';
    var list = P.members.slice().sort(function (a, b) { return popAt(b.iso, 2024) - popAt(a.iso, 2024); });
    var limit = P.type === "world" ? 25 : list.length;
    h += "<h2>" + (P.type === "world" ? "Largest countries" : "Countries") + "</h2>";
    h += '<table class="rtab places"><tr><th>Country</th><th>Largest group</th><th class="num">Diversity</th><th class="num">Born abroad</th></tr>' +
      list.slice(0, limit).map(function (m) {
        var lg = largestNow(m.iso), d = E.diversity(m.iso, dy), f = E.foreign(m.iso, fy);
        return '<tr data-key="C:' + m.iso + '"><td>' + esc(M.places["C:" + m.iso].name) + '</td><td class="gcell" title="' + (lg ? esc(lg[0]) : "") + '">' +
          (lg ? esc(lg[0]) + " " + Math.round(lg[1]) + "%" : "–") + '</td><td class="num">' + (d != null ? d.toFixed(2) : "–") +
          '</td><td class="num">' + (f != null ? f.toFixed(1) + "%" : "–") + "</td></tr>";
      }).join("") + "</table>";
    if (P.type === "world") h += '<div class="note" style="margin-top:4px">Pick a region on the map or in the search box to see all its countries.</div>';
    return h;
  }

  function renderEthnicity(P, y) {
    ethCharts = [];
    $("eBody").innerHTML = P.type === "country" ? ethCountry(P, y) : ethRegion(P, y);
    ethCharts.forEach(function (f) { f(); });
  }

  // ---- Bubble chart: diversity score against the share born abroad, 1990–2013 ------------------

  var BUB_YEARS = [1990, 2013];
  var REGION_COLORS = [CATS.blue, CATS.copper, CATS.brass, CATS.plum, CATS.sky, CATS.stone, CATS.umber];
  var bubPts = []; // drawn bubbles, for hover and click
  function regionKeys() { return Object.keys(M.places).filter(function (k) { return M.places[k].type === "region"; }); }
  function regionColor(iso) {
    var c = M.byIso[iso], keys = regionKeys(), k = c && c.reg ? keys.indexOf("R:" + c.reg) : -1;
    return k < 0 ? C.muted : REGION_COLORS[k % REGION_COLORS.length];
  }
  function bubLayout(g) {
    var L = 46, Rm = 18, T = 14, B = 34;
    // `in`: room inside the axes so the largest bubbles aren't cut off at the edges.
    var W = g.w - L - Rm, H = g.h - T - B, maxR = Math.max(16, Math.min(46, W / 18));
    return { L: L, T: T, W: W, H: H, maxR: maxR, in: maxR + 2 };
  }
  // Born abroad on a log scale (0.1% to 100%), diversity 0 to 1.
  function bubX(lay, v) { return lay.L + lay.in + ((Math.log10(Math.max(0.1, v)) + 1) / 3) * (lay.W - lay.in); }
  function bubY(lay, v) { return lay.T + lay.H - lay.in / 2 - v * (lay.H - lay.in / 2); }

  function drawBubbles() {
    var cv = $("bub");
    if (!cv || $("bubwrap").hidden) return;
    var g = setupCanvas(cv), ctx = g.ctx, lay = bubLayout(g), y = state.year;
    var P = M.places[state.key], sel = {};
    if (state.key !== "W") P.members.forEach(function (m) { sel[m.iso] = 1; });
    // Axes and grid.
    ctx.font = "11px " + THEME.FONT;
    ctx.strokeStyle = C.grid;
    ctx.fillStyle = C.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    [0.1, 0.3, 1, 3, 10, 30, 100].forEach(function (v) {
      var x = Math.round(bubX(lay, v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, lay.T); ctx.lineTo(x, lay.T + lay.H); ctx.stroke();
      ctx.fillText(v + "%", x, lay.T + lay.H + 4);
    });
    ctx.fillText("Born in another country (log scale)", lay.L + lay.W / 2, lay.T + lay.H + 18);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (var d = 0; d <= 1.0001; d += 0.2) {
      var yy = Math.round(bubY(lay, d)) + 0.5;
      ctx.beginPath(); ctx.moveTo(lay.L, yy); ctx.lineTo(lay.L + lay.W, yy); ctx.stroke();
      ctx.fillText(d.toFixed(1), lay.L - 6, yy);
    }
    ctx.save();
    ctx.translate(12, lay.T + lay.H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("Diversity score", 0, 0);
    ctx.restore();
    // Big year in the background, like a slide.
    ctx.font = "600 " + Math.round(Math.min(96, lay.H / 3)) + "px " + THEME.FONT;
    ctx.fillStyle = C.ghost;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(y, lay.L + lay.W - 6, lay.T + lay.H - 4);
    // Bubbles, largest first so small ones stay visible on top.
    var maxR = lay.maxR, maxPop = popAt("CHN", y) || 1;
    bubPts = [];
    M.places.W.members.forEach(function (m) {
      var dv = E.diversity(m.iso, y), fv = E.foreign(m.iso, y);
      if (dv == null || fv == null) return;
      var pop = popAt(m.iso, y);
      bubPts.push({ iso: m.iso, x: bubX(lay, fv), y: bubY(lay, dv), r: Math.max(2.5, maxR * Math.sqrt(pop / maxPop)), d: dv, f: fv, pop: pop });
    });
    bubPts.sort(function (a, b) { return b.r - a.r; });
    var any = state.key !== "W";
    // Trail for a selected country.
    if (P.type === "country") {
      ctx.beginPath();
      var on = false;
      for (var t = BUB_YEARS[0]; t <= y; t++) {
        var tdv = E.diversity(P.iso, t), tfv = E.foreign(P.iso, t);
        if (tdv == null || tfv == null) continue;
        if (!on) { ctx.moveTo(bubX(lay, tfv), bubY(lay, tdv)); on = true; } else ctx.lineTo(bubX(lay, tfv), bubY(lay, tdv));
      }
      ctx.strokeStyle = C.marker;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    bubPts.forEach(function (b) {
      var dim = any && !sel[b.iso];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.globalAlpha = dim ? 0.12 : 0.75;
      ctx.fillStyle = regionColor(b.iso);
      ctx.fill();
      ctx.globalAlpha = dim ? 0.2 : 1;
      ctx.strokeStyle = sel[b.iso] && P.type === "country" ? C.select : C.surface;
      ctx.lineWidth = sel[b.iso] && P.type === "country" ? 2 : 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
    // Label the biggest countries (and the selected ones) so the chart reads without hovering.
    ctx.font = "11px " + THEME.FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    bubPts.forEach(function (b) {
      if (!(b.r > maxR * 0.42 && !any) && !(sel[b.iso] && (P.type === "country" || P.members.length <= 12))) return;
      ctx.fillStyle = C.text;
      ctx.fillText(M.places["C:" + b.iso].name, b.x, b.y - b.r - 7);
    });
  }

  function bubAt(x, y) {
    var hit = null;
    bubPts.forEach(function (b) {
      var d = Math.hypot(b.x - x, b.y - y);
      if (d <= Math.max(b.r, 6) && (!hit || b.r < hit.r)) hit = b;
    });
    return hit;
  }
  function bubTip(b) {
    return "<b>" + esc(M.places["C:" + b.iso].name) + "</b>" +
      '<div class="v">' + b.d.toFixed(2) + ' <span class="m">diversity score</span></div>' +
      '<div class="v">' + b.f.toFixed(1) + '% <span class="m">born in another country</span></div>' +
      '<div class="m">' + fmtPop(b.pop) + " people · " + state.year + "</div>";
  }
  function bindBubbles() {
    var cv = $("bub");
    cv.addEventListener("pointermove", function (e) {
      var b = bubAt(e.offsetX, e.offsetY);
      cv.style.cursor = b ? "pointer" : "default";
      if (b) placeTip($("tip"), bubTip(b), e); else $("tip").hidden = true;
    });
    cv.addEventListener("pointerleave", function () { $("tip").hidden = true; });
    cv.addEventListener("click", function (e) {
      var b = bubAt(e.offsetX, e.offsetY);
      select(b ? "C:" + b.iso : "W");
      if (b && e.pointerType === "touch") placeTip($("tip"), bubTip(b), e); else $("tip").hidden = true;
    });
  }
  function bubLegend() {
    var h = '<div class="title">Diversity and people born abroad · ' + state.year + '</div><div class="cats">' +
      regionKeys().map(function (k, i) { return '<span><i style="background:' + REGION_COLORS[i % REGION_COLORS.length] + '"></i>' + esc(M.places[k].name) + "</span>"; }).join("") + "</div>";
    return h + '<div class="note">Bubble size: population. 1990–2013, the years both measures cover. Countries missing either number, such as India and France, are left out. Pick a country to see its path.</div>';
  }

  /** Switch the map area to the bubble chart and back. `quiet`: leave the timeline alone. */
  function setBubbles(on, quiet) {
    if (on === state.bubbles) return;
    state.bubbles = on;
    $("vBub").setAttribute("aria-pressed", on);
    $("vFlat").setAttribute("aria-pressed", !on && MAP_VIEW === "flat");
    $("vGlobe").setAttribute("aria-pressed", !on && MAP_VIEW === "globe");
    $("bubwrap").hidden = !on;
    $("mapwrap").classList.toggle("bub", on);
    document.querySelector(".mapbox").hidden = on;
    document.querySelector(".zoom").hidden = on;
    $("measureLabel").hidden = on;
    $("tip").hidden = true;
    if (!quiet) applyBounds(state.year);
    if (!on) MAP.setView(MAP_VIEW); // redraw the map at its size
  }

  /** A small line chart: xs are years, each series has values v (nulls skipped). */
  function lineChart(cv, xs, series, opts) {
    if (!cv) return;
    var g = setupCanvas(cv), ctx = g.ctx;
    var L = 36, Rm = 8, T = 6, B = 16, W = g.w - L - Rm, H = g.h - T - B;
    var max = 0;
    series.forEach(function (s) { s.v.forEach(function (v) { if (v != null) max = Math.max(max, v); }); });
    if (!max) return;
    var stepV = niceStep(max / 3);
    max = Math.ceil((max * 1.02) / stepV) * stepV;
    var x0 = xs[0], x1 = xs[xs.length - 1];
    var X = function (x) { return L + ((x - x0) / (x1 - x0 || 1)) * W; };
    var Y = function (v) { return T + H - (v / max) * H; };
    ctx.font = "10px " + THEME.FONT;
    ctx.fillStyle = C.muted;
    ctx.strokeStyle = C.grid;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (var t = 0; t * stepV <= max + 1e-9; t++) {
      var yy = Math.round(Y(t * stepV)) + 0.5;
      ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + W, yy); ctx.stroke();
      ctx.fillText(opts.fmt(t * stepV), L - 5, yy);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    [x0, x1].forEach(function (x, k) { ctx.textAlign = k ? "right" : "left"; ctx.fillText(x, X(x), T + H + 3); });
    series.forEach(function (s) {
      ctx.beginPath();
      var on = false;
      for (var i = 0; i < xs.length; i++) {
        if (s.v[i] == null) { on = false; continue; }
        if (!on) { ctx.moveTo(X(xs[i]), Y(s.v[i])); on = true; } else ctx.lineTo(X(xs[i]), Y(s.v[i]));
      }
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
    if (opts.marker != null && opts.marker >= x0 && opts.marker <= x1) {
      var xm = Math.round(X(opts.marker)) + 0.5;
      ctx.beginPath(); ctx.moveTo(xm, T); ctx.lineTo(xm, T + H);
      ctx.strokeStyle = C.marker; ctx.lineWidth = 1; ctx.stroke();
    }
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
    ctx.font = "10.5px " + THEME.FONT;
    ctx.fillStyle = C.muted;
    ctx.strokeStyle = C.grid;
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
      ctx.fillStyle = C.band;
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
    line(s.un, M.FIRST, C.un, 1.8);
    if (s.scen) line(s.scen, M.BASE, C.scen, 2.2);
    // Year marker
    var xm = Math.round(X(year)) + 0.5;
    ctx.beginPath(); ctx.moveTo(xm, T); ctx.lineTo(xm, T + H);
    ctx.strokeStyle = C.marker; ctx.lineWidth = 1; ctx.stroke();
    var cur = s.scen && year >= M.BASE ? s.scen : s.un;
    ctx.beginPath(); ctx.arc(xm, Y(cur[year - M.FIRST]), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = s.scen && year >= M.BASE ? C.scen : C.text; ctx.fill();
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
      ctx.fillStyle = C.muted;
      ctx.font = "12px " + THEME.FONT;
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
      ctx.fillStyle = C.men;
      ctx.fillRect(mid - gap - Wd(m), yTop + 0.5, Wd(m), rh - 1);
      ctx.fillStyle = C.women;
      ctx.fillRect(mid + gap, yTop + 0.5, Wd(f), rh - 1);
      if (pyr.scen) {
        ctx.strokeStyle = C.outline;
        ctx.lineWidth = 1;
        ctx.strokeRect(mid - gap - Wd(pyr.un[r]) + 0.5, yTop + 0.5, Wd(pyr.un[r]), rh - 1);
        ctx.strokeRect(mid + gap + 0.5, yTop + 0.5, Wd(pyr.un[21 + r]), rh - 1);
      }
      if (r % 4 === 0) {
        ctx.fillStyle = C.muted;
        ctx.font = "10px " + THEME.FONT;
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
      s.fertMode === "hold" ? "2023 level" : "replacement";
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
    var s = M.settingsFor(key);
    if ("fertMode" in c || "fertTarget" in c) t("fertMode", s.fertMode === "hold" ? "children per woman held at the 2023 level" :
      s.fertMode === "replacement" ? "replacement-level fertility" :
      s.fertMode === "target" ? s.fertTarget.toFixed(1) + " children per woman by 2050" :
      "children per woman on the UN's path" + (s.fertDelta ? " " + signed(s.fertDelta) : ""));
    else if ("fertDelta" in c) t("fertDelta", c.fertDelta ? signed(c.fertDelta) + " children per woman" : "children per woman on the UN's path");
    if ("lifeHold" in c) t("lifeHold", c.lifeHold ? "life expectancy frozen" : "life expectancy not frozen");
    if ("lifeDelta" in c) t("lifeDelta", c.lifeDelta ? signed(c.lifeDelta, 0) + " yrs life expectancy" : "life expectancy on the UN's path");
    if ("mig" in c) t("mig", c.mig === 0 ? "closed borders" : c.mig === 1 ? "the UN's migration" : Math.round(c.mig * 100) + "% migration");
    if ("mac" in c) t("mac", c.mac ? "mothers +" + c.mac + " yrs older" : "mothers' ages on the UN's path");
    if ("srbNatural" in c) t("srbNatural", c.srbNatural ? "natural boys-to-girls ratio" : "the UN's boys-to-girls ratio");
    if ("shockType" in c || "shockYear" in c || "shockSize" in c) t("shockType", s.shockType ? s.shockType + " in " + s.shockYear : "no one-off event");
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
    if (state.bubbles) drawBubbles();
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
      if (state.view === "rel") { state.rel = e.target.value; redraw(); }
      else if (state.view === "eth") { state.eth = e.target.value; applyBounds(state.year); }
      else { state.measure = e.target.value; redraw(); }
    });
    $("vPop").addEventListener("click", function () { setDataView("pop"); });
    $("vRel").addEventListener("click", function () { setDataView("rel"); });
    $("vEth").addEventListener("click", function () { setDataView("eth"); });
    $("vBub").addEventListener("click", function () { setBubbles(true); });
    bindBubbles();
    $("eBody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-key]");
      if (tr) select(tr.getAttribute("data-key"));
    });
    $("vFlat").addEventListener("click", function () { setBubbles(false); setView("flat"); });
    $("vGlobe").addEventListener("click", function () { setBubbles(false); setView("globe"); });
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
      if (v) M.set(state.key, "shockSize", v === "pandemic" ? 5 : 0.5);
      else M.clear(state.key, ["shockYear", "shockSize"]);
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
      M.clear(k, f === "fertMode" ? ["fertMode", "fertDelta", "fertTarget"] : f === "shockType" ? ["shockType", "shockYear", "shockSize"] : [f]);
      scheduleRedraw();
    });
    window.addEventListener("resize", function () { renderPanel(); if (state.bubbles) drawBubbles(); });
  }

  var POP_OPTIONS = $("measure").innerHTML;
  function setDataView(v) {
    if (v === state.view) return;
    togglePlay(false);
    if (v !== "eth" && state.bubbles) setBubbles(false, true);
    $("vBub").hidden = v !== "eth";
    if (state.view === "pop") state.popYear = state.year;
    state.view = v;
    $("vPop").setAttribute("aria-selected", v === "pop");
    $("vRel").setAttribute("aria-selected", v === "rel");
    $("vEth").setAttribute("aria-selected", v === "eth");
    var sel = $("measure");
    if (v === "eth") {
      sel.innerHTML = Object.keys(E.MEASURES).map(function (k) {
        return '<option value="' + k + '">' + E.MEASURES[k].label + "</option>";
      }).join("");
      sel.value = state.eth;
      applyBounds(state.year);
      return;
    }
    if (v === "rel") {
      sel.innerHTML = '<option value="largest">Largest group</option>' + R.GROUPS.map(function (g) {
        return '<option value="' + g + '">Share ' + (g === "unaffiliated" ? "religiously unaffiliated" : g === "other" ? "other religions" : R.NAMES[g]) + "</option>";
      }).join("");
      sel.value = state.rel;
    } else {
      sel.innerHTML = POP_OPTIONS;
      sel.value = state.measure;
    }
    applyBounds(v === "rel" ? state.year : state.popYear);
  }

  /** Set up the timeline for the current view and measure, then go to `year` (clamped). */
  function applyBounds(year) {
    var b = bounds();
    $("timebar").classList.toggle("static", !b);
    if (!b) { togglePlay(false); renderMarks(); redraw(); return; }
    $("year").min = b[0];
    $("year").max = b[1];
    renderMarks();
    setYear(year);
  }

  var MAP_VIEW = "flat";
  function setView(v) {
    MAP_VIEW = v;
    $("vFlat").setAttribute("aria-pressed", v === "flat");
    $("vGlobe").setAttribute("aria-pressed", v === "globe");
    MAP.setView(v);
    if (v === "globe" && M.places[state.key].type === "country") MAP.focus(M.places[state.key].iso);
  }

  var hintTimer = null;
  function showZoomHint() {
    $("zoomHint").textContent = (/Mac/.test(navigator.platform) ? "⌘" : "Ctrl") + " + scroll to zoom the map";
    $("zoomHint").classList.add("on");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { $("zoomHint").classList.remove("on"); }, 1200);
  }

  function start() {
    renderMarks();
    bind();
    MAP.init($("map"), {
      onHover: function (iso, e) { showTip(iso, e); },
      onScroll: showZoomHint,
      onClick: function (iso, e) {
        $("tip").hidden = true;
        select(iso && M.places["C:" + iso] ? "C:" + iso : "W");
        // No hover on touch screens: show the country's numbers on tap.
        if (e && e.pointerType === "touch" && iso) showTip(iso, e);
      },
    });
    $("loading").hidden = true;
    setYear(state.year);
    // Repaint when the site switches between light and dark, and once the fonts are in.
    THEME.onChange(scheduleRedraw);
    if (document.fonts) document.fonts.ready.then(scheduleRedraw);
    // Compute the UN path for every country in the background (for regional
    // pyramids and the workers-per-retiree map), then refresh.
    setTimeout(function () {
      M.warmUp(function () { ready = true; redraw(); });
    }, 50);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

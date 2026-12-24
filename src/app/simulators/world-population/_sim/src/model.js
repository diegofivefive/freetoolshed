// Places, scenario settings and every number the map and panel show.
//
// Places: the world, the UN's geographic regions (Africa, Asia, …), their
// subregions (Western Africa, …) and 237 countries and areas. Keys: "W",
// "R:<id>", "S:<id>", "C:<iso>".
//
// Scenario settings are kept per place. A country's effective settings take
// each setting from the most specific place that changed it (country, then
// subregion, region, world), so "World: fertility −0.5" and "Japan: no
// migration" combine for Japan. Countries with no changes use the UN's numbers
// directly; the others run through the engine (POPENGINE), calibrated so the
// UN path would be reproduced exactly.
"use strict";

var MODEL = (function () {
  var D = WPS_DATA, E = POPENGINE;
  var FIRST = D.first, LAST = D.last, BASE = D.base;
  var idx = function (y) { return y - FIRST; };
  var step = function (y) { return y - BASE; };

  // ---- Places --------------------------------------------------------------

  var byIso = {}, aggById = {}, places = {}, order = [];
  D.countries.forEach(function (c) { byIso[c.iso] = c; });
  D.aggregates.forEach(function (a) { aggById[a.id] = a; });
  var worldAgg = D.aggregates.find(function (a) { return a.type === "World"; });

  function addPlace(key, name, type, un, parent) {
    if (!places[key]) {
      places[key] = { key: key, name: name, type: type, members: [], un: un, parent: parent, children: [] };
      order.push(key);
      if (parent && places[parent]) places[parent].children.push(key);
    }
    return places[key];
  }
  addPlace("W", "World", "world", worldAgg, null);
  D.countries
    .slice()
    .sort(function (a, b) { return a.name.localeCompare(b.name); })
    .forEach(function (c) {
      var rKey = c.reg ? "R:" + c.reg : null, sKey = c.sub ? "S:" + c.sub : null;
      if (rKey) addPlace(rKey, aggById[c.reg].name, "region", aggById[c.reg], "W");
      if (sKey) addPlace(sKey, aggById[c.sub].name, "subregion", aggById[c.sub], rKey || "W");
      var p = addPlace("C:" + c.iso, shortName(c.name), "country", c, sKey || rKey || "W");
      p.iso = c.iso;
      p.fullName = c.name;
      p.members.push(c);
      places.W.members.push(c);
      if (rKey) places[rKey].members.push(c);
      if (sKey) places[sKey].members.push(c);
    });

  /** Shorter display names for the UN's long official ones. */
  function shortName(n) {
    var map = {
      "China, Hong Kong SAR": "Hong Kong", "China, Macao SAR": "Macao", "China, Taiwan Province of China": "Taiwan",
      "Dem. People's Republic of Korea": "North Korea", "Republic of Korea": "South Korea",
      "Russian Federation": "Russia", "United States of America": "United States", "United Kingdom": "United Kingdom",
      "Iran (Islamic Republic of)": "Iran", "Venezuela (Bolivarian Republic of)": "Venezuela",
      "Bolivia (Plurinational State of)": "Bolivia", "Türkiye": "Türkiye", "Viet Nam": "Vietnam",
      "Lao People's Democratic Republic": "Laos", "Syrian Arab Republic": "Syria", "Republic of Moldova": "Moldova",
      "United Republic of Tanzania": "Tanzania", "Democratic Republic of the Congo": "DR Congo",
      "Micronesia (Fed. States of)": "Micronesia", "State of Palestine": "Palestine", "Brunei Darussalam": "Brunei",
      "Kosovo (under UNSC res. 1244)": "Kosovo", "Côte d'Ivoire": "Côte d'Ivoire", "Cabo Verde": "Cabo Verde",
      "Falkland Islands (Malvinas)": "Falkland Islands", "Holy See": "Vatican City",
      "Saint Martin (French part)": "Saint Martin", "Sint Maarten (Dutch part)": "Sint Maarten",
      "Bonaire, Sint Eustatius and Saba": "Caribbean Netherlands", "United States Virgin Islands": "US Virgin Islands",
    };
    return map[n] || n;
  }

  /** Path from the world down to a place, e.g. World › Africa › Western Africa › Nigeria. */
  function lineage(key) {
    var out = [];
    for (var k = key; k; k = places[k].parent) out.unshift(k);
    return out;
  }

  // ---- Scenario settings ---------------------------------------------------

  var DEFAULTS = {
    fertMode: "un",   // "un" | "hold" | "replacement" | "target"
    fertDelta: 0,     // children per woman added to the UN path by 2050
    fertTarget: 1.6,  // children per woman reached by 2050 ("target")
    lifeHold: false,  // freeze life expectancy at 2023
    lifeDelta: 0,     // years added to the UN path by 2050
    mig: 1,           // share of the UN's net migration (0 = closed borders)
    mac: 0,           // years later that mothers have children, by 2050
    srbNatural: false,
    shockType: "",    // "" | "pandemic" | "boom" | "bust"
    shockYear: 2030,
    shockSize: 0,
  };
  var FIELDS = Object.keys(DEFAULTS);
  var scen = {}; // place key -> { field: value } (only fields that were changed)
  var version = 0; // bumps on every change, for caches

  /** What a place gets for a setting when it has no change of its own. */
  function inherited(key, field) {
    for (var k = places[key].parent; k; k = places[k].parent) {
      if (scen[k] && field in scen[k]) return scen[k][field];
    }
    return DEFAULTS[field];
  }
  /**
   * Changes a setting for a place. The UN's value counts as a change when a
   * larger place (the world, a region) has set something else, so a country can
   * stay on the UN's path while the rest of the world doesn't.
   */
  function set(key, field, value) {
    scen[key] = scen[key] || {};
    if (value === inherited(key, field)) delete scen[key][field];
    else scen[key][field] = value;
    tidy();
  }
  /** Drops a place's own changes to these settings, so it follows its region again. */
  function clear(key, fields) {
    fields.forEach(function (f) { if (scen[key]) delete scen[key][f]; });
    tidy();
  }
  /** Forgets "stay on the UN's path" where nothing larger has left it any more. */
  function tidy() {
    Object.keys(scen).forEach(function (k) {
      Object.keys(scen[k]).forEach(function (f) {
        if (scen[k][f] === DEFAULTS[f] && inherited(k, f) === DEFAULTS[f]) delete scen[k][f];
      });
      if (!Object.keys(scen[k]).length) delete scen[k];
    });
    version++;
  }
  function reset(key) {
    if (key) delete scen[key];
    else scen = {};
    tidy();
  }
  /** The settings shown for a place: its own changes over those it inherits. */
  function settingsFor(key) {
    var out = Object.assign({}, DEFAULTS);
    lineage(key).forEach(function (k) { Object.assign(out, scen[k] || {}); });
    return out;
  }
  function ownChanges(key) { return scen[key] || {}; }
  function changedPlaces() { return Object.keys(scen); }
  function isDefault(s) {
    for (var i = 0; i < FIELDS.length; i++) {
      var f = FIELDS[i];
      if (f === "shockYear" || f === "shockSize" || f === "fertTarget") continue;
      if (s[f] !== DEFAULTS[f]) return false;
    }
    return true;
  }
  function toEngine(s) {
    var shocks = s.shockType && s.shockSize ? [{ type: s.shockType, year: s.shockYear, size: s.shockSize }] : [];
    return {
      fertility: { mode: s.fertMode, target: s.fertTarget, by: 2050 },
      fertilityDelta: s.fertMode === "un" ? s.fertDelta : 0,
      lifeMode: s.lifeHold ? "hold" : "un",
      lifeDelta: s.lifeDelta,
      migration: s.mig,
      macShift: s.mac,
      srbNatural: s.srbNatural,
      shocks: shocks,
    };
  }

  // ---- Engine runs ---------------------------------------------------------

  var baseRuns = {}, unRuns = {}, migRuns = {}, scenRuns = {};
  function baseRun(c) {
    return baseRuns[c.iso] || (baseRuns[c.iso] = E.project(c, D.best, {}, { keep: false }));
  }
  /** The UN path with its age groups fitted to the UN's pyramids. */
  function unRun(c) {
    return unRuns[c.iso] || (unRuns[c.iso] = E.calibrate(baseRun(c), correctionFor(c, 1)));
  }
  /** What the engine misses at a share of the UN's migration (the last one asked for is kept). */
  function correctionFor(c, mig) {
    var hit = migRuns[c.iso];
    if (hit && hit.mig === mig) return hit.fix;
    var base = baseRun(c);
    var run = mig === 1 ? base : E.project(c, D.best, { migration: mig }, { keep: false });
    var fix = E.correction(E.unPath(c, D, base), base, run, mig);
    migRuns[c.iso] = { mig: mig, fix: fix };
    return fix;
  }
  /** Calibrated run with the country's effective settings, or null for the UN path. */
  function runFor(c) {
    var s = settingsFor("C:" + c.iso);
    if (isDefault(s)) return null;
    var sig = JSON.stringify(s);
    var hit = scenRuns[c.iso];
    if (hit && hit.sig === sig) return hit.run;
    var run = E.calibrate(E.project(c, D.best, toEngine(s), { keep: false }), correctionFor(c, s.mig));
    run.settings = s;
    scenRuns[c.iso] = { sig: sig, run: run };
    return run;
  }
  /** The UN path in 5-year groups for a year from 2023. */
  function unGroups(c, year) { return E.groupsAt(unRun(c), step(year)); }
  /** Warm up the UN-path runs in small batches so the page stays responsive. */
  function warmUp(done) {
    var list = D.countries.slice(), i = 0;
    (function batch() {
      var end = Math.min(list.length, i + 12);
      for (; i < end; i++) unRun(list[i]);
      if (i < list.length) setTimeout(batch, 0);
      else if (done) done();
    })();
  }

  // ---- History pyramids (every 5 years to 2020; 2023 from the base data) ---

  function histGroups(src, year) {
    var hy = D.histYears;
    var j = 0;
    while (j + 1 < hy.length && hy[j + 1] <= year) j++;
    var out = new Float32Array(42);
    if (!src.hist) return out;
    for (var k = 0; k < 21; k++) { out[k] = src.hist.m[j][k]; out[21 + k] = src.hist.f[j][k]; }
    return out;
  }
  function histYearFor(year) {
    var hy = D.histYears, j = 0;
    while (j + 1 < hy.length && hy[j + 1] <= year) j++;
    return hy[j];
  }

  // ---- Values for one country (map) ----------------------------------------

  var MEASURES = ["growth", "tfr", "migRate", "e0", "median", "workers"];

  /** A country's value of `measure` in `year`, with the scenario if it has one. */
  function countryValue(c, measure, year) {
    var i = idx(year);
    var run = year > BASE ? runFor(c) : null;
    if (measure === "pop") return run ? run.total[step(year)] : c.pop[i];
    if (measure === "growth") {
      if (!run) return c.growth[i];
      var k = step(year);
      var prev = k > 0 ? run.total[k - 1] : c.pop[idx(BASE)];
      return (run.total[k] / prev - 1) * 100;
    }
    if (measure === "tfr") return run ? run.tfr[step(year)] : c.tfr[i];
    if (measure === "migRate") return run ? ((c.mig[i] * run.settings.mig) / run.total[step(year)]) * 1000 : c.migRate[i];
    if (measure === "e0") {
      if (!run) return c.e0[i];
      var s = run.settings;
      var e = s.lifeHold ? c.e0[idx(BASE)] : c.e0[i];
      return e + s.lifeDelta * Math.min(1, (year - BASE) / (2050 - BASE));
    }
    if (measure === "median") return run ? scenarioMedian(c.median[i], unGroups(c, year), E.groupsAt(run, step(year))) : c.median[i];
    if (measure === "workers") {
      if (run) return E.groupWorkers(E.groupsAt(run, step(year)));
      if (year >= BASE) return E.groupWorkers(unGroups(c, year));
      return E.groupWorkers(histGroups(c, year));
    }
    return null;
  }

  /**
   * Median age in a scenario: the UN's figure plus the change in the pyramid's
   * median. (The UN's published medians run about a year below the median of
   * its own 5-year pyramids, so the two aren't mixed.)
   */
  function scenarioMedian(un, unG, scenG) { return un + E.groupMedian(scenG) - E.groupMedian(unG); }

  // ---- Values for any place (panel) ----------------------------------------

  function members(key) { return places[key].members; }
  function hasScenario(key) {
    var m = members(key);
    for (var i = 0; i < m.length; i++) if (!isDefault(settingsFor("C:" + m[i].iso))) return true;
    return false;
  }

  /** Population (thousands) of a place by year, UN and with the scenario. */
  function popSeries(key) {
    var P = places[key], n = LAST - FIRST + 1;
    var un = new Float64Array(n), sc = new Float64Array(n), lo = null, hi = null;
    P.members.forEach(function (c) {
      var run = runFor(c);
      for (var i = 0; i < n; i++) {
        un[i] += c.pop[i] || 0;
        var y = FIRST + i;
        sc[i] += run && y >= BASE ? run.total[step(y)] : c.pop[i] || 0;
      }
    });
    // The UN's 95% range (2024 on, index = year − 2024). Only for places the
    // UN publishes it for (countries, regions, the world).
    var src = P.type === "country" ? P.members[0] : P.un;
    if (src && src.lo95 && src.lo95[0] != null) { lo = src.lo95; hi = src.hi95; }
    return { un: un, scen: hasScenario(key) ? sc : null, lo95: lo, hi95: hi, bandStart: BASE + 1 };
  }

  /** Pyramid (5-year groups, thousands) of a place in a year: UN and scenario. */
  function pyramid(key, year) {
    var P = places[key];
    var un = new Float32Array(42), sc = new Float32Array(42), any = false;
    var useHist = year < BASE;
    if (useHist) {
      var src = P.type === "country" ? P.members[0] : P.un;
      if (src && src.hist) return { un: histGroups(src, year), scen: null, year: histYearFor(year), hist: true };
    }
    P.members.forEach(function (c) {
      var g = useHist ? histGroups(c, year) : unGroups(c, year);
      var run = useHist ? null : runFor(c);
      var s = run ? E.groupsAt(run, step(year)) : g;
      if (run) any = true;
      for (var j = 0; j < 42; j++) { un[j] += g[j]; sc[j] += s[j]; }
    });
    return { un: un, scen: any ? sc : null, year: useHist ? histYearFor(year) : year, hist: useHist };
  }

  /**
   * Averages over a place's countries, on the UN path or with the scenario:
   * children per woman weighted by women of childbearing age, life expectancy
   * and migration by people.
   */
  function average(P, year, scenario) {
    var t = step(year), i = idx(year), births = 0, women = 0, life = 0, people = 0, mig = 0;
    P.members.forEach(function (c) {
      var run = (scenario && runFor(c)) || unRun(c), pop = run.total[t];
      var val = function (m) { return scenario ? countryValue(c, m, year) : c[m][i]; };
      births += val("tfr") * run.women[t];
      women += run.women[t];
      life += val("e0") * pop;
      mig += val("migRate") * pop;
      people += pop;
    });
    return { tfr: births / women, e0: life / people, migRate: mig / people };
  }

  /**
   * Headline numbers for a place in a year. On the UN path these are the UN's
   * own figures; a scenario for a region or the world adds the change in the
   * average of its countries.
   */
  function summary(key, year) {
    var P = places[key], i = idx(year), country = P.type === "country";
    var src = country ? P.members[0] : P.un;
    var pyr = pyramid(key, year);
    var out = {
      tfr: src.tfr[i], e0: src.e0[i], migRate: src.migRate[i], median: src.median[i],
      replacement: src.tfr[i] / src.nrr[i],
      workers: E.groupWorkers(pyr.scen || pyr.un),
    };
    if (!pyr.scen || year <= BASE) return out;
    out.median = scenarioMedian(out.median, pyr.un, pyr.scen);
    if (country) {
      ["tfr", "e0", "migRate"].forEach(function (m) { out[m] = countryValue(src, m, year); });
    } else {
      var un = average(P, year, false), sc = average(P, year, true);
      ["tfr", "e0", "migRate"].forEach(function (m) { out[m] += sc[m] - un[m]; });
    }
    return out;
  }

  return {
    FIRST: FIRST, LAST: LAST, BASE: BASE, DEFAULTS: DEFAULTS, MEASURES: MEASURES,
    places: places, order: order, byIso: byIso, lineage: lineage,
    set: set, clear: clear, reset: reset, inherited: inherited, settingsFor: settingsFor, ownChanges: ownChanges, changedPlaces: changedPlaces,
    isDefault: isDefault, hasScenario: hasScenario,
    runFor: runFor, warmUp: warmUp,
    countryValue: countryValue, popSeries: popSeries, pyramid: pyramid, summary: summary,
    version: function () { return version; },
  };
})();

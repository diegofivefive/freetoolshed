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

  function set(key, field, value) {
    scen[key] = scen[key] || {};
    if (value === DEFAULTS[field]) delete scen[key][field];
    else scen[key][field] = value;
    if (!Object.keys(scen[key]).length) delete scen[key];
    version++;
  }
  function reset(key) {
    if (key) delete scen[key];
    else scen = {};
    version++;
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

  var baseRuns = {}, scenRuns = {};
  function baseRun(c) {
    return baseRuns[c.iso] || (baseRuns[c.iso] = E.project(c, D.best, {}, { keep: false }));
  }
  /** Calibrated run with the country's effective settings, or null for the UN path. */
  function runFor(c) {
    var s = settingsFor("C:" + c.iso);
    if (isDefault(s)) return null;
    var sig = JSON.stringify(s);
    var hit = scenRuns[c.iso];
    if (hit && hit.sig === sig) return hit.run;
    var run = E.calibrate(c, E.project(c, D.best, toEngine(s), { keep: false }), baseRun(c));
    run.settings = s;
    scenRuns[c.iso] = { sig: sig, run: run };
    return run;
  }
  /** The UN path in 5-year groups for a year from 2023 (engine, calibrated). */
  function unGroups(c, year) {
    var r = baseRun(c), k = step(year);
    var g = r.groups[k], ratio = c.pop[idx(year)] / r.total[k];
    var out = new Float32Array(42);
    for (var j = 0; j < 42; j++) out[j] = g[j] * ratio;
    return out;
  }
  /** Warm up the UN-path runs in small batches so the page stays responsive. */
  function warmUp(done) {
    var list = D.countries.slice(), i = 0;
    (function batch() {
      var end = Math.min(list.length, i + 12);
      for (; i < end; i++) baseRun(list[i]);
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
    if (measure === "migRate") return run ? c.migRate[i] * run.settings.mig : c.migRate[i];
    if (measure === "e0") {
      if (!run) return c.e0[i];
      var s = run.settings;
      var e = s.lifeHold ? c.e0[idx(BASE)] : c.e0[i];
      return e + s.lifeDelta * Math.min(1, (year - BASE) / (2050 - BASE));
    }
    if (measure === "median") return run ? E.groupMedian(run.groups[step(year)]) : c.median[i];
    if (measure === "workers") {
      if (run) return E.groupWorkers(run.groups[step(year)]);
      if (year >= BASE) return E.groupWorkers(unGroups(c, year));
      return E.groupWorkers(histGroups(c, year));
    }
    return null;
  }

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
      var s = run ? run.groups[step(year)] : g;
      if (run) any = true;
      for (var j = 0; j < 42; j++) { un[j] += g[j]; sc[j] += s[j]; }
    });
    return { un: un, scen: any ? sc : null, year: useHist ? histYearFor(year) : year, hist: useHist };
  }

  /** Headline numbers for a place in a year. */
  function summary(key, year) {
    var P = places[key], i = idx(year);
    var pops = popSeries(key);
    var pop = pops.un[i], popS = pops.scen ? pops.scen[i] : null;
    var pyr = pyramid(key, Math.max(FIRST, year));
    var g = pyr.scen || pyr.un;
    var out = { pop: pop, popScen: popS };
    var cur = popS != null ? pops.scen : pops.un;
    out.growth = i > 0 ? (cur[i] / cur[i - 1] - 1) * 100 : null;
    if (P.type === "country") {
      var c = P.members[0];
      out.tfr = countryValue(c, "tfr", year);
      out.e0 = countryValue(c, "e0", year);
      out.migRate = countryValue(c, "migRate", year);
      out.replacement = c.tfr[i] / c.nrr[i];
    } else {
      // Weighted by births (children per woman) or people (life expectancy, migration).
      var tb = 0, b = 0, ep = 0, p = 0, mig = 0, rep = 0;
      P.members.forEach(function (c) {
        var w = c.births[i] || 0, q = c.pop[i] || 0;
        tb += countryValue(c, "tfr", year) * w;
        rep += (c.tfr[i] / c.nrr[i]) * w;
        b += w;
        ep += countryValue(c, "e0", year) * q;
        mig += (countryValue(c, "migRate", year) * q) / 1000;
        p += q;
      });
      out.tfr = b ? tb / b : null;
      out.replacement = b ? rep / b : null;
      out.e0 = p ? ep / p : null;
      out.migRate = p ? (mig / p) * 1000 : null;
    }
    out.median = E.groupMedian(g);
    out.workers = E.groupWorkers(g);
    var peak = 0, peakYear = FIRST;
    for (var k = 0; k < cur.length; k++) if (cur[k] > peak) { peak = cur[k]; peakYear = FIRST + k; }
    out.peak = peak;
    out.peakYear = peakYear;
    out.doubling = out.growth ? 70 / Math.abs(out.growth) : null; // rule of 70
    return out;
  }

  return {
    FIRST: FIRST, LAST: LAST, BASE: BASE, DEFAULTS: DEFAULTS, MEASURES: MEASURES,
    places: places, order: order, byIso: byIso, lineage: lineage,
    set: set, reset: reset, settingsFor: settingsFor, ownChanges: ownChanges, changedPlaces: changedPlaces,
    isDefault: isDefault, hasScenario: hasScenario,
    runFor: runFor, warmUp: warmUp,
    countryValue: countryValue, popSeries: popSeries, pyramid: pyramid, summary: summary,
    version: function () { return version; },
  };
})();

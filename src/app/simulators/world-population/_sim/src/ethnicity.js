// Race and ethnicity view data (data-ethnicity.js). Groups are as each country defines them and as
// people describe themselves, so group names are never compared across countries. The map uses
// measures that do compare: the largest group's share, a diversity score, the share born in
// another country, and Afro-descendant and Indigenous shares where censuses ask.
"use strict";

var ETHNICITY = (function () {
  var E = WPS_ETHNICITY;
  var C = E.countries;

  // Map measures. `years` is the timeline range for measures that change over time.
  var MEASURES = {
    largest: { label: "Largest group's share", short: "largest group", breaks: [30, 40, 50, 60, 70, 80, 90], unit: "%",
      years: [1990, 2024],
      note: "Each country's newest census up to that year that counts ethnicity or race; otherwise Ethnic Power Relations 2021. Lower means more mixed." },
    diversity: { label: "Diversity score", short: "diversity score", breaks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7], unit: "",
      years: [E.hiefFirst, E.hiefLast],
      note: "Chance that two people picked at random belong to different groups (0 to 1). Historical Index of Ethnic Fractionalization; ends in 2013." },
    foreign: { label: "Born in another country", short: "born in another country", breaks: [1, 2, 5, 10, 15, 25, 40], unit: "%",
      years: [E.migYears[0], E.migYears[E.migYears.length - 1]],
      note: "UN International Migrant Stock 2024. Some countries count foreign citizens instead. In-between years estimated." },
    afro: { label: "Afro-descendant share", short: "Afro-descendant", breaks: [1, 2, 5, 10, 25, 50, 75], unit: "%",
      note: "Latin America and the Caribbean only, from each country's newest census (IDB)." },
    indig: { label: "Indigenous share", short: "Indigenous", breaks: [1, 2, 5, 10, 20, 30, 40], unit: "%",
      note: "Latin America and the Caribbean only, from each country's newest census (IDB)." },
    source: { label: "Where the data comes from", short: "data source" },
  };
  var SOURCES = {
    census: { label: "Census, 2010 or later", color: "#4caf7a" },
    censusOld: { label: "Census, before 2010", color: "#a3d977" },
    research: { label: "Research estimate", color: "#e0a63a" },
    proxy: { label: "Born-abroad numbers only", color: "#7f8fb0" },
  };
  // A sequential scale with no "alarm" colors.
  var SEQ = ["#fcfdbf", "#fddc9e", "#fcb57e", "#f68f6a", "#de6a6c", "#b5527a", "#86437f", "#4f3576"];
  // Group colors inside one country's charts (by rank, not tied to any group worldwide).
  var GROUP_COLORS = ["#4e79a7", "#f28e2b", "#59a14f", "#edc948", "#b07aa1", "#76b7b2", "#ff9da7", "#9c755f",
    "#bab0ac", "#86bcb6", "#d37295", "#fabfd2"];
  var OTHER_COLOR = "#6b7488", UNSTATED_COLOR = "#3d4558";

  function country(iso) { return C[iso] || null; }

  function latestOf(obj) {
    if (!obj) return null;
    var ys = Object.keys(obj).map(Number).sort(function (a, b) { return a - b; });
    return ys.length ? { year: ys[ys.length - 1], value: obj[ys[ys.length - 1]] } : null;
  }

  /** Diversity score in a year (nearest year with data). */
  function diversity(iso, year) {
    var c = C[iso];
    if (!c || !c.hief) return null;
    var first = c.hief[0], arr = c.hief.slice(1);
    var i = Math.max(0, Math.min(arr.length - 1, Math.round(year) - first));
    for (var d = 0; d < arr.length; d++) {
      if (arr[i - d] != null) return arr[i - d];
      if (arr[i + d] != null) return arr[i + d];
    }
    return null;
  }

  /** Share born abroad (or foreign citizens) in a year, straight-line between UN years. */
  function foreign(iso, year) {
    var c = C[iso];
    if (!c || !c.mig) return null;
    var ys = E.migYears, v = c.mig.v;
    if (year <= ys[0]) return v[0];
    for (var k = 1; k < ys.length; k++) {
      if (year <= ys[k]) {
        var a = v[k - 1], b = v[k];
        if (a == null) return b;
        if (b == null) return a;
        return a + ((b - a) * (year - ys[k - 1])) / (ys[k] - ys[k - 1]);
      }
    }
    return v[v.length - 1];
  }

  function sourceOf(iso) {
    var c = C[iso];
    if (!c) return null;
    var cen = c.census;
    var ethnic = cen && (cen.concept === "ethnicity" || cen.concept === "race" || cen.concept === "ancestry");
    if ((ethnic && cen.years[cen.years.length - 1] >= 2010) || (c.latam && latestYear(c.latam) >= 2010)) return "census";
    if (ethnic || c.latam) return "censusOld";
    if (c.epr || c.hief) return "research";
    if (c.mig || c.gulf) return "proxy";
    return null;
  }
  function latestYear(l) {
    var y = 0;
    ["afro", "indig"].forEach(function (k) { var t = latestOf(l[k]); if (t) y = Math.max(y, t.year); });
    return y;
  }

  /**
   * The largest group as of a year: [name, share, source]. From the newest census up to that year
   * that counts ethnicity or race, otherwise from Ethnic Power Relations when its groups cover
   * most people. Null if neither.
   */
  function largestAt(iso, year) {
    var c = C[iso];
    if (!c) return null;
    var cen = c.census;
    if (cen && !cen.multi && (cen.concept === "ethnicity" || cen.concept === "race")) {
      var y = null;
      cen.years.forEach(function (cy) { if (cy <= year) y = cy; });
      if (y != null) {
        var row = cen.values[y], best = -1;
        for (var k = 0; k < cen.groups.length - 2; k++) if (row[k] != null && (best < 0 || row[k] > row[best])) best = k;
        if (best >= 0) return [cen.groups[best], row[best], "census " + y];
      }
    }
    var e = c.epr;
    if (e && e.cover >= 80 && e.groups.length >= 2) return [e.groups[0][0], e.groups[0][1], "EPR 2021"];
    return null;
  }

  /** The number a map measure shows for a country (null if none). */
  function value(iso, measure, year) {
    var c = C[iso];
    if (!c) return null;
    if (measure === "largest") { var l = largestAt(iso, year); return l ? l[1] : null; }
    if (measure === "diversity") return diversity(iso, year);
    if (measure === "foreign") return foreign(iso, year);
    if (measure === "afro" || measure === "indig") {
      var t = c.latam && latestOf(c.latam[measure]);
      return t ? t.value : null;
    }
    if (measure === "source") return sourceOf(iso);
    return null;
  }

  function colorFor(measure, v) {
    if (v == null) return null;
    if (measure === "source") return SOURCES[v].color;
    var b = MEASURES[measure].breaks, k = 0;
    while (k < b.length && v >= b[k]) k++;
    // Largest group: a lower share means more mixed, so it runs the other way.
    return measure === "largest" ? SEQ[SEQ.length - 1 - k] : SEQ[k];
  }

  /**
   * Region or world summary: people-weighted diversity score and born-abroad share, using the
   * population of the countries that have each number. `pop(iso)` gives a population.
   */
  function summary(P, year, pop) {
    var dv = 0, dw = 0, fv = 0, fw = 0, counts = { census: 0, censusOld: 0, research: 0, proxy: 0, none: 0 };
    P.members.forEach(function (m) {
      var w = pop(m.iso) || 0;
      var d = diversity(m.iso, Math.min(year, E.hiefLast));
      if (d != null) { dv += d * w; dw += w; }
      var f = foreign(m.iso, Math.max(E.migYears[0], Math.min(year, E.migYears[E.migYears.length - 1])));
      if (f != null) { fv += f * w; fw += w; }
      counts[sourceOf(m.iso) || "none"]++;
    });
    return { diversity: dw ? dv / dw : null, foreign: fw ? fv / fw : null, counts: counts };
  }

  return {
    MEASURES: MEASURES, SOURCES: SOURCES, SEQ: SEQ, GROUP_COLORS: GROUP_COLORS, OTHER_COLOR: OTHER_COLOR,
    UNSTATED_COLOR: UNSTATED_COLOR, MIG_YEARS: E.migYears, HIEF_FIRST: E.hiefFirst, HIEF_LAST: E.hiefLast,
    country: country, value: value, colorFor: colorFor, diversity: diversity, foreign: foreign,
    sourceOf: sourceOf, latestOf: latestOf, summary: summary, largestAt: largestAt,
  };
})();

// Religion view data: Pew Research Center's projections of each country's
// religious makeup in 2020 and 2070 (data-religion.js). Years in between are
// straight-line estimates made here (shares linear, population geometric), not
// Pew's. Regions are added up from Pew's country figures, weighted by people.
"use strict";

var RELIGION = (function () {
  var R = WPS_RELIGION;
  var FIRST = 2020, LAST = 2070;
  var GROUPS = R.groups;
  var NAMES = {
    christian: "Christian", muslim: "Muslim", unaffiliated: "Religiously unaffiliated",
    buddhist: "Buddhist", hindu: "Hindu", jewish: "Jewish", other: "Other religions",
  };
  var PLURAL = {
    christian: "Christians", muslim: "Muslims", unaffiliated: "Unaffiliated", buddhist: "Buddhists",
    hindu: "Hindus", jewish: "Jews", other: "Other religions",
  };
  // Distinct, colorblind-aware colors (no group gets an "alarming" red).
  var K = THEME.CATS;
  var COLORS = {
    christian: K.blue, muslim: K.copper, unaffiliated: K.stone, buddhist: K.plum,
    hindu: K.brass, jewish: K.sky, other: K.umber,
  };

  function unpack(row, year) {
    var t = Math.max(0, Math.min(1, (year - FIRST) / (LAST - FIRST)));
    var pop = row[0] * Math.pow(row[1] / row[0], t);
    var shares = [];
    for (var g = 0; g < 7; g++) shares.push(row[2 + g] + (row[9 + g] - row[2 + g]) * t);
    return { pop: pop, shares: shares };
  }

  /** A country's makeup in a year, or null if Pew doesn't cover it. */
  function country(iso, year) {
    var row = R.countries[iso];
    return row ? unpack(row, year) : null;
  }

  /**
   * A place's makeup: the world from Pew's world row; a country directly;
   * a region added up from its countries. `covered`/`total` say how many of the
   * place's countries Pew covers.
   */
  function place(P, year) {
    if (P.type === "world") return Object.assign(unpack(R.regions.WLD, year), { covered: P.members.length, total: P.members.length, summed: false });
    if (P.type === "country") {
      var c = country(P.iso, year);
      return c ? Object.assign(c, { covered: 1, total: 1, summed: false }) : null;
    }
    var pop = 0, counts = [0, 0, 0, 0, 0, 0, 0], covered = 0;
    P.members.forEach(function (m) {
      var c = country(m.iso, year);
      if (!c) return;
      covered++;
      pop += c.pop;
      for (var g = 0; g < 7; g++) counts[g] += (c.pop * c.shares[g]) / 100;
    });
    if (!covered) return null;
    return { pop: pop, shares: counts.map(function (n) { return (n / pop) * 100; }), covered: covered, total: P.members.length, summed: true };
  }

  function largest(shares) {
    var best = 0;
    for (var g = 1; g < 7; g++) if (shares[g] > shares[best]) best = g;
    return best;
  }

  return {
    FIRST: FIRST, LAST: LAST, GROUPS: GROUPS, NAMES: NAMES, PLURAL: PLURAL, COLORS: COLORS,
    source: R.source, country: country, place: place, largest: largest,
  };
})();

// Projection engine for the World Population Simulator. No DOM code: it runs in
// the page, in Node for the data prep script (../scripts/prep-data.mjs) and in
// the tests (../engine.test.ts).
//
// Method: the cohort-component projection demographers use, by single year of
// age (0–99 and 100+) and sex, one calendar year at a time from mid-2023:
//   1. everyone ages a year and some die (survival from a life table);
//   2. births come from women's fertility by age, split into boys and girls;
//   3. net migrants are added with a typical age profile.
//
// Inputs per country come from the UN's World Population Prospects 2024 (see
// the data file): the mid-2023 population by age and sex, the 2023 death rates
// by age, the 2023 pattern of births by mother's age, and the UN's yearly paths
// for children per woman, mean age of childbearing, life expectancy, boys per
// 100 girls at birth and net migration.
//
// Death rates for later years move between the country's 2023 rates and a
// low-mortality "best practice" schedule (log-linear), by the amount that gives
// the UN's life expectancy for that year (`w`, solved by the prep script).
//
// The engine is a simplified version of the UN's own model, so with every input
// on the UN's path it drifts from the UN's numbers, almost entirely because it
// knows each country's net migration but not the ages of future migrants.
// `calibrate` removes the difference for each age group and sex, using the UN's
// projected pyramids, so the baseline matches the UN and a scenario shows the
// effect of what was changed. Because the difference comes from migration, it's
// scaled with the scenario's migration: with closed borders there's nothing to
// correct (the engine is then within about 1% of the UN for a typical country).
"use strict";

var POPENGINE = (function () {
  var AGES = 101; // 0..99 single years, 100 = 100 and over
  var BASE_YEAR = 2023;
  var LAST_YEAR = 2100;
  var STEPS = LAST_YEAR - BASE_YEAR; // 77
  // Abridged life table age groups used by the UN: 0, 1-4, 5-9, ..., 95-99, 100+.
  var GROUP_START = [0, 1];
  for (var g = 5; g <= 100; g += 5) GROUP_START.push(g);
  // Mothers' age groups for births: 10-14 ... 50-54.
  var FERT_START = [10, 15, 20, 25, 30, 35, 40, 45, 50];

  // ---- Mortality ---------------------------------------------------------

  /** Abridged death rates (22 groups) → single-year death rates (101). */
  function singleYearRates(groupRates) {
    var out = new Float64Array(AGES);
    for (var x = 0; x < AGES; x++) {
      var gi = 0;
      while (gi + 1 < GROUP_START.length && GROUP_START[gi + 1] <= x) gi++;
      out[x] = Math.max(groupRates[gi], 1e-6);
    }
    return out;
  }

  /**
   * Death rates for blend `w`: at w=0 the country's own rates; as `w` rises,
   * each age's rate falls along log-linear steps toward `best` (w=1 reaches it).
   * Where a country is already at or below `best` for an age, that age still
   * improves, but slowly (at least a 0.2 drop in log rate per unit of `w`), so
   * life expectancy always rises with `w` and can go past the best schedule.
   */
  function blendRates(own, best, w) {
    var out = new Float64Array(AGES);
    for (var x = 0; x < AGES; x++) {
      var step = Math.min(Math.log(best[x] / own[x]), -0.2);
      out[x] = own[x] * Math.exp(w * step);
    }
    return out;
  }

  /**
   * Life table from single-year death rates (constant rate within each year).
   * Returns l (survivors to exact age x out of 1), L (person-years lived at
   * age x), T (person-years above x) and e0.
   */
  function lifeTable(m) {
    var l = new Float64Array(AGES + 1);
    var L = new Float64Array(AGES);
    l[0] = 1;
    for (var x = 0; x < AGES - 1; x++) {
      var p = Math.exp(-m[x]);
      l[x + 1] = l[x] * p;
      L[x] = (l[x] * (1 - p)) / m[x];
    }
    L[AGES - 1] = l[AGES - 1] / m[AGES - 1];
    var T = new Float64Array(AGES);
    var sum = 0;
    for (var y = AGES - 1; y >= 0; y--) {
      sum += L[y];
      T[y] = sum;
    }
    return { l: l, L: L, T: T, e0: T[0] };
  }

  /** Survival ratios S[x] = L[x+1]/L[x]; S[99] covers 99 and 100+ into 100+. */
  function survival(lt) {
    var S = new Float64Array(AGES);
    for (var x = 0; x < AGES - 2; x++) S[x] = lt.L[x + 1] / lt.L[x];
    S[AGES - 2] = lt.T[AGES - 1] / lt.T[AGES - 2];
    S[AGES - 1] = S[AGES - 2];
    return { S: S, birth: lt.L[0] };
  }

  /** The blend `w` that gives life expectancy `target` (bisection). */
  function solveW(own, best, target) {
    var lo = -4, hi = 12;
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      if (lifeTable(blendRates(own, best, mid)).e0 < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // ---- Fertility ---------------------------------------------------------

  /** Mothers' age shares by 5-year group (%) → single-year shares summing to 1. */
  function birthShape(groupPct) {
    var out = new Float64Array(AGES);
    var total = 0;
    for (var i = 0; i < FERT_START.length; i++) {
      for (var k = 0; k < 5; k++) out[FERT_START[i] + k] = groupPct[i] / 5;
      total += groupPct[i];
    }
    for (var x = 0; x < AGES; x++) out[x] /= total || 1;
    return out;
  }

  /** Shift a single-year shape `by` years later (linear interpolation). */
  function shiftShape(shape, by) {
    if (Math.abs(by) < 1e-9) return shape;
    var out = new Float64Array(AGES);
    var total = 0;
    for (var x = 0; x < AGES; x++) {
      var src = x - by;
      var a = Math.floor(src), f = src - a;
      var va = a >= 0 && a < AGES ? shape[a] : 0;
      var vb = a + 1 >= 0 && a + 1 < AGES ? shape[a + 1] : 0;
      out[x] = Math.max(0, va * (1 - f) + vb * f);
      total += out[x];
    }
    for (var y = 0; y < AGES; y++) out[y] /= total || 1;
    return out;
  }

  // ---- Migration ---------------------------------------------------------

  // Typical age profile of migrants (a standard Rogers–Castro curve): some
  // children with their parents, a peak in the early twenties, few older people.
  var MIGRATION_PROFILE = (function () {
    var out = new Float64Array(AGES);
    var total = 0;
    for (var x = 0; x < AGES; x++) {
      var v =
        0.02 * Math.exp(-0.1 * x) +
        0.06 * Math.exp(-0.1 * (x - 20) - Math.exp(-0.4 * (x - 20))) +
        0.003;
      if (x > 80) v *= Math.exp(-0.15 * (x - 80));
      out[x] = v;
      total += v;
    }
    for (var y = 0; y < AGES; y++) out[y] /= total;
    return out;
  })();

  // ---- Country preparation -------------------------------------------------

  /** Pre-computes what `project` needs from a country's packed data. */
  function prepare(c, best) {
    if (c._prep) return c._prep;
    var p = {
      ownM: singleYearRates(c.mx.m),
      ownF: singleYearRates(c.mx.f),
      bestM: singleYearRates(best.m),
      bestF: singleYearRates(best.f),
      shape: birthShape(c.pasfr),
    };
    // Blend that reproduces 2023 life expectancy (for "frozen at 2023"); the
    // prep script stores it, and it's solved here only if missing.
    p.w0m = c.w0 ? c.w0.m : solveW(p.ownM, p.bestM, c.e0m[idx(BASE_YEAR)]);
    p.w0f = c.w0 ? c.w0.f : solveW(p.ownF, p.bestF, c.e0f[idx(BASE_YEAR)]);
    p.shapes = {};
    p.tables = { m: {}, f: {} };
    p.path = { m: [], f: [] };
    // Countries with a lot of migration have their own yearly flow by age and
    // sex (`c.migFlow`, thousands per 5-year group, from the prep script): for
    // the Gulf states, for example, young workers arriving and older ones
    // leaving, which keeps the population young even when the net number is
    // small. Years when the UN's net migration differs from that flow's net
    // (`c.migFlowNet`) add or remove the difference with the typical profile.
    p.flowM = new Float64Array(AGES);
    p.flowF = new Float64Array(AGES);
    if (c.migFlow) {
      for (var x = 0; x < AGES; x++) {
        var g5 = Math.min(20, Math.floor(x / 5));
        var span = g5 === 20 ? 1 : 5;
        p.flowM[x] = c.migFlow.m[g5] / span;
        p.flowF[x] = c.migFlow.f[g5] / span;
      }
    }
    c._prep = p;
    return p;
  }

  // ---- Projection ----------------------------------------------------------

  /**
   * Scenario settings (all optional; leaving one out keeps the UN's path):
   *   fertility:  { mode: "un" | "hold" | "replacement" | "target", target, by }
   *               target: children per woman reached by year `by` (default
   *               2050), moving in a straight line from 2024, then held.
   *   fertilityDelta: added to the UN's path from 2024, ramping in by `by`
   *               (used when one setting is applied to a whole region).
   *   lifeDelta:  years added to (or taken from) the UN's life expectancy path,
   *               ramping in by 2050. lifeMode: "un" | "hold" (frozen at 2023).
   *   migration:  multiplier on the UN's net migration (0 = closed borders).
   *               Migrants get the country's own age and sex mix where the data
   *               gives one (`c.migFlow`), otherwise a typical profile.
   *   macShift:   years added to the mean age of childbearing by 2050.
   *   srbNatural: true = 105 boys per 100 girls at birth.
   *   shocks:     [{ type: "pandemic" | "boom" | "bust", year, size }]
   *               pandemic size: extra deaths per 1,000 people that year, mostly
   *               among older people; boom/bust size: children per woman added
   *               or taken away for five years.
   * Returns { years, total, tfr, women, m, f } where m/f are pyramids per year
   * (Float64Array per year, thousands) and total is in thousands. `women` is
   * births ÷ children per woman: women weighted by how likely their age is to
   * have a child, the weight for averaging children per woman across countries.
   * With `opts.keep` false, `groups` (5-year groups) replaces m/f.
   */
  function project(c, best, s, opts) {
    s = s || {};
    var keep = !opts || opts.keep !== false;
    var p = prepare(c, best);
    var fert = s.fertility || { mode: "un" };
    var by = fert.by || 2050;
    var migScale = s.migration == null ? 1 : s.migration;
    var lifeDelta = s.lifeDelta || 0;
    var shocks = s.shocks || [];
    var tfr0 = c.tfr[idx(BASE_YEAR)];
    var mac0 = c.mac[idx(BASE_YEAR)];

    var M = Float64Array.from(c.base.m);
    var F = Float64Array.from(c.base.f);
    var years = [BASE_YEAR];
    var total = [sum(M) + sum(F)];
    var pyrM = [M], pyrF = [F];
    // Without `keep`, only totals, children per woman and the pyramid in 5-year
    // groups are kept per year (enough for the map and for adding countries
    // into regions), and two buffers are reused.
    var tfrs = [c.tfr[idx(BASE_YEAR)]];
    var women = [c.births[idx(BASE_YEAR)] / tfrs[0]];
    var groups = new Float64Array((STEPS + 1) * 42);
    toGroups(M, F, groups, 0);
    var bufM = [new Float64Array(AGES), new Float64Array(AGES)];
    var bufF = [new Float64Array(AGES), new Float64Array(AGES)];
    var bufS = [new Float64Array(AGES), new Float64Array(AGES)];

    function shapeFor(i) {
      var r = Math.min(1, (i - idx(BASE_YEAR)) / (2050 - BASE_YEAR));
      var by = Math.round(((c.mac[i] - mac0) + (s.macShift || 0) * r) * 20) / 20;
      return p.shapes[by] || (p.shapes[by] = shiftShape(p.shape, by));
    }
    function srbFor(i) { return s.srbNatural ? 105 : c.srb[i]; }

    for (var step = 1; step <= STEPS; step++) {
      var year = BASE_YEAR + step;
      var i = idx(year);
      var ramp = Math.min(1, (year - BASE_YEAR) / (2050 - BASE_YEAR));

      // Mortality for this year.
      var hold = s.lifeMode === "hold";
      var wM = hold ? p.w0m : c.w.m[step - 1];
      var wF = hold ? p.w0f : c.w.f[step - 1];
      if (lifeDelta) {
        var ei = hold ? idx(BASE_YEAR) : i;
        wM = wForLife(p, "m", c.e0m[ei] + lifeDelta * ramp, wM);
        wF = wForLife(p, "f", c.e0f[ei] + lifeDelta * ramp, wF);
      }
      var sm, sf;
      if (lifeDelta) {
        sm = survivalAt(p, "m", wM, bufS[0]);
        sf = survivalAt(p, "f", wF, bufS[1]);
      } else {
        // Step 0 holds the 2023 rates, for "frozen".
        sm = survivalOnPath(p, "m", hold ? 0 : step, wM);
        sf = survivalOnPath(p, "f", hold ? 0 : step, wF);
      }
      var extra = pandemicExtra(shocks, year, M, F);

      // Age everyone a year.
      var M2, F2;
      if (keep) { M2 = new Float64Array(AGES); F2 = new Float64Array(AGES); }
      else { M2 = bufM[step % 2]; F2 = bufF[step % 2]; }
      var Sm = sm.S, Sf = sf.S, last = AGES - 1, x;
      if (extra === NO_EXTRA) {
        for (x = 0; x < last; x++) {
          M2[x + 1] = M[x] * Sm[x];
          F2[x + 1] = F[x] * Sf[x];
        }
      } else {
        for (x = 0; x < last; x++) {
          M2[x + 1] = M[x] * Sm[x] * (1 - extra[x]);
          F2[x + 1] = F[x] * Sf[x] * (1 - extra[x]);
        }
      }
      M2[last] += M[last] * Sm[last] * (1 - extra[last]);
      F2[last] += F[last] * Sf[last] * (1 - extra[last]);

      // Births.
      var tfr;
      if (fert.mode === "hold") tfr = tfr0;
      else if (fert.mode === "replacement") tfr = replacementTfr(personYears(sf), shapeFor(i), srbFor(i));
      else if (fert.mode === "target") {
        var r = Math.min(1, (year - BASE_YEAR) / Math.max(1, by - BASE_YEAR));
        tfr = tfr0 + (fert.target - tfr0) * r;
      } else tfr = c.tfr[i];
      if (s.fertilityDelta) tfr += s.fertilityDelta * Math.min(1, (year - BASE_YEAR) / Math.max(1, by - BASE_YEAR));
      for (var j = 0; j < shocks.length; j++) {
        var sh = shocks[j];
        if ((sh.type === "boom" || sh.type === "bust") && year >= sh.year && year < sh.year + 5) {
          tfr += sh.type === "boom" ? sh.size : -sh.size;
        }
      }
      tfr = Math.max(0, tfr);
      tfrs.push(tfr);
      var shape = shapeFor(i);
      var mothers = 0;
      for (var a = 10; a < 55; a++) mothers += shape[a] * 0.5 * (F[a] + F2[a]);
      women.push(mothers);
      var births = tfr * mothers;
      var pBoy = srbFor(i) / (100 + srbFor(i));
      M2[0] = births * pBoy * sm.birth;
      F2[0] = births * (1 - pBoy) * sf.birth;

      // Net migration.
      if (migScale) {
        var typical = 0.5 * migScale * (c.mig[i] - (c.migFlow ? c.migFlowNet : 0));
        var flowM = p.flowM, flowF = p.flowF, profile = MIGRATION_PROFILE;
        for (var y = 0; y < AGES; y++) {
          var share = typical * profile[y];
          var nm = M2[y] + migScale * flowM[y] + share, nf = F2[y] + migScale * flowF[y] + share;
          M2[y] = nm > 0 ? nm : 0;
          F2[y] = nf > 0 ? nf : 0;
        }
      }

      M = M2; F = F2;
      years.push(year);
      if (keep) { pyrM.push(M); pyrF.push(F); total.push(sum(M) + sum(F)); }
      else total.push(toGroups(M, F, groups, step * 42));
    }
    if (!keep) return { years: years, total: total, tfr: tfrs, women: women, groups: groups };
    return { years: years, total: total, tfr: tfrs, women: women, m: pyrM, f: pyrF };
  }

  /**
   * Children per woman needed for each generation of mothers to replace itself
   * (net reproduction rate of 1), given women's survival (life table person-
   * years L), the ages mothers have children at, and boys per 100 girls.
   */
  function replacementTfr(L, shape, srb) {
    var daughters = 0;
    for (var x = 10; x < 55; x++) daughters += shape[x] * L[x];
    return 1 / ((100 / (100 + srb)) * daughters);
  }

  // Life tables are built at steps of 1/16 in the blend `w`, once per country and
  // sex, and read off in between, so dragging a slider doesn't rebuild them.
  var W_STEPS = 16;
  function tableAt(p, sex, k) {
    var seen = p.tables[sex];
    if (seen[k]) return seen[k];
    var lt = lifeTable(sex === "m" ? blendRates(p.ownM, p.bestM, k / W_STEPS) : blendRates(p.ownF, p.bestF, k / W_STEPS));
    var out = survival(lt);
    out.e0 = lt.e0;
    return (seen[k] = out);
  }
  /** Survival for any blend `w`, written into `S` if it's given. */
  function survivalAt(p, sex, w, S) {
    var k = Math.floor(w * W_STEPS), r = w * W_STEPS - k, a = tableAt(p, sex, k), b = tableAt(p, sex, k + 1);
    var Sa = a.S, Sb = b.S;
    S = S || new Float64Array(AGES);
    for (var x = 0; x < AGES; x++) S[x] = Sa[x] + (Sb[x] - Sa[x]) * r;
    return { S: S, birth: a.birth + (b.birth - a.birth) * r };
  }
  /** The same on the UN's own path, kept for later runs (most scenarios use it). */
  function survivalOnPath(p, sex, step, w) {
    var kept = p.path[sex];
    return kept[step] || (kept[step] = survivalAt(p, sex, w));
  }
  /** Person-years lived at each age from survival ratios. */
  function personYears(sv) {
    var L = new Float64Array(AGES);
    L[0] = sv.birth;
    for (var x = 1; x < AGES; x++) L[x] = L[x - 1] * sv.S[x - 1];
    return L;
  }
  /** The blend `w` that gives life expectancy `target`, searching from `near`. */
  function wForLife(p, sex, target, near) {
    var k = Math.floor(near * W_STEPS), limit = 50 * W_STEPS;
    while (k < limit && tableAt(p, sex, k + 1).e0 < target) k++;
    while (k > -limit && tableAt(p, sex, k).e0 > target) k--;
    var a = tableAt(p, sex, k).e0, b = tableAt(p, sex, k + 1).e0;
    return (k + (target - a) / (b - a)) / W_STEPS;
  }

  /**
   * Extra chance of dying at each age in a pandemic year: `size` extra deaths
   * per 1,000 people, weighted heavily toward older ages.
   */
  var NO_EXTRA = new Float64Array(AGES);
  function pandemicExtra(shocks, year, M, F) {
    var size = 0;
    for (var k = 0; k < shocks.length; k++) {
      if (shocks[k].type === "pandemic" && shocks[k].year === year) size += shocks[k].size;
    }
    if (!size) return NO_EXTRA;
    var out = new Float64Array(AGES);
    var weighted = 0, pop = 0;
    for (var x = 0; x < AGES; x++) {
      var v = M[x] + F[x];
      pop += v;
      weighted += v * Math.exp(0.09 * (x - 60));
    }
    var k2 = (size / 1000) * pop / (weighted || 1);
    for (var y = 0; y < AGES; y++) out[y] = Math.min(0.9, k2 * Math.exp(0.09 * (y - 60)));
    return out;
  }

  /**
   * Single-year pyramid → 5-year groups (0–4 … 95–99, 100+): men 0–20, women
   * 21–41. Every year of a run goes into one array, 42 numbers a year; `out` and
   * `at` say where. Returns the total.
   */
  function toGroups(M, F, out, at) {
    var all = M[100] + F[100];
    for (var k = 0, x = 0; k < 20; k++) {
      var m = 0, f = 0;
      for (var end = x + 5; x < end; x++) { m += M[x]; f += F[x]; }
      out[at + k] = m;
      out[at + 21 + k] = f;
      all += m + f;
    }
    out[at + 20] = M[100];
    out[at + 41] = F[100];
    return all;
  }
  /** One year's 42 groups from a run (`step` 0 is 2023). */
  function groupsAt(run, step) { return run.groups.subarray(step * 42, step * 42 + 42); }

  /** Median age from 5-year groups (linear within the group). */
  function groupMedian(g) {
    var tot = 0;
    for (var k = 0; k < 21; k++) tot += g[k] + g[21 + k];
    var half = tot / 2, acc = 0;
    for (var j = 0; j < 21; j++) {
      var v = g[j] + g[21 + j];
      if (acc + v >= half) return j * 5 + (5 * (half - acc)) / (v || 1);
      acc += v;
    }
    return 100;
  }

  /** People 15–64 per person 65+, from 5-year groups. */
  function groupWorkers(g) {
    var work = 0, old = 0;
    for (var k = 3; k < 13; k++) work += g[k] + g[21 + k];
    for (var j = 13; j < 21; j++) old += g[j] + g[21 + j];
    return old ? work / old : Infinity;
  }

  /**
   * The UN's projection by year in 5-year groups (men 0–20, women 21–41). The UN
   * pyramids in the data are ten years apart; between them, the engine's own
   * UN-path run is bent to meet them, and each year is scaled to the UN's total.
   * Where that run is far off for an age group (older migrants in the Gulf, whom
   * it sends home until none are left), a straight line between the UN's pyramids
   * is used instead.
   */
  function unPath(c, D, baseRun) {
    if (c._un) return c._un;
    var own = baseRun.groups, out = new Float64Array(own.length), from = 0;
    var prev = own.slice(0, 42);
    var near = function (un, mine) { return un <= 5 * mine && mine <= 5 * un; };
    D.futYears.forEach(function (year, n) {
      var to = year - BASE_YEAR, next = new Float64Array(42), k;
      for (k = 0; k < 42; k++) {
        var un = k < 21 ? c.fut.m[n][k] : c.fut.f[n][k - 21];
        next[k] = un;
      }
      for (var t = n ? from + 1 : 0; t <= to; t++) {
        var r = (t - from) / (to - from), all = 0, i = t * 42;
        for (k = 0; k < 42; k++) {
          var a = own[from * 42 + k], b = own[to * 42 + k];
          var bend = a && b && near(prev[k], a) && near(next[k], b);
          all += out[i + k] = bend ? own[i + k] * (prev[k] / a + (next[k] / b - prev[k] / a) * r) : prev[k] + (next[k] - prev[k]) * r;
        }
        var fit = all ? c.pop[idx(BASE_YEAR + t)] / all : 1;
        for (k = 0; k < 42; k++) out[i + k] *= fit;
      }
      prev = next;
      from = to;
    });
    c._un = out;
    return out;
  }

  /**
   * What the engine misses on the UN's path, per year and age group, for a
   * scenario with `mig` times the UN's migration. `migRun` is the engine's run
   * with only migration changed (the UN-path run itself when `mig` is 1).
   */
  function correction(un, baseRun, migRun, mig) {
    var miss = new Float64Array(un.length);
    for (var i = 0; i < un.length; i++) miss[i] = mig * (un[i] - baseRun.groups[i]);
    return { ref: migRun.groups, miss: miss };
  }

  /**
   * Fits a run made with `keep: false` to the UN by adding what the engine
   * misses. Where the scenario makes an age group bigger or smaller, the missing
   * part changes too, but by less: migrants themselves don't depend on the
   * scenario's births and deaths, and their children do. The square root sits
   * between the two and matches the UN's own what-if projections best.
   */
  function calibrate(run, fix) {
    var g = run.groups, ref = fix.ref, miss = fix.miss, h = new Float64Array(g.length);
    var total = [], women = [], i = 0;
    for (var t = 0; t < run.years.length; t++) {
      var all = 0, before = 0, after = 0;
      for (var k = 0; k < 42; k++, i++) {
        var a = g[i], b = ref[i], v = a + (a === b || !b ? miss[i] : miss[i] * Math.sqrt(a / b));
        if (v < 0) v = 0;
        h[i] = v;
        all += v;
        // Women of the main childbearing ages, 15–49.
        if (k > 23 && k < 31) { before += a; after += v; }
      }
      total.push(all);
      women.push(run.women[t] * (before ? after / before : 1));
    }
    return { years: run.years, total: total, tfr: run.tfr, women: women, groups: h };
  }

  // ---- Summary measures from a pyramid -----------------------------------

  function medianAge(m, f) {
    var tot = sum(m) + sum(f), half = tot / 2, acc = 0;
    for (var x = 0; x < AGES; x++) {
      var v = m[x] + f[x];
      if (acc + v >= half) return x + (half - acc) / (v || 1);
      acc += v;
    }
    return AGES - 1;
  }

  /** People aged 15–64 for each person aged 65 and over. */
  function workersPerRetiree(m, f) {
    var work = 0, old = 0;
    for (var x = 15; x < 65; x++) work += m[x] + f[x];
    for (var y = 65; y < AGES; y++) old += m[y] + f[y];
    return old ? work / old : Infinity;
  }

  // ---- Helpers -------------------------------------------------------------

  function idx(year) { return year - 1950; }
  function sum(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return t; }

  return {
    AGES: AGES,
    BASE_YEAR: BASE_YEAR,
    LAST_YEAR: LAST_YEAR,
    GROUP_START: GROUP_START,
    MIGRATION_PROFILE: MIGRATION_PROFILE,
    singleYearRates: singleYearRates,
    blendRates: blendRates,
    lifeTable: lifeTable,
    solveW: solveW,
    survivalAt: survivalAt,
    wForLife: wForLife,
    replacementTfr: replacementTfr,
    birthShape: birthShape,
    shiftShape: shiftShape,
    prepare: prepare,
    project: project,
    unPath: unPath,
    correction: correction,
    calibrate: calibrate,
    medianAge: medianAge,
    workersPerRetiree: workersPerRetiree,
    groupsAt: groupsAt,
    groupMedian: groupMedian,
    groupWorkers: groupWorkers,
    idx: idx,
    sum: sum,
  };
})();

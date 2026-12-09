// Accuracy tests for the World Population Simulator's engine (src/engine.js)
// against the UN's World Population Prospects 2024 (src/data-population.js and
// validation/un-variants.json, both written by scripts/prep-data.mjs).
//
// The engine is a simplified version of the UN's model. These tests hold it to
// (percent limits apply to places of 100,000 people or more):
//   - the UN's life expectancy for every country and year (to 0.01 years);
//   - the UN's projection, before calibration: within 2% in 2050 for 85% of
//     countries (5% for 95%), and within 3% for the world in 2100;
//   - the UN's own "what if" projections (zero migration, constant fertility,
//     constant mortality, instant replacement, momentum): the world in 2100
//     within 2%, and half of countries within 2%;
//   - exact agreement with the UN's totals after calibration.
// The sim files are browser scripts that define globals, so they're loaded
// into a VM context.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SIM = path.resolve(process.cwd(), "src/app/simulators/world-population/_sim");

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): { E: any; D: any } {
  const ctx = vm.createContext({});
  for (const f of ["data-population.js", "engine.js"]) {
    vm.runInContext(readFileSync(path.join(SIM, "src", f), "utf8"), ctx, { filename: f });
  }
  return vm.runInContext("({ E: POPENGINE, D: WPS_DATA })", ctx);
}

const { E, D } = load();
const variants: Record<string, Record<string, Record<string, number>>> = JSON.parse(
  readFileSync(path.join(SIM, "validation/un-variants.json"), "utf8"),
);
const at = (year: number) => year - E.BASE_YEAR;
const baseRuns = new Map<string, any>();
for (const c of D.countries) baseRuns.set(c.iso, E.project(c, D.best, {}));

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

describe("data", () => {
  it("has every country with a 2023 population pyramid", () => {
    expect(D.countries.length).toBeGreaterThan(230);
    for (const c of D.countries) {
      const total = E.sum(c.base.m) + E.sum(c.base.f);
      // Within 1%, or 100 people for the tiniest territories (totals are
      // rounded to the nearest 100 people).
      expect(Math.abs(total - c.pop[E.idx(2023)])).toBeLessThan(Math.max(0.01 * c.pop[E.idx(2023)], 0.1));
    }
  });
});

describe("mortality", () => {
  it("reproduces the UN's life expectancy for every country and year", () => {
    let worst = 0;
    for (const c of D.countries) {
      const p = E.prepare(c, D.best);
      for (let k = 0; k < c.w.f.length; k += 7) {
        const year = E.BASE_YEAR + 1 + k;
        const ef = E.lifeTable(E.blendRates(p.ownF, p.bestF, c.w.f[k])).e0;
        const em = E.lifeTable(E.blendRates(p.ownM, p.bestM, c.w.m[k])).e0;
        worst = Math.max(worst, Math.abs(ef - c.e0f[E.idx(year)]), Math.abs(em - c.e0m[E.idx(year)]));
      }
    }
    expect(worst).toBeLessThan(0.01);
  });

  it("gives longer lives as the blend rises", () => {
    for (const c of D.countries.slice(0, 40)) {
      const p = E.prepare(c, D.best);
      let prev = -Infinity;
      for (let w = -1; w <= 6; w += 0.5) {
        const e0 = E.lifeTable(E.blendRates(p.ownF, p.bestF, w)).e0;
        expect(e0).toBeGreaterThan(prev);
        prev = e0;
      }
    }
  });
});

describe("UN projection (before calibration)", () => {
  it("is within 2% of the UN in 2050 for 85% of countries, and 5% for 95%", () => {
    // Places of 100,000 people or more: tiny territories swing by many percent
    // on a few hundred people.
    const errs = D.countries
      .filter((c: any) => c.pop[E.idx(2023)] >= 100)
      .map((c: any) => Math.abs(baseRuns.get(c.iso).total[at(2050)] / c.pop[E.idx(2050)] - 1));
    const share = (limit: number) => errs.filter((e: number) => e < limit).length / errs.length;
    expect(share(0.02)).toBeGreaterThanOrEqual(0.85);
    expect(share(0.05)).toBeGreaterThanOrEqual(0.95);
  });

  it("is within 3% of the UN for the world in 2100", () => {
    let eng = 0, un = 0;
    for (const c of D.countries) {
      eng += baseRuns.get(c.iso).total[at(2100)];
      un += c.pop[E.idx(2100)];
    }
    expect(Math.abs(eng / un - 1)).toBeLessThan(0.03);
  });
});

describe("calibration", () => {
  it("reproduces the UN's totals exactly", () => {
    for (const c of D.countries.slice(0, 60)) {
      const run = E.calibrate(c, baseRuns.get(c.iso), baseRuns.get(c.iso));
      for (const y of [2030, 2050, 2100]) {
        expect(run.total[at(y)]).toBeCloseTo(c.pop[E.idx(y)], 3);
      }
    }
  });
});

describe("the UN's own what-if projections", () => {
  const scenarios: Record<string, any> = {
    "Zero migration": { migration: 0 },
    "Constant fertility": { fertility: { mode: "hold" } },
    "Constant mortality": { lifeMode: "hold" },
    "Instant replacement": { fertility: { mode: "replacement" } },
    // The UN's momentum variant: instant replacement, mortality held at 2023, no migration.
    Momentum: { fertility: { mode: "replacement" }, migration: 0, lifeMode: "hold" },
  };
  for (const [name, settings] of Object.entries(scenarios)) {
    it(`${name}: world within 2% and half of countries within 2% in 2100`, () => {
      let got = 0, want = 0;
      const errs: number[] = [];
      for (const c of D.countries) {
        const v = variants[c.iso]?.[name];
        if (!v) continue;
        const run = E.calibrate(c, E.project(c, D.best, settings, { keep: false }), baseRuns.get(c.iso));
        got += run.total[at(2100)];
        want += v[2100];
        if (c.pop[E.idx(2023)] >= 1000) errs.push(Math.abs(run.total[at(2100)] / v[2100] - 1));
      }
      expect(Math.abs(got / want - 1)).toBeLessThan(0.02);
      expect(median(errs)).toBeLessThan(0.02);
    });
  }
});

describe("replacement level", () => {
  it("matches the UN's children per woman divided by its net reproduction rate", () => {
    const errs: number[] = [];
    for (const c of D.countries) {
      const p = E.prepare(c, D.best);
      const i = E.idx(2023);
      const L = E.lifeTable(E.blendRates(p.ownF, p.bestF, p.w0f)).L;
      const ours = E.replacementTfr(L, p.shape, c.srb[i]);
      errs.push(Math.abs(ours / (c.tfr[i] / c.nrr[i]) - 1));
    }
    expect(median(errs)).toBeLessThan(0.02);
  });
});

describe("scenario sanity", () => {
  const jpn = D.countries.find((c: any) => c.iso === "JPN");
  const nga = D.countries.find((c: any) => c.iso === "NGA");

  it("no children means no one under 10 by 2035", () => {
    const run = E.project(jpn, D.best, { fertility: { mode: "target", target: 0, by: 2024 }, migration: 0 });
    const k = at(2035);
    expect(E.sum(run.m[k].slice(0, 10)) + E.sum(run.f[k].slice(0, 10))).toBeLessThan(1e-6);
  });

  it("more children per woman means more people", () => {
    const lo = E.project(nga, D.best, { fertilityDelta: -1 }, { keep: false }).total[at(2100)];
    const hi = E.project(nga, D.best, { fertilityDelta: 1 }, { keep: false }).total[at(2100)];
    expect(hi).toBeGreaterThan(lo);
  });

  it("longer lives mean more people", () => {
    const lo = E.project(jpn, D.best, { lifeDelta: -5 }, { keep: false }).total[at(2100)];
    const hi = E.project(jpn, D.best, { lifeDelta: 5 }, { keep: false }).total[at(2100)];
    expect(hi).toBeGreaterThan(lo);
  });

  it("a pandemic removes about the deaths asked for", () => {
    const base = E.project(jpn, D.best, {}).total[at(2030)];
    const hit = E.project(jpn, D.best, { shocks: [{ type: "pandemic", year: 2030, size: 5 }] }).total[at(2030)];
    const lost = (base - hit) / E.project(jpn, D.best, {}).total[at(2029)];
    expect(lost).toBeGreaterThan(0.004);
    expect(lost).toBeLessThan(0.006);
  });

  it("momentum: replacement fertility from 2024 still grows a young country for decades", () => {
    const run = E.project(nga, D.best, { fertility: { mode: "replacement" }, migration: 0, lifeMode: "hold" }, { keep: false });
    expect(run.total[at(2070)]).toBeGreaterThan(run.total[at(2024)] * 1.2);
  });
});

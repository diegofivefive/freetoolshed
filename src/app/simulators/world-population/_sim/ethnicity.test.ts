// Checks the race and ethnicity data (src/data-ethnicity.js) and the ETHNICITY
// helpers. Run with `pnpm test`.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SIM = path.resolve(process.cwd(), "src/app/simulators/world-population/_sim");

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): { X: any; E: any; D: any } {
  const ctx = vm.createContext({});
  for (const f of ["data-population.js", "data-ethnicity.js", "theme.js", "ethnicity.js"]) {
    vm.runInContext(readFileSync(path.join(SIM, "src", f), "utf8"), ctx, { filename: f });
  }
  return vm.runInContext("({ X: WPS_ETHNICITY, E: ETHNICITY, D: WPS_DATA })", ctx);
}

const { X, E, D } = load();
const countries: [string, any][] = Object.entries(X.countries);
const unCodes = new Set<string>(D.countries.map((c: any) => c.iso));
const isShare = (v: unknown) => v == null || (typeof v === "number" && v >= 0 && v <= 100);

describe("race and ethnicity data", () => {
  it("covers the expected number of countries", () => {
    const n = (k: string) => countries.filter(([, c]) => c[k]).length;
    expect(n("census")).toBeGreaterThanOrEqual(100);
    expect(n("epr")).toBeGreaterThanOrEqual(160);
    expect(n("hief")).toBeGreaterThanOrEqual(150);
    expect(n("mig")).toBeGreaterThanOrEqual(225);
    expect(n("largest")).toBeGreaterThanOrEqual(150);
  });

  it("uses only codes from the UN population data", () => {
    for (const [iso] of countries) expect(unCodes.has(iso), iso).toBe(true);
  });

  it("keeps every share between 0 and 100", () => {
    for (const [iso, c] of countries) {
      if (c.census) for (const y of c.census.years) for (const v of c.census.values[y]) expect(isShare(v), iso + " " + y).toBe(true);
      if (c.latam) for (const k of ["afro", "indig"]) for (const v of Object.values(c.latam[k] || {})) expect(isShare(v), iso + " " + k).toBe(true);
      if (c.epr) for (const [, v] of c.epr.groups) expect(isShare(v), iso + " epr").toBe(true);
      if (c.mig) for (const v of c.mig.v) expect(isShare(v), iso + " mig").toBe(true);
      if (c.largest) expect(c.largest[1], iso + " largest").toBeGreaterThan(0);
      if (c.gulf) expect(isShare(c.gulf.nationals)).toBe(true);
    }
  });

  it("has census groups that add up to about 100%, unless people can be in more than one group", () => {
    for (const [iso, c] of countries) {
      if (!c.census || c.census.multi) continue;
      for (const y of c.census.years) {
        const sum = c.census.values[y].reduce((a: number, b: number | null) => a + (b || 0), 0);
        expect(sum, iso + " " + y).toBeGreaterThan(90);
        expect(sum, iso + " " + y).toBeLessThan(c.census.overlap ? 105 : 101.5);
      }
    }
  });

  it("has one value per group and year", () => {
    for (const [iso, c] of countries) {
      if (c.census) for (const y of c.census.years) expect(c.census.values[y].length, iso).toBe(c.census.groups.length);
      if (c.proj) for (const s of c.proj.scen) {
        expect(s.values.length, iso).toBe(c.proj.groups.length);
        for (const v of s.values) expect(v.length, iso).toBe(c.proj.years.length);
      }
      if (c.mig) expect(c.mig.v.length, iso).toBe(X.migYears.length);
      if (c.hief) expect(c.hief[0] + c.hief.length - 2, iso).toBeLessThanOrEqual(X.hiefLast);
    }
  });

  it("keeps diversity scores between 0 and 1", () => {
    for (const [iso, c] of countries) if (c.hief) for (const v of c.hief.slice(1)) expect(v == null || (v >= 0 && v <= 1), iso).toBe(true);
  });

  it("has official projections for the US, Canada and New Zealand only", () => {
    expect(countries.filter(([, c]) => c.proj).map(([iso]) => iso).sort()).toEqual(["CAN", "NZL", "USA"]);
  });
});

describe("official projections", () => {
  const P = (iso: string) => X.countries[iso].proj;

  it("keeps the past the same in every scenario", () => {
    for (const iso of ["USA", "CAN"]) {
      const p = P(iso), last = p.histEnd ?? p.years[0];
      for (const s of p.scen) for (let k = 0; k < p.groups.length; k++) {
        p.years.forEach((y: number, i: number) => { if (y <= last) expect(s.values[k][i], iso + " " + s.name).toBe(p.scen[0].values[k][i]); });
      }
    }
  });

  it("has shares that add up to about 100% in the US and Canada", () => {
    for (const iso of ["USA", "CAN"]) {
      const p = P(iso);
      for (const s of p.scen) p.years.forEach((y: number, i: number) => {
        const sum = s.values.reduce((a: number, v: number[]) => a + v[i], 0);
        expect(sum, iso + " " + y).toBeGreaterThan(99);
        expect(sum, iso + " " + y).toBeLessThan(101);
      });
    }
  });

  it("has age pyramids that match the totals", () => {
    const p = P("USA"), i = p.years.indexOf(2024);
    const total = p.ages.data[i].flat(2).reduce((a: number, b: number) => a + b, 0);
    expect(total).toBeGreaterThan(330000); // thousands
    expect(total).toBeLessThan(350000);
    expect(P("CAN").ages.data.length).toBe(P("CAN").years.length);
    expect(P("NZL").ageMix.data[0][0].reduce((a: number, b: number) => a + b, 0)).toBeCloseTo(100, 0);
  });

  it("projects more change with more immigration in the US", () => {
    const p = P("USA"), i = p.years.indexOf(2060), white = 1;
    const byName = (n: string) => p.scen.find((s: any) => s.name === n).values[white][i];
    expect(byName("High immigration")).toBeLessThan(byName("Main series"));
    expect(byName("No immigration")).toBeGreaterThan(byName("Main series"));
  });
});

describe("ETHNICITY helpers", () => {
  it("follows the census in force in a year for the largest group", () => {
    expect(E.largestAt("USA", 2005)).toEqual(["White", 75.1, "census 2000"]);
    expect(E.largestAt("USA", 2024)[2]).toBe("census 2020");
    expect(E.largestAt("BRA", 2015)[0]).toBe("White");
    expect(E.largestAt("BRA", 2024)[0]).toBe("Pardo (mixed race)");
  });

  it("reads the US census", () => {
    expect(E.country("USA").census.concept).toBe("race");
    expect(E.value("USA", "largest", 2024)).toBeCloseTo(61.6, 0);
  });

  it("interpolates the born-abroad share between UN years", () => {
    const a = E.foreign("DEU", 2020), b = E.foreign("DEU", 2024), mid = E.foreign("DEU", 2022);
    expect(mid).toBeGreaterThanOrEqual(Math.min(a, b));
    expect(mid).toBeLessThanOrEqual(Math.max(a, b));
  });

  it("colors every measure or returns null for no data", () => {
    for (const m of Object.keys(E.MEASURES)) {
      for (const [iso] of countries) {
        const v = E.value(iso, m, E.MEASURES[m].years ? E.MEASURES[m].years[1] : 2024);
        const col = E.colorFor(m, v);
        expect(v == null ? col == null : typeof col === "string", iso + " " + m).toBe(true);
      }
    }
  });

  it("gives a people-weighted world summary in a sensible range", () => {
    const members = D.countries.map((c: any) => ({ iso: c.iso }));
    const pop = (iso: string) => D.countries.find((c: any) => c.iso === iso)?.pop?.[2024 - D.first] ?? 1;
    const s = E.summary({ members }, 2024, pop);
    expect(s.diversity).toBeGreaterThan(0.2);
    expect(s.diversity).toBeLessThan(0.7);
    expect(s.foreign).toBeGreaterThan(1);
    expect(s.foreign).toBeLessThan(15);
  });
});

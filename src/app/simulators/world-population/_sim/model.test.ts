// Checks the numbers the page shows (src/model.js) against the UN's own figures,
// how settings combine between the world, regions and countries, and that every
// place can be reached on the map. Run with `pnpm test`.
import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SIM = path.resolve(process.cwd(), "src/app/simulators/world-population/_sim");

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): { M: any; D: any; MAP: any; shapes: any } {
  const ctx = vm.createContext({ setTimeout });
  for (const f of ["vendor-d3.js", "data-map.js", "data-population.js", "engine.js", "model.js", "theme.js", "map.js"]) {
    vm.runInContext(readFileSync(path.join(SIM, "src", f), "utf8"), ctx, { filename: f });
  }
  return vm.runInContext("({ M: MODEL, D: WPS_DATA, MAP, shapes: WPS_MAP })", ctx);
}
const { M, D, MAP, shapes } = load();
const i = (year: number) => year - D.first;
const areas = Object.values<any>(M.places).filter((p) => p.type !== "country");

beforeEach(() => M.reset());

describe("numbers on the UN's path", () => {
  it("shows the UN's own figures for the world and every region", () => {
    for (const p of areas) {
      for (const y of [1960, 2000, 2024, 2050, 2100]) {
        const s = M.summary(p.key, y);
        expect(s.tfr, `${p.name} ${y}`).toBe(p.un.tfr[i(y)]);
        expect(s.e0).toBe(p.un.e0[i(y)]);
        expect(s.median).toBe(p.un.median[i(y)]);
      }
    }
    expect(M.summary("W", 2024).tfr).toBe(2.25);
  });

  it("shows the same number in the panel and on the map", () => {
    M.set("C:JPN", "fertDelta", 0.5);
    M.set("C:OMN", "mig", 0);
    for (const c of D.countries) {
      const s = M.summary("C:" + c.iso, 2060);
      for (const m of ["tfr", "e0", "median", "migRate"]) expect(s[m], `${c.iso} ${m}`).toBeCloseTo(M.countryValue(c, m, 2060), 5);
    }
  });

  it("uses the UN's January 2026 correction for Togo", () => {
    expect(M.byIso.TGO.pop[i(2022)]).toBeCloseTo(8068.6, 1);
  });
});

describe("scenarios", () => {
  it("moves the world's average by what was asked", () => {
    M.set("W", "fertDelta", -0.5);
    M.set("W", "lifeDelta", 5);
    const s = M.summary("W", 2050), un = M.places.W.un;
    expect(s.tfr - un.tfr[i(2050)]).toBeGreaterThan(-0.65);
    expect(s.tfr - un.tfr[i(2050)]).toBeLessThan(-0.45);
    expect(s.e0 - un.e0[i(2050)]).toBeGreaterThan(4.5);
    expect(s.e0 - un.e0[i(2050)]).toBeLessThan(5.5);
  });

  it("changes the median age smoothly from the UN's figure", () => {
    for (const iso of ["JPN", "SAU", "NGA"]) {
      const un = M.byIso[iso].median[i(2060)];
      M.set("C:" + iso, "fertDelta", 0.1);
      const got = M.countryValue(M.byIso[iso], "median", 2060);
      expect(got, iso).toBeLessThan(un);
      expect(got, iso).toBeGreaterThan(un - 1.5);
    }
  });
});

describe("settings for places inside places", () => {
  it("lets a country stay on the UN's path when the world doesn't", () => {
    M.set("W", "mig", 0);
    M.set("W", "fertMode", "replacement");
    M.set("W", "lifeHold", true);
    M.set("C:JPN", "mig", 1);
    M.set("C:JPN", "fertMode", "un");
    M.set("C:JPN", "lifeHold", false);
    expect(M.settingsFor("C:JPN")).toEqual(M.DEFAULTS);
    expect(M.runFor(M.byIso.JPN)).toBeNull();
    expect(M.settingsFor("C:KOR").mig).toBe(0);
  });

  it("lets a country follow its region again, and forgets choices that no longer matter", () => {
    M.set("W", "mig", 0);
    M.set("C:JPN", "mig", 1);
    M.clear("C:JPN", ["mig"]);
    expect(M.settingsFor("C:JPN").mig).toBe(0);
    M.set("C:JPN", "mig", 1);
    M.reset("W");
    expect(M.changedPlaces()).toEqual([]);
  });
});

describe("map", () => {
  it("has a shape or a dot for every country and area", () => {
    const drawn = new Set(shapes.features.map((f: any) => f.properties.iso));
    for (const c of D.countries) expect(drawn.has(c.iso) !== (c.iso in MAP.DOTS), c.name).toBe(true);
    expect(Object.keys(MAP.DOTS).every((iso) => M.byIso[iso])).toBe(true);
  });
});

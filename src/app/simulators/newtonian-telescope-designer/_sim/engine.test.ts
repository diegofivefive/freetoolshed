// Tests for the designer's plain-JS math. The sim files are browser scripts
// that define globals, so they're loaded into a VM context.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SRC = path.resolve(process.cwd(), "src/app/simulators/newtonian-telescope-designer/_sim/src");

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): { E: any; DATA: any; FIELDS: any } {
  const ctx = vm.createContext({});
  for (const f of ["engine.js", "data.js", "fields.js"]) {
    vm.runInContext(readFileSync(path.join(SRC, f), "utf8"), ctx, { filename: f });
  }
  return vm.runInContext("({ E: ENGINE, DATA, FIELDS })", ctx);
}

const { E, DATA, FIELDS } = load();
const dob = {
  aperture: 203.2, ratio: 6, secondary: 47, tubeId: 235, wall: 2, focuserHeight: 60, focusAbove: 20,
  travel: 38, extension: 0, focuserBore: 50.8, frontLen: 160, backLen: 80, offset: true, solidTube: true,
  thickness: 30, glassDensity: 2.23, reflectivity: 0.91, focuserKg: 0.8, finderKg: 0.5,
};

/** Share of light patterns that overlap, counted on a grid: the textbook definition of MTF. */
function mtfByCounting(v: number, e: number) {
  const n = 400;
  const clear = (x: number, y: number) => { const r = Math.hypot(x, y); return r <= 1 && r >= e; };
  let both = 0, all = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (3 * (i + 0.5)) / n - 1.5, y = (3 * (j + 0.5)) / n - 1.5;
    if (clear(x, y)) all++;
    if (clear(x - v, y) && clear(x + v, y)) both++;
  }
  return both / all;
}

describe("secondary mirror", () => {
  const l = E.layout(dob);
  it("is offset by a / 4N", () => expect(l.offset).toBeCloseTo(47 / 24, 3));
  it("lights the field it was sized for", () => {
    const a = E.secondaryFor(dob, 12, l.throwLen);
    expect(E.fullField({ ...dob, secondary: a }, l.throwLen)).toBeCloseTo(12, 3);
  });
  it("agrees with ray tracing on where falloff starts", () => {
    const edge = E.fullField(dob, l.throwLen) / 2;
    expect(E.lit(dob, l, edge * 0.95, 0)).toBeCloseTo(1, 2);
    expect(E.lit(dob, l, edge * 1.6, 0)).toBeLessThan(0.98);
  });
});

describe("sharpness", () => {
  for (const v of [0.05, 0.2, 0.35, 0.5, 0.8]) {
    it(`passes the right contrast at ${v} of the cutoff`, () => expect(Math.abs(E.mtf(v, 0.3) - mtfByCounting(v, 0.3))).toBeLessThan(0.01));
  }
  it("gives an 8-inch f/6 sphere about 0.83 wave of error", () => {
    expect(E.figure(dob).wave).toBeCloseTo(0.835, 2);
  });
});

describe("faint limits", () => {
  it("matches Crumey's naked-eye limit under a dark sky", () => {
    expect(E.starLimit(7, 7, 7, 21.5, 1, 2 / Math.SQRT2)).toBeCloseTo(6.05, 1);
  });
  it("rises with aperture", () => {
    expect(E.starLimit(400, 2, 7, 21.5, 0.75, 2)).toBeGreaterThan(E.starLimit(200, 2, 7, 21.5, 0.75, 2) + 1.4);
  });
});

describe("shooting without tracking", () => {
  const cam = { rn: 1 };
  it("moves the sky 15 arcseconds a second at the equator and less toward the pole", () => {
    expect(E.drift(0)).toBeCloseTo(15.04, 2);
    expect(E.drift(60)).toBeCloseTo(7.52, 2);
    expect(E.drift(90)).toBeCloseTo(0, 6);
  });
  it("loses 9% to camera noise at the recommended shot length, and more below it", () => {
    const sky = 0.25, best = E.subExposure(cam, sky);
    expect(E.stackValue(cam, sky, best)).toBeCloseTo(1 / 1.1, 3);
    expect(E.stackValue(cam, sky, best / 100)).toBeLessThan(0.1);
  });
  it("shows fainter stars in longer shots, and fewer when they trail", () => {
    const o = { blur: 2, trail: 0, scale: 0.5, skyRate: 0.25, rate22: 0.06, rn: 1, sub: 0.2 };
    expect(E.shotLimit({ ...o, sub: 2 })).toBeGreaterThan(E.shotLimit(o) + 1);
    expect(E.shotLimit({ ...o, trail: 20 })).toBeLessThan(E.shotLimit(o));
  });
});

describe("data", () => {
  it("has unique ids", () => {
    for (const list of [DATA.EYEPIECES, DATA.CAMERAS, DATA.BARLOWS, DATA.FOCUSERS, DATA.PRESETS, DATA.TARGETS]) {
      const ids = list.map((x: any) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it("starting designs point at parts that exist", () => {
    const has = (list: any[], id: string) => list.some((x) => x.id === id);
    for (const p of DATA.PRESETS) {
      for (const e of p.eyepieces) expect(has(DATA.EYEPIECES, e), `${p.id} ${e}`).toBe(true);
      expect(has(DATA.CAMERAS, p.camera), `${p.id} ${p.camera}`).toBe(true);
      expect(has(DATA.TARGETS, p.target), `${p.id} ${p.target}`).toBe(true);
    }
  });
  it("credits every sky picture and has stars for every deep-sky target", () => {
    for (const t of DATA.TARGETS) {
      if (t.kind === "moon" || t.kind === "planet") continue;
      const f = FIELDS[t.id];
      expect(f?.stars.length, t.id).toBeGreaterThan(1000);
      expect(f.stars.length % 4).toBe(0);
      if (f.img) expect(f.credit[0].length, t.id).toBeGreaterThan(2);
    }
  });
  it("puts Orion's stars where they belong", () => {
    const s = FIELDS.m42.stars;
    const near = (x: number, y: number, mag: number) => {
      for (let i = 0; i < s.length; i += 4) if (Math.hypot(s[i] / 100 - x, s[i + 1] / 100 - y) < 0.6 && Math.abs(s[i + 2] / 100 - mag) < 0.2) return true;
      return false;
    };
    expect(near(-0.2, 0.1, 5.13)).toBe(true); // Theta 1 C, in the Trapezium
    expect(near(2.2, -31.1, 2.77)).toBe(true); // Iota Orionis
  });
});

// Facts and textbook results from the December 2026 audit. See README.md for the full checks.
describe("audit", () => {
  it("puts the Paracorr where Tele Vue says, about 3/4 inch in, and leaves the Nexus parfocal", () => {
    const cc = (f: number) => DATA.CORRECTORS.find((c: any) => c.factor === f);
    expect(E.train({ kind: "eyepiece" }, null, cc(1.15)).need).toBeCloseTo(19, 0);
    expect(cc(0.75).shift).toBe(0);
  });
  it("agrees with itself: an object as small as a star vanishes at the star limit", () => {
    for (const exit of [0.5, 1, 2, 4]) for (const sky of [18.4, 20.5, 21.8]) {
      const mag = E.starLimit(250, exit, 6.5, sky, 0.75, 2);
      const seen = E.visibility({ mag, w: 0.002, h: 0.002 }, 250 / exit, exit, 6.5, sky, 0.75, 2).ratio;
      expect(Math.abs(seen - 1), `${exit} mm, SQM ${sky}`).toBeLessThan(0.06);
    }
  });
  it("hides the Horsehead from 8 inches under a rural sky, as observers report", () => {
    const horse = DATA.TARGETS.find((t: any) => t.id === "b33");
    const best = (D: number, sky: number, skill: number) => Math.max(...[2, 3, 4, 5, 6].map((x) => E.bestPart(horse, D / x, x, 6.5, sky, 0.75, skill)));
    expect(best(203.2, 20.5, 2)).toBeLessThan(0.45);
    expect(best(406.4, 21.8, 1.4)).toBeGreaterThan(1);
  });
  it("keeps published eyepiece field stops", () => {
    const stop = (f: number, afov: number) => DATA.EYEPIECES.filter((e: any) => e.f === f && e.afov === afov).map((e: any) => e.stop);
    expect(stop(40, 68)).toContain(45.5);
    expect(stop(25, 100)).toContain(41);
  });
});

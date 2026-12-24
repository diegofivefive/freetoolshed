// Tests for the simulator's plain-JS math. The sim files are browser scripts
// that define globals, so they're loaded into a VM context.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SRC = path.resolve(process.cwd(), "src/app/simulators/solar-eclipse/_sim/src");

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): { ECLIPSES: any; ENGINE: any; PHOTO: any; CONTENT: any; SPACE: any } {
  const ctx = vm.createContext({});
  for (const f of ["eclipses.js", "engine.js", "photo.js", "content.js", "space.js"]) {
    vm.runInContext(readFileSync(path.join(SRC, f), "utf8"), ctx, { filename: f });
  }
  return vm.runInContext("({ ECLIPSES, ENGINE, PHOTO, CONTENT, SPACE })", ctx);
}

const { ECLIPSES, ENGINE, PHOTO, CONTENT, SPACE } = load();
const at = (id: string, name: string) => {
  const e = ECLIPSES.byId(id);
  const p = e.places.find((x: any) => x[0].startsWith(name));
  return ENGINE.local(e, p[1], p[2]);
};

describe("against Espenak's published values at greatest eclipse", () => {
  for (const e of ECLIPSES.list) {
    it(e.name, () => {
      // The published values use the forecast delta T, so the check does too.
      const l = ENGINE.local(e, e.check.lat, e.check.lon, e.dT);
      expect(l.kind).toBe(e.kind);
      if (e.kind === "partial") expect(Math.abs(l.mag - e.check.mag)).toBeLessThan(0.001);
      else expect(Math.abs(l.dur - e.check.dur)).toBeLessThan(1);
      const [h, m, s] = e.check.ut.split(":").map(Number);
      // With no central path, greatest eclipse is when the axis passes closest to Earth's center.
      const off = (t: number) => { const f = SPACE.frame(e, t); return Math.hypot(f.ax, f.ay); };
      const tm = e.kind === "partial" ? ENGINE.minimize(off, -1, 1) : l.max;
      if (e.kind === "partial") expect(off(tm)).toBeCloseTo(e.check.gamma, 3);
      const ut = (e.t0 + tm) * 3600 - e.dT;
      expect(Math.abs(ut - (h * 3600 + m * 60 + s))).toBeLessThan(3);
    });
  }
});

describe("places", () => {
  it("are inside or outside the central path as labelled", () => {
    for (const e of ECLIPSES.list) {
      for (const p of e.places) {
        const l = ENGINE.local(e, p[1], p[2]);
        expect(l.kind, `${e.id} ${p[0]}`).toBe(p[0].includes("(partial)") ? "partial" : e.kind);
        expect(l.up, `${e.id} ${p[0]}`).toBe(true);
      }
    }
  });

  it("have contacts in order", () => {
    const l = at("2027", "Luxor");
    expect([l.c1, l.c2, l.max, l.c3, l.c4]).toEqual([l.c1, l.c2, l.max, l.c3, l.c4].sort((a, b) => a - b));
    expect(l.dur).toBeGreaterThan(375);
    expect(l.dur).toBeLessThan(385);
  });

  it("just outside the path are not total", () => {
    const l = at("2026", "Madrid");
    expect(l.kind).toBe("partial");
    expect(l.obsc).toBeLessThan(1);
  });
});

describe("partial eclipse of 2029", () => {
  const e = ECLIPSES.byId("2029");

  it("has no central path", () => {
    expect(ENGINE.path(e)).toHaveLength(0);
  });

  it("matches published city values", () => {
    // Share covered, from the Wikipedia table for this eclipse.
    for (const [name, pct] of [["Seattle", 71.1], ["New York", 40.79], ["Mexico City", 25.9]] as const) {
      expect(Math.abs(at("2029", name).obsc * 100 - pct), name).toBeLessThan(0.5);
    }
  });

  it("maps coverage the same way as the full calculation", () => {
    for (const p of e.places) {
      expect(Math.abs(ENGINE.cover(e, p[1], p[2]) - ENGINE.local(e, p[1], p[2]).obsc), p[0]).toBeLessThan(0.005);
    }
  });
});

describe("photography", () => {
  it("matches NASA's exposure table", () => {
    // Table 23: prominences (Q 9) at ISO 100, f/8 is 1/800 s; corona at 1 radius (Q 1) is about 1/3 s.
    expect(PHOTO.shutter(9, 8, 100)).toBeCloseTo(1 / 800, 4);
    expect(PHOTO.shutter(1, 8, 100)).toBeCloseTo(0.32, 2);
  });

  it("calls a correctly filtered partial Sun good", () => {
    const st = PHOTO.stops(PHOTO.SUN_Q, { t: 1 / 250, f: 8, iso: 100, filter: "nd5" });
    expect(PHOTO.verdict(st)).toBe("good");
  });

  it("puts a 0.53 degree Sun at about 1/109 of the focal length", () => {
    expect(PHOTO.sunSize(PHOTO.SENSORS.ff, 1000, 0.2665).mm).toBeCloseTo(9.3, 1);
  });

  it("only drops the filter in setups for totality", () => {
    for (const s of CONTENT.SETUPS) {
      if (!s.part.wide) expect(s.part.filter, s.id).not.toBe("none");
    }
  });
});

describe("shadow cone", () => {
  const SUN = 149_597_871;

  it("is total with a near Moon and annular with a far one", () => {
    expect(SPACE.cone(356_400, SUN).total).toBe(true);
    expect(SPACE.cone(406_700, SUN).total).toBe(false);
  });

  it("has the textbook umbra length", () => {
    const { length } = SPACE.cone(384_400, SUN);
    expect(length).toBeGreaterThan(372_000);
    expect(length).toBeLessThan(376_000);
  });

  it("puts the axis where the engine does", () => {
    const e = ECLIPSES.byId("2027");
    const f = SPACE.frame(e, 0);
    const a = ENGINE.axis(e, 0);
    const p = ENGINE.at(e, 0, a.lat, a.lon);
    expect(p.m).toBeLessThan(1e-3);
    expect(Math.hypot(f.ax, f.ay)).toBeLessThan(1);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { LOOP_TOWNS } from "@/app/adventures/usa-48-state-motorcycle-loop/_components/route-data";
import { DAY_COUNT, dayNumber, restartGpx, restartZumo, townSlug } from "../plan";

const dir = join(process.cwd(), "public/downloads/adventures/usa-48-state-motorcycle-loop");
const read = (name: string) => readFileSync(join(dir, name), "utf8");
const tracks = read("48-state-moto-loop-daily-tracks.gpx");
const routes = read("48-state-moto-loop-daily-routes.gpx");
const zumo = Object.fromEntries(
  Object.entries(unzipSync(new Uint8Array(readFileSync(join(dir, "48-state-moto-loop-zumo-xt.zip")))))
    .filter(([name]) => name.endsWith(".gpx"))
    .map(([name, data]) => [name, strFromU8(data)]),
);
const names = (gpx: string, tag: string) =>
  [...gpx.matchAll(new RegExp(`<${tag}><name>([^<]*)`, "g"))].map((m) => m[1]);
const points = (gpx: string) => [...gpx.matchAll(/<(?:trkpt|rtept|wpt) lat="[^"]+" lon="[^"]+"/g)].map((m) => m[0]).sort();

describe("dayNumber", () => {
  it("wraps around the loop", () => {
    expect(dayNumber(44, 44)).toBe(1);
    expect(dayNumber(46, 44)).toBe(3);
    expect(dayNumber(1, 44)).toBe(4);
    expect(dayNumber(43, 44)).toBe(DAY_COUNT);
  });
});

describe("restartGpx", () => {
  it("leaves the published files alone when the start is unchanged", () => {
    expect(restartGpx(tracks, 1)).toBe(tracks);
    expect(restartGpx(routes, 1)).toBe(routes);
  });

  it("starts in Dickinson and ends there, with every point kept", () => {
    for (const [gpx, tag] of [[tracks, "trk"], [routes, "rte"]] as const) {
      const out = restartGpx(gpx, 44);
      const days = names(out, tag);
      expect(days).toHaveLength(DAY_COUNT);
      expect(days[0]).toMatch(/^Day 1: Dickinson, ND to Hot Springs, SD/);
      expect(days[3]).toMatch(/^Day 4: El Dorado, KS to /);
      expect(days[45]).toMatch(/^Day 46: Laurel, MT to Dickinson, ND/);
      expect(points(out)).toEqual(points(gpx));
    }
  });

  it("renumbers the overnight towns in order", () => {
    const nights = [...restartGpx(tracks, 44).matchAll(/<name>(Night \d+: [^<]*)/g)].map((m) => m[1]);
    expect(nights[0]).toBe("Night 1: Hot Springs, SD");
    expect(nights[45]).toBe("Night 46: Dickinson, ND");
  });
});

describe("restartZumo", () => {
  it("rebuilds the published files when the start is unchanged", () => {
    const out = restartZumo(zumo, 1);
    expect(Object.keys(out).sort()).toEqual(Object.keys(zumo).sort());
    for (const name of Object.keys(zumo)) expect(out[name]).toBe(zumo[name]);
  });

  it("renames trips, tracks and shaping points for every start", () => {
    for (let start = 1; start <= DAY_COUNT; start++) {
      const all = Object.values(restartZumo(zumo, start));
      expect(all).toHaveLength(7);
      expect(all.flatMap((g) => names(g, "rte")).map((n) => n.slice(0, 3))).toEqual(
        Array.from({ length: DAY_COUNT }, (_, i) => `D${String(i + 1).padStart(2, "0")}`),
      );
      const town = LOOP_TOWNS[start - 1].replace(/, [A-Z]{2}$/, "");
      expect(names(all[0], "rte")[0].startsWith(`D01 ${town} - `)).toBe(true);
    }
    const first = Object.values(restartZumo(zumo, 44))[0];
    const trip = first.slice(first.indexOf("<rte>"), first.indexOf("</rte>"));
    expect(trip).toContain("<name>D01-001</name>");
    expect(trip).not.toContain("<name>D44");
  });
});

describe("towns", () => {
  it("match the start of each published day", () => {
    expect(names(tracks, "trk").map((n) => n.match(/: (.*?) to /)?.[1])).toEqual(LOOP_TOWNS);
  });
  it("make tidy file names", () => {
    expect(townSlug("West Yellowstone, MT")).toBe("west-yellowstone-mt");
  });
});

import { describe, expect, it } from "vitest";
import { boxFromCorners, displaySize, displayToUser, placeRect, type PageBox } from "../geometry";
import { drawnSize, multiply, scanContent, type Matrix } from "../content-scan";
import { exifTurn, layoutImage } from "../image-layout";
import { safeDpi } from "../export-size";
import { pageNumberCenter, pageNumberText, watermarkLayout } from "../stamp-layout";
import { appearanceMatrix } from "../assemble";

const box = (rotate: number): PageBox => ({ x: 10, y: 20, width: 100, height: 200, rotate });

describe("page boxes", () => {
  it("puts corners in order and limits the crop box", () => {
    expect(boxFromCorners([0, 792, 612, 0], null, -90)).toEqual({ x: 0, y: 0, width: 612, height: 792, rotate: 270 });
    expect(boxFromCorners([0, 0, 100, 100], [50, 50, 500, 90], 0)).toMatchObject({ x: 50, y: 50, width: 50, height: 40 });
    expect(boxFromCorners([0, 0, 100, 100], [200, 200, 300, 300], 0)).toMatchObject({ x: 0, width: 100 });
  });
  it("swaps sides when turned", () => {
    expect(displaySize(box(90))).toEqual({ width: 200, height: 100 });
  });
});

describe("displayToUser", () => {
  // The display's top-left corner is a different user-space corner per rotation.
  it.each([
    [0, 10, 220],
    [90, 10, 20],
    [180, 110, 20],
    [270, 110, 220],
  ])("maps the top-left corner at %i degrees", (rotate, x, y) => {
    expect(displayToUser(box(rotate), { x: 0, y: 0 })).toEqual({ x, y });
  });
  it.each([0, 90, 180, 270])("keeps placed rectangles upright and in place at %i degrees", (rotate) => {
    const b = box(rotate);
    const rect = { x: 15, y: 25, width: 40, height: 10 };
    const spot = placeRect(b, rect);
    const rad = (spot.angle * Math.PI) / 180;
    // The object's own lower-left and upper-right must land on the display rectangle's.
    const lowerLeft = displayToUser(b, { x: rect.x, y: rect.y + rect.height });
    const upperRight = displayToUser(b, { x: rect.x + rect.width, y: rect.y });
    expect(spot.x).toBeCloseTo(lowerLeft.x);
    expect(spot.y).toBeCloseTo(lowerLeft.y);
    expect(spot.x + 40 * Math.cos(rad) - 10 * Math.sin(rad)).toBeCloseTo(upperRight.x);
    expect(spot.y + 40 * Math.sin(rad) + 10 * Math.cos(rad)).toBeCloseTo(upperRight.y);
  });
});

describe("content scan", () => {
  const scan = (text: string) => {
    const found: { name: string; matrix: Matrix }[] = [];
    scanContent(new TextEncoder().encode(text), (name, matrix) => found.push({ name, matrix }));
    return found.map(({ name, matrix }) => ({ name, ...drawnSize(matrix) }));
  };
  it("follows nested transforms and restores them", () => {
    expect(scan("q 2 0 0 2 0 0 cm q 100 0 0 50 5 5 cm /Im1 Do Q Q 10 0 0 10 0 0 cm /Im#32 Do")).toEqual([
      { name: "Im1", width: 200, height: 100 },
      { name: "Im2", width: 10, height: 10 },
    ]);
  });
  it("skips strings, comments and inline images", () => {
    expect(
      scan("(/Bad Do \\) q) Tj % /Bad Do\nBI /W 1 /H 1 ID \x01/Bad Do\x02 EI <2F> Tj << /A /B >> /P BDC /Ok Do"),
    ).toEqual([{ name: "Ok", width: 1, height: 1 }]);
  });
  it("applies the inner matrix first", () => {
    expect(multiply([1, 0, 0, 1, 5, 0], [2, 0, 0, 2, 0, 0])).toEqual([2, 0, 0, 2, 10, 0]);
  });
});

describe("layouts", () => {
  it("fits images on paper and turns the page when asked to", () => {
    const wide = { width: 2000, height: 1000 };
    const auto = layoutImage(wide, { pageSize: "letter", orientation: "auto", margin: 36 });
    expect(auto.page).toEqual({ width: 792, height: 612 });
    expect(auto.rect).toMatchObject({ x: 36, width: 720, height: 360, y: 126 });
    const upright = layoutImage(wide, { pageSize: "a4", orientation: "portrait", margin: 0 });
    expect(upright.page.width).toBeCloseTo(595.28);
    const fit = layoutImage(wide, { pageSize: "fit", orientation: "auto", margin: 10 });
    expect(fit.page).toEqual({ width: 812, height: 416 });
  });
  it("knows EXIF turns", () => {
    expect([1, 3, 6, 8, 5].map(exifTurn)).toEqual([0, 180, 90, 270, null]);
  });
  it("lowers the resolution only for huge pages", () => {
    expect(safeDpi({ width: 612, height: 792 }, 300)).toBe(300);
    const poster = safeDpi({ width: 2384, height: 3370 }, 300);
    expect(poster).toBeLessThan(300);
    expect(((2384 * poster) / 72) * ((3370 * poster) / 72)).toBeLessThanOrEqual(50_000_000);
  });
  it("numbers pages", () => {
    const options = { position: "bottom-right", format: "page-n-of-total", start: 1, skip: 1, size: 10 } as const;
    expect(pageNumberText(0, 5, options)).toBeNull();
    expect(pageNumberText(4, 5, options)).toBe("Page 4 of 4");
    expect(pageNumberCenter({ width: 600, height: 800 }, 40, options)).toEqual({ x: 552, y: 772 });
  });
  it("spans watermarks across the page", () => {
    const layout = watermarkLayout({ width: 300, height: 400 }, 5, { span: 0.8, direction: "diagonal" });
    expect(layout.size).toBeCloseTo(80);
    expect(layout.tilt).toBeCloseTo(53.13, 1);
  });
  it("maps form appearances onto their rectangle", () => {
    expect(appearanceMatrix([0, 0, 50, 10], [1, 0, 0, 1, 0, 0], [100, 200, 200, 220])).toEqual([2, 0, 0, 2, 100, 200]);
    expect(appearanceMatrix([0, 0, 50, 10], [0, 1, -1, 0, 0, 0], [0, 0, 10, 50])).toEqual([1, 0, 0, 1, 10, 0]);
  });
});

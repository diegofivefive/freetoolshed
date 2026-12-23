import { describe, expect, it } from "vitest";
import { cropTransform, fitCrop, isInside, largestCrop, limit, mirror, move, quarterTurn, resize, toPixels, UPRIGHT, type Orientation, type Rect } from "../geometry";

const F = { width: 400, height: 300 };
const R: Rect = { x: 100, y: 100, width: 100, height: 80 };

describe("staying on the picture", () => {
  it("stops at the edges", () => {
    expect(move(R, 1000, -1000, F, 0)).toMatchObject({ width: 100, height: 80 });
    expect(move(R, 1000, -1000, F, 0).x).toBeCloseTo(300, 5);
    expect(move(R, 1000, -1000, F, 0).y).toBeCloseTo(0, 5);
  });
  it("stays inside at any angle", () => {
    for (let angle = -45; angle <= 45; angle += 7.5) {
      for (const ratio of [null, 1, 16 / 9, 0.5]) {
        const largest = largestCrop(F, angle, ratio);
        expect(isInside(largest, F, angle)).toBe(true);
        expect(largest.width / largest.height).toBeCloseTo(ratio ?? 4 / 3, 6);
        // It really is the largest.
        const bigger = { x: largest.x - 1, y: largest.y - 1, width: largest.width + 2, height: largest.height + 2 };
        expect(isInside(bigger, F, angle)).toBe(false);
        const fitted = fitCrop({ x: 0, y: 0, width: 400, height: 300 }, F, angle, ratio);
        expect(isInside(fitted, F, angle)).toBe(true);
        expect(isInside(move(fitted, 90, 50, F, angle), F, angle)).toBe(true);
      }
    }
  });
  it("limits toward the target", () => {
    expect(limit(R, { ...R, width: 1000 }, F, 0).width).toBeCloseTo(300, 4);
  });
});

describe("resize", () => {
  it("keeps the opposite side in place", () => {
    expect(resize(R, { x: -1, y: -1 }, 10, 20, null, F, 0)).toEqual({ x: 110, y: 120, width: 90, height: 60 });
    expect(resize(R, { x: 1, y: 0 }, 10, 99, null, F, 0)).toEqual({ ...R, width: 110 });
  });
  it("keeps the ratio", () => {
    const next = resize({ ...R, height: 100 }, { x: 1, y: 1 }, 40, 0, 1, F, 0);
    expect(next).toEqual({ x: 100, y: 100, width: 140, height: 140 });
    const stopped = resize({ ...R, height: 100 }, { x: 1, y: 1 }, 900, 0, 1, F, 0);
    expect(stopped.width).toBeCloseTo(200, 4);
    expect(stopped.height).toBeCloseTo(200, 4);
  });
  it("has a smallest size", () => {
    expect(resize(R, { x: 1, y: 1 }, -500, -500, null, F, 0)).toMatchObject({ width: 8, height: 8 });
  });
});

/** Where a pixel of the original lands in the crop. */
const land = (rect: Rect, frame: typeof F, orientation: Orientation, x: number, y: number) => {
  const [a, b, c, d, e, f] = cropTransform(rect, frame, orientation);
  const u = x - 200;
  const v = y - 150;
  return [a * u + c * v + e, b * u + d * v + f].map((value) => Math.round(value * 1e6) / 1e6 + 0);
};

describe("turning and flipping", () => {
  it("keeps the same part of the picture in the crop", () => {
    expect(land(R, F, UPRIGHT, 100, 100)).toEqual([0, 0]);
    const turned = quarterTurn(R, F, UPRIGHT, 1);
    const frame = { width: 300, height: 400 };
    // Clockwise: the top left corner goes to the top right.
    expect(land(turned.rect, frame, turned.orientation, 100, 100)).toEqual([80, 0]);
    const back = quarterTurn(turned.rect, frame, turned.orientation, -1);
    expect(back).toEqual({ rect: R, orientation: UPRIGHT });
    const flipped = mirror(turned.rect, frame, turned.orientation, "x");
    expect(land(flipped.rect, frame, flipped.orientation, 100, 100)).toEqual([0, 0]);
    const upside = mirror(R, F, UPRIGHT, "y");
    expect(land(upside.rect, F, upside.orientation, 100, 100)).toEqual([0, 80]);
  });
  it("four turns are none", () => {
    let state = { rect: R, orientation: UPRIGHT };
    let frame = F;
    for (let i = 0; i < 4; i++) {
      state = quarterTurn(state.rect, frame, state.orientation, 1);
      frame = { width: frame.height, height: frame.width };
    }
    expect(state).toEqual({ rect: R, orientation: UPRIGHT });
  });
});

it("rounds to whole pixels inside the frame", () => {
  expect(toPixels({ x: 299.6, y: 0.4, width: 100.4, height: 299.7 }, F, 0)).toEqual({ x: 300, y: 0, width: 100, height: 300 });
});

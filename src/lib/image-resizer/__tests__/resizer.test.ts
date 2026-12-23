import { describe, expect, it } from "vitest";
import { resample } from "../lanczos";
import { encodeToTarget, outputName, outputType, planResize, type SizeSettings } from "../plan";

const S: SizeSettings = { mode: "pixels", width: 800, height: 800, percent: 50, fit: "inside", noEnlarge: false };
const size = (w: number, h: number, changes: Partial<SizeSettings>) => {
  const plan = planResize(w, h, { ...S, ...changes });
  return [plan.width, plan.height];
};

describe("planResize", () => {
  it("keeps the ratio when one side is given", () => {
    expect(size(4000, 3000, { height: NaN })).toEqual([800, 600]);
    expect(size(4000, 3000, { width: NaN, height: 300 })).toEqual([400, 300]);
    expect(size(4000, 3000, { width: NaN, height: NaN })).toEqual([4000, 3000]);
  });
  it("fits inside, stretches and scales", () => {
    expect(size(4000, 3000, {})).toEqual([800, 600]);
    expect(size(4000, 3000, { fit: "stretch" })).toEqual([800, 800]);
    expect(size(4000, 3000, { mode: "percent" })).toEqual([2000, 1500]);
    expect(size(10, 1, { mode: "percent", percent: 1 })).toEqual([1, 1]);
  });
  it("fills by cropping evenly", () => {
    expect(planResize(4000, 3000, { ...S, fit: "fill" })).toEqual({
      width: 800, height: 800, source: { x: 500, y: 0, width: 3000, height: 3000 }, target: { x: 0, y: 0, width: 800, height: 800 },
    });
  });
  it("pads evenly", () => {
    expect(planResize(4000, 3000, { ...S, fit: "pad" })).toMatchObject({ width: 800, height: 800, target: { x: 0, y: 100, width: 800, height: 600 } });
  });
  it("does not enlarge when asked not to", () => {
    expect(size(400, 300, { noEnlarge: true })).toEqual([400, 300]);
    expect(size(400, 300, { noEnlarge: true, fit: "fill" })).toEqual([300, 300]);
    expect(planResize(400, 300, { ...S, noEnlarge: true, fit: "pad" })).toMatchObject({ width: 800, target: { x: 200, y: 250, width: 400, height: 300 } });
  });
});

describe("resample", () => {
  const image = (w: number, h: number, pixel: (x: number, y: number) => number[]) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(pixel(x, y), (y * w + x) * 4);
    return (y: number) => data.subarray(y * w * 4, (y + 1) * w * 4);
  };
  it("keeps a flat color flat, up and down", async () => {
    for (const target of [{ width: 7, height: 5 }, { width: 200, height: 90 }]) {
      const out = await resample(image(64, 48, () => [200, 100, 50, 255]), { width: 64, height: 48 }, target);
      for (let i = 0; i < out.length; i += 4) expect([...out.slice(i, i + 4)]).toEqual([200, 100, 50, 255]);
    }
  });
  it("averages fine detail to grey instead of aliasing", async () => {
    const out = await resample(image(400, 400, (x, y) => ((x + y) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255])), { width: 400, height: 400 }, { width: 37, height: 37 });
    const middle = (18 * 37 + 18) * 4;
    expect(Math.abs(out[middle] - 127.5)).toBeLessThan(3);
  });
  it("leaves no dark fringe around transparent areas", async () => {
    const out = await resample(image(40, 40, (x) => (x < 20 ? [255, 0, 0, 255] : [0, 0, 0, 0])), { width: 40, height: 40 }, { width: 13, height: 13 });
    for (let i = 0; i < out.length; i += 4) if (out[i + 3] > 8) expect(out[i]).toBeGreaterThan(250);
  });
});

describe("encodeToTarget", () => {
  const fake = async (scale: number, quality: number) => ({ size: 1_000_000 * scale * scale * quality ** 2 });
  it("lowers quality first", async () => {
    const { result, scale, quality, reached } = await encodeToTarget(400_000, fake, true);
    expect(reached).toBe(true);
    expect(scale).toBe(1);
    expect(result.size).toBeLessThanOrEqual(400_000);
    expect(quality).toBeGreaterThan(0.6);
  });
  it("then shrinks", async () => {
    const { result, scale } = await encodeToTarget(50_000, fake, true);
    expect(result.size).toBeLessThanOrEqual(50_000);
    expect(result.size).toBeGreaterThan(25_000);
    expect(scale).toBeLessThan(1);
    expect((await encodeToTarget(100_000, fake, false)).result.size).toBeLessThanOrEqual(100_000);
  });
  it("says when it can't", async () => {
    expect((await encodeToTarget(10, async () => ({ size: 500 }), true)).reached).toBe(false);
  });
});

it("names files", () => {
  expect(outputType("same", "image/gif")).toBe("image/png");
  expect(outputType("same", "image/webp")).toBe("image/webp");
  expect(outputName("my.photo.JPEG", "image/webp", 800, 600)).toBe("my.photo-800x600.webp");
});

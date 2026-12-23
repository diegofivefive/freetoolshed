import { describe, expect, it } from "vitest";
import { crc32, readJpegInfo, setJpegDpi, setPngDpi, stripJpegMetadata } from "../jpeg";
import { samplesToRgba, shrinkGray, targetPixels, undoPredictor } from "../raster";
import { inkBounds, removePaper, strokeSegments } from "../signature";

/** A JPEG header: JFIF, EXIF with an orientation, frame and scan marker. */
function jpegHeader(orientation: number): Uint8Array {
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0];
  return Uint8Array.from([
    0xff, 0xd8,
    0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
    0xff, 0xe1, 0, exif.length + 2, ...exif,
    0xff, 0xc0, 0, 17, 8, 0, 50, 0, 100, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0,
    0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9,
  ]);
}

describe("jpeg headers", () => {
  it("reads size and orientation", () => {
    expect(readJpegInfo(jpegHeader(6))).toEqual({ width: 100, height: 50, components: 3, bits: 8, orientation: 6 });
    expect(readJpegInfo(new Uint8Array([1, 2, 3]))).toBeNull();
  });
  it("strips metadata and keeps the rest", () => {
    const before = jpegHeader(6);
    const after = stripJpegMetadata(before);
    expect(before.length - after.length).toBe(36);
    expect(readJpegInfo(after)).toMatchObject({ width: 100, orientation: 1 });
    expect([...after.slice(-7)]).toEqual([...before.slice(-7)]);
  });
  it("sets the resolution", () => {
    const out = setJpegDpi(jpegHeader(1), 300);
    expect([...out.slice(13, 18)]).toEqual([1, 1, 44, 1, 44]);
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const png = new Uint8Array(40);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    const tagged = setPngDpi(png, 300);
    expect(tagged.length).toBe(61);
    expect(new DataView(tagged.buffer).getUint32(41)).toBe(11811);
  });
});

describe("raster data", () => {
  it("undoes PNG and TIFF predictors", () => {
    const sub = Uint8Array.from([1, 10, 5, 5, 2, 1, 1, 1]);
    expect([...undoPredictor(sub, { predictor: 15, colors: 1, bits: 8, columns: 3 })!]).toEqual([10, 15, 20, 11, 16, 21]);
    expect([...undoPredictor(Uint8Array.from([1, 2, 3]), { predictor: 2, colors: 1, bits: 8, columns: 3 })!]).toEqual([1, 3, 6]);
  });
  it("expands palettes", () => {
    const palette = { data: Uint8Array.from([0, 0, 0, 9, 8, 7]), components: 3 as const };
    expect([...samplesToRgba(Uint8Array.from([1, 0]), 2, 1, 1, palette)!]).toEqual([9, 8, 7, 255, 0, 0, 0, 255]);
    expect(samplesToRgba(new Uint8Array(2), 2, 1, 3)).toBeNull();
  });
  it("averages masks and sizes targets", () => {
    expect([...shrinkGray(Uint8Array.from([0, 100, 100, 200]), 2, 2, 1, 1)]).toEqual([100]);
    expect(targetPixels(3000, 72, 150)).toBe(150);
    expect(targetPixels(100, 72, 150)).toBe(100);
    expect(targetPixels(3000, undefined, 150)).toBe(3000);
  });
});

describe("signatures", () => {
  it("draws connected segments that thin out with speed", () => {
    const at = (x: number, t: number) => ({ x, y: 0, t, pressure: null });
    const slow = strokeSegments([at(0, 0), at(5, 50), at(10, 100), at(15, 150)], 4);
    const fast = strokeSegments([at(0, 0), at(50, 10), at(100, 20), at(150, 30)], 4);
    expect(slow.at(-1)!.width).toBeGreaterThan(fast.at(-1)!.width);
    slow.slice(1).forEach((s, i) => expect(s.x1).toBeCloseTo(slow[i].x2));
    expect(slow.at(-1)!.x2).toBe(15);
    expect(strokeSegments([at(3, 0)], 4)).toHaveLength(1);
  });
  it("clears paper and finds the ink", () => {
    const px = new Uint8ClampedArray(4 * 4 * 4).fill(255);
    px.set([20, 20, 120, 255], (1 * 4 + 2) * 4);
    removePaper(px, 200);
    expect(px[3]).toBe(0);
    expect(inkBounds(px, 4, 4)).toEqual({ x: 2, y: 1, width: 1, height: 1 });
    expect(inkBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});

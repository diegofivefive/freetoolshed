import { describe, expect, it } from "vitest";
import {
  contrast, dominantColors, formatHsl, formatOklch, formatRatio, formatRgb, harmony, hsvToRgb, inGamut, oklchToRgb, parseColor, rgbToHsv, rgbToOklch,
  roundRgb, shades, suggestPassing, toHex, type Rgb,
} from "../color";

const c = (text: string): Rgb => {
  const color = parseColor(text);
  if (!color) throw new Error(text);
  return color;
};

describe("converting", () => {
  it("matches reference values", () => {
    expect(formatRgb(c("#3366cc"))).toBe("rgb(51 102 204)");
    expect(formatHsl(c("#3366cc"))).toBe("hsl(220 60% 50%)");
    expect(formatOklch(c("#ff0000"))).toBe("oklch(62.8% 0.2577 29.23)");
    expect(formatOklch(c("#ffffff"))).toBe("oklch(100% 0 0)");
    expect(formatHsl(c("#808080"))).toBe("hsl(0 0% 50.2%)");
  });
  it("round-trips every format", () => {
    for (let i = 0; i < 0xffffff; i += 65003) {
      const hex = `#${i.toString(16).padStart(6, "0")}`;
      const color = c(hex);
      expect(toHex(oklchToRgb(rgbToOklch(color)))).toBe(hex);
      expect(toHex(hsvToRgb(rgbToHsv(color)))).toBe(hex);
      expect(toHex(c(formatRgb(color)))).toBe(hex);
    }
  });
  it("reads what people paste", () => {
    for (const text of ["#36c", "3366CC", "#3366ccff", "rgb(51, 102, 204)", "rgba(51,102,204,.5)", "51, 102, 204", "hsl(220deg 60% 50%)", "rgb(20% 40% 80%)"]) {
      expect(toHex(c(text))).toBe("#3366cc");
    }
    for (const text of ["", "#12", "blueish", "rgb(1,2)", "hsl(a b c)", "#12345"]) expect(parseColor(text)).toBeNull();
  });
  it("brings unshowable colors back into range", () => {
    const wild = { l: 0.7, c: 0.4, h: 150 };
    expect(inGamut(wild)).toBe(false);
    const { l, h } = rgbToOklch(oklchToRgb(wild));
    expect(l).toBeCloseTo(0.7, 2);
    expect(Math.abs(h - 150)).toBeLessThan(1);
  });
});

describe("contrast", () => {
  it("matches the WCAG definition", () => {
    expect(contrast(c("#000"), c("#fff"))).toBe(21);
    expect(formatRatio(contrast(c("#767676"), c("#fff")))).toBe("4.54");
    expect(formatRatio(contrast(c("#777777"), c("#fff")))).toBe("4.47");
    expect(formatRatio(4.4999)).toBe("4.49");
  });
  it("suggests the nearest passing color", () => {
    for (const [fg, bg] of [["#999999", "#ffffff"], ["#3366cc", "#222222"], ["#ff8800", "#ffffff"], ["#777", "#888"]]) {
      for (const target of [3, 4.5]) {
        const fixed = suggestPassing(c(fg), c(bg), target);
        expect(fixed && contrast(fixed, c(bg))).toBeGreaterThanOrEqual(target);
      }
    }
    expect(suggestPassing(c("#000"), c("#fff"), 7)).toEqual(c("#000"));
    expect(suggestPassing(c("#777"), c("#777"), 7)).toBeNull();
  });
});

describe("palettes", () => {
  it("runs from light to dark and contains the color", () => {
    const list = shades(c("#3366cc"));
    expect(list).toHaveLength(11);
    expect(list.map((s) => toHex(s.color))).toContain("#3366cc");
    const lightness = list.map((s) => rgbToOklch(s.color).l);
    expect([...lightness].sort((a, b) => b - a)).toEqual(lightness);
  });
  it("turns the hue", () => {
    const [base, other] = harmony(c("#3366cc"), "complementary");
    expect(toHex(base.color)).toBe("#3366cc");
    const turn = (rgbToOklch(other.color).h - rgbToOklch(base.color).h + 360) % 360;
    expect(Math.abs(turn - 180)).toBeLessThan(3);
  });
  it("finds the main colors of an image", () => {
    const pixels = new Uint8ClampedArray(400);
    for (let i = 0; i < 100; i++) pixels.set(i < 60 ? [255, 0, 0, 255] : i < 95 ? [0, 0, 255, 255] : [0, 255, 0, 0], i * 4);
    expect(dominantColors(pixels, 5).map((color) => toHex(roundRgb(color)))).toEqual(["#ff0000", "#0000ff"]);
  });
});

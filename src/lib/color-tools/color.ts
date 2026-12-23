export interface Rgb {
  /** 0 to 255 */
  r: number;
  g: number;
  b: number;
}

export interface Hsl {
  /** Degrees */
  h: number;
  /** 0 to 100 */
  s: number;
  l: number;
}

export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export interface Oklch {
  /** 0 to 1 */
  l: number;
  c: number;
  h: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;
export const roundRgb = ({ r, g, b }: Rgb): Rgb => {
  const byte = (value: number) => clamp(Math.round(value), 0, 255);
  return { r: byte(r), g: byte(g), b: byte(b) };
};

export function toHex(color: Rgb): string {
  const { r, g, b } = roundRgb(color);
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function hue({ r, g, b }: Rgb, max: number, delta: number): number {
  if (delta === 0) return 0;
  if (max === r) return wrap(((g - b) / delta) * 60);
  if (max === g) return ((b - r) / delta) * 60 + 120;
  return ((r - g) / delta) * 60 + 240;
}

export function rgbToHsl(color: Rgb): Hsl {
  const max = Math.max(color.r, color.g, color.b);
  const min = Math.min(color.r, color.g, color.b);
  const delta = max - min;
  const l = (max + min) / 510;
  const s = delta === 0 ? 0 : delta / 255 / (1 - Math.abs(2 * l - 1));
  return { h: hue(color, max, delta), s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + wrap(h) / 30) % 12;
    return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return { r: channel(0), g: channel(8), b: channel(4) };
}

export function rgbToHsv(color: Rgb): Hsv {
  const max = Math.max(color.r, color.g, color.b);
  const delta = max - Math.min(color.r, color.g, color.b);
  return { h: hue(color, max, delta), s: max === 0 ? 0 : (delta / max) * 100, v: (max / 255) * 100 };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const channel = (n: number) => {
    const k = (n + wrap(h) / 60) % 6;
    return 255 * (v / 100) * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return { r: channel(5), g: channel(3), b: channel(1) };
}

const toLinear = (value: number) => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** Björn Ottosson's OKLab, in polar form. */
export function rgbToOklch({ r, g, b }: Rgb): Oklch {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(a, bb);
  return c < 1e-4 ? { l: lightness, c: 0, h: 0 } : { l: lightness, c, h: wrap((Math.atan2(bb, a) * 180) / Math.PI) };
}

/** Linear sRGB, which may fall outside 0 to 1 for colors a screen can't show. */
function oklchToLinear({ l, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

export const inGamut = (color: Oklch) => oklchToLinear(color).every((value) => value >= -1e-4 && value <= 1 + 1e-4);

/** To sRGB. Colors outside it lose chroma until they fit, which keeps lightness and hue. */
export function oklchToRgb(color: Oklch): Rgb {
  const l = clamp(color.l, 0, 1);
  let c = Math.max(0, color.c);
  if (!inGamut({ ...color, l, c })) {
    let low = 0;
    let high = c;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (inGamut({ ...color, l, c: mid })) low = mid;
      else high = mid;
    }
    c = low;
  }
  const [r, g, b] = oklchToLinear({ l, c, h: color.h }).map((value) => fromLinear(clamp(value, 0, 1)));
  return { r, g, b };
}

const trim = (value: number, digits: number) => String(Number(value.toFixed(digits)));

export const formatRgb = (color: Rgb) => {
  const { r, g, b } = roundRgb(color);
  return `rgb(${r} ${g} ${b})`;
};
export const formatHsl = (color: Rgb) => {
  const { h, s, l } = rgbToHsl(color);
  return `hsl(${trim(h, 1)} ${trim(s, 1)}% ${trim(l, 1)}%)`;
};
export const formatOklch = (color: Rgb) => {
  const { l, c, h } = rgbToOklch(color);
  return `oklch(${trim(l * 100, 2)}% ${trim(c, 4)} ${trim(h, 2)})`;
};

/** Read a HEX, rgb(), hsl() or oklch() color. Opacity is ignored. Null when it isn't one. */
export function parseColor(text: string): Rgb | null {
  const value = text.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value);
  if (hex) {
    const digits = hex[1].length < 6 ? [...hex[1]].map((digit) => digit + digit).join("") : hex[1];
    return { r: parseInt(digits.slice(0, 2), 16), g: parseInt(digits.slice(2, 4), 16), b: parseInt(digits.slice(4, 6), 16) };
  }
  const match = /^(?:(rgb|hsl|oklch)a?\s*\(\s*(.+?)\s*\)|(\d{1,3}[\s,]+\d{1,3}[\s,]+\d{1,3}))$/.exec(value);
  if (!match) return null;
  const kind = match[1] ?? "rgb";
  const parts = (match[2] ?? match[3]).split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const read = (part: string, percentOf: number) => {
    if (part === "none") return 0;
    const number = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg)?$/.exec(part);
    return number ? (number[2] === "%" ? (Number(number[1]) / 100) * percentOf : Number(number[1])) : NaN;
  };
  const ranges = { rgb: [255, 255, 255], hsl: [360, 100, 100], oklch: [1, 0.4, 360] }[kind as "rgb" | "hsl" | "oklch"];
  const [a, b, c] = parts.slice(0, 3).map((part, i) => read(part, ranges[i]));
  if ([a, b, c].some(Number.isNaN)) return null;
  if (kind === "rgb") return { r: clamp(a, 0, 255), g: clamp(b, 0, 255), b: clamp(c, 0, 255) };
  if (kind === "hsl") return hslToRgb({ h: a, s: clamp(b, 0, 100), l: clamp(c, 0, 100) });
  return oklchToRgb({ l: a, c: b, h: wrap(c) });
}

// Contrast, as defined by WCAG 2.2

export function luminance(color: Rgb): number {
  const { r, g, b } = roundRgb(color);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Rounded down, so 4.499 never reads as a pass at 4.5. */
export const formatRatio = (ratio: number) => (Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2);

/**
 * The closest color to `color` that reaches `target` against `other`, by changing only
 * its lightness. Null when neither lighter nor darker is enough.
 */
export function suggestPassing(color: Rgb, other: Rgb, target: number): Rgb | null {
  if (contrast(color, other) >= target) return color;
  const start = rgbToOklch(color);
  const passes = (l: number) => contrast(oklchToRgb({ ...start, l }), other) >= target;
  const search = (end: number): number | null => {
    if (!passes(end)) return null;
    let good = end;
    let bad = start.l;
    for (let i = 0; i < 24; i++) {
      const mid = (good + bad) / 2;
      if (passes(mid)) good = mid;
      else bad = mid;
    }
    return good;
  };
  const options = [search(0), search(1)].filter((l): l is number => l !== null);
  if (options.length === 0) return null;
  const l = options.reduce((best, next) => (Math.abs(next - start.l) < Math.abs(best - start.l) ? next : best));
  return roundRgb(oklchToRgb({ ...start, l }));
}

// Palettes

export interface Swatch {
  name: string;
  color: Rgb;
}

const SHADE_STEPS: [string, number][] = [
  ["50", 0.975], ["100", 0.94], ["200", 0.885], ["300", 0.81], ["400", 0.72], ["500", 0.63],
  ["600", 0.54], ["700", 0.46], ["800", 0.385], ["900", 0.32], ["950", 0.24],
];

/** Light to dark steps of one color. The step nearest in lightness is the color itself. */
export function shades(color: Rgb): Swatch[] {
  const base = rgbToOklch(color);
  const nearest = SHADE_STEPS.reduce((best, step) => (Math.abs(step[1] - base.l) < Math.abs(best[1] - base.l) ? step : best));
  return SHADE_STEPS.map(([name, l]) => {
    if (name === nearest[0]) return { name, color: roundRgb(color) };
    // Very light and very dark steps look better with less color.
    const room = 1 - Math.min(1, Math.abs(l - 0.6) / 0.45) ** 2 * 0.8;
    const baseRoom = 1 - Math.min(1, Math.abs(base.l - 0.6) / 0.45) ** 2 * 0.8;
    return { name, color: roundRgb(oklchToRgb({ l, c: Math.min(base.c * (room / baseRoom), 0.37), h: base.h })) };
  });
}

export const HARMONIES = {
  complementary: { label: "Complementary", angles: [0, 180] },
  split: { label: "Split complementary", angles: [0, 150, 210] },
  analogous: { label: "Analogous", angles: [-30, 0, 30] },
  triadic: { label: "Triadic", angles: [0, 120, 240] },
  tetradic: { label: "Tetradic", angles: [0, 90, 180, 270] },
} as const;

export type HarmonyId = keyof typeof HARMONIES;

/** Colors around the OKLCH wheel, so they keep a similar lightness. */
export function harmony(color: Rgb, id: HarmonyId): Swatch[] {
  const base = rgbToOklch(color);
  return HARMONIES[id].angles.map((angle) => ({
    name: angle === 0 ? "Base" : `${angle > 0 ? "+" : "−"}${Math.abs(angle)}°`,
    color: angle === 0 ? roundRgb(color) : roundRgb(oklchToRgb({ ...base, h: wrap(base.h + angle) })),
  }));
}

/** The main colors of an image, most common first, from RGBA pixels. */
export function dominantColors(pixels: Uint8ClampedArray, count: number): Rgb[] {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bin.n++;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bins.set(key, bin);
  }
  const ranked = [...bins.values()].sort((a, b) => b.n - a.n).map(({ n, r, g, b }) => ({ r: r / n, g: g / n, b: b / n }));
  const picked: Rgb[] = [];
  // Skip near-duplicates, and ease the rule if the image has few colors.
  for (const gap of [0.12, 0.07, 0.04]) {
    for (const color of ranked) {
      if (picked.length >= count) return picked;
      if (picked.every((other) => distance(color, other) > gap)) picked.push(roundRgb(color));
    }
  }
  return picked;
}

function distance(a: Rgb, b: Rgb): number {
  const [p, q] = [rgbToOklch(a), rgbToOklch(b)];
  const point = ({ c, h }: Oklch) => [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const [pa, pb] = point(p);
  const [qa, qb] = point(q);
  return Math.hypot(p.l - q.l, pa - qa, pb - qb);
}

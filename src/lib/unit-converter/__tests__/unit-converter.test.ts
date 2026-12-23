import { describe, expect, it } from "vitest";
import { ALL_UNITS, CATEGORIES, getUnit } from "../categories";
import { convert, convertLines, formatValue, getFormula, plain } from "../engine";
import { matchesUnit, parseInput } from "../parse";
import { addRecent, parseSavedState, toggleFavorite } from "../storage";

const u = (id: string) => {
  const unit = getUnit(id);
  if (!unit) throw new Error(`No unit ${id}`);
  return unit;
};
const c = (value: number, from: string, to: string) => convert(value, u(from), u(to));

/** value, from, to, expected. Reference values: NIST SP 811 and exact definitions. */
const KNOWN: [number, string, string, number][] = [
  [1, "mile", "kilometer", 1.609344],
  [1, "inch", "centimeter", 2.54],
  [1, "light-year", "kilometer", 9460730472580.8],
  [1, "parsec", "light-year", 3.261563777],
  [1, "astronomical-unit", "kilometer", 149597870.7],
  [1, "nautical-mile", "meter", 1852],
  [1, "pound", "gram", 453.59237],
  [1, "stone", "pound", 14],
  [1, "us-ton", "pound", 2000],
  [1, "imperial-ton", "pound", 2240],
  [1, "troy-ounce", "gram", 31.1034768],
  [1, "slug", "pound", 32.17404856],
  [212, "fahrenheit", "celsius", 100],
  [-40, "celsius", "fahrenheit", -40],
  [0, "kelvin", "celsius", -273.15],
  [491.67, "rankine", "celsius", 0],
  [100, "celsius", "delisle", 0],
  [100, "celsius", "romer", 60],
  [100, "celsius", "reaumur", 80],
  [100, "celsius", "newton-temp", 33],
  [1, "us-gallon", "liter", 3.785411784],
  [1, "us-gallon", "us-fluid-ounce", 128],
  [1, "us-gallon", "us-tablespoon", 256],
  [1, "us-gallon", "us-teaspoon", 768],
  [1, "imperial-gallon", "imperial-fluid-ounce", 160],
  [1, "imperial-gallon", "imperial-pint", 8],
  [1, "barrel-oil", "us-gallon", 42],
  [1, "cubic-foot", "cubic-inch", 1728],
  [1, "acre", "square-foot", 43560],
  [1, "square-mile", "acre", 640],
  [1, "hectare", "acre", 2.471053815],
  [60, "mile-per-hour", "foot-per-second", 88],
  [1, "knot", "kilometer-per-hour", 1.852],
  [1, "week", "hour", 168],
  [1, "mean-year", "day", 365.2425],
  [1, "atmosphere", "psi", 14.69594878],
  [1, "atmosphere", "torr", 760],
  [1, "bar", "psi", 14.50377377],
  [1, "atmosphere", "inhg", 29.92125],
  [1, "kilowatt-hour", "btu", 3412.141633],
  [1, "kilocalorie", "joule", 4184],
  [1, "therm", "megajoule", 105.4804],
  [1, "btu", "foot-pound", 778.1692623],
  [1, "horsepower", "watt", 745.6998716],
  [1, "horsepower", "foot-pound-per-second", 550],
  [1, "ton-of-refrigeration", "btu-per-hour", 12000],
  [1, "gibibyte", "mebibyte", 1024],
  [100, "megabit", "megabyte", 12.5],
  [180, "degree", "radian", Math.PI],
  [1, "degree", "arcsecond", 3600],
  [1, "revolution", "gradian", 400],
  [1, "pound-force", "ounce-force", 16],
  [1, "kip", "pound-force", 1000],
  [1, "pound-force", "poundal", 32.17404856],
  [1, "foot-pound-torque", "inch-pound", 12],
  [1, "inch-pound", "ounce-force-inch", 16],
  [1, "foot-pound-torque", "newton-meter", 1.355817948],
  [3000, "rpm", "hertz", 50],
  [30, "miles-per-gallon-us", "liters-per-100km", 7.840486],
  [30, "miles-per-gallon-imp", "liters-per-100km", 9.41603],
  [5, "liters-per-100km", "km-per-liter", 20],
  [1, "poise", "centipoise", 100],
  [1, "pound-per-foot-second", "pascal-second", 1.488163944],
  [1, "pound-per-foot-second", "pound-per-foot-hour", 3600],
  [1, "stokes", "centistokes", 100],
  [1, "square-foot-per-second", "stokes", 929.0304],
  [1, "btu-per-hour-foot-fahrenheit", "watt-per-meter-kelvin", 1.730734666],
  [1, "btu-per-hour-foot-fahrenheit", "btu-inch-per-hour-sqft-fahrenheit", 12],
  [1, "calorie-per-second-cm-kelvin", "watt-per-meter-kelvin", 418.4],
  [1, "us-gallon-per-minute", "liter-per-minute", 3.785411784],
  [1, "cubic-foot-per-second", "us-gallon-per-minute", 448.8311688],
  [1, "barrel-per-day", "us-gallon-per-hour", 1.75],
  [1, "foot-candle", "lux", 10.76391042],
  [1, "abampere", "ampere", 10],
  [1, "ampere", "statampere", 2997924580],
  [1, "statvolt", "volt", 299.792458],
  [1, "cup-cooking", "tablespoon", 16],
  [1, "tablespoon", "teaspoon", 3],
  [1, "teaspoon", "dash", 8],
  [1, "stick-butter", "tablespoon", 8],
  [1, "metric-cup", "ml-cooking", 250],
];

describe("conversion factors", () => {
  it.each(KNOWN)("%d %s to %s", (value, from, to, expected) => {
    const result = c(value, from, to);
    if (expected === 0) expect(Math.abs(result)).toBeLessThan(1e-9);
    else expect(Math.abs(result / expected - 1)).toBeLessThan(5e-7);
  });

  it("round-trips every unit", () => {
    for (const category of CATEGORIES) {
      const base = category.units[0];
      for (const unit of category.units) {
        expect(convert(convert(7.25, base, unit), unit, base)).toBeCloseTo(7.25, 8);
      }
    }
  });
});

describe("unit data", () => {
  it("has unique ids and valid defaults", () => {
    expect(new Set(ALL_UNITS.map((unit) => unit.id)).size).toBe(ALL_UNITS.length);
    for (const category of CATEGORIES) {
      expect(category.units.every((unit) => unit.category === category.id)).toBe(true);
      for (const id of category.defaults) expect(category.units.some((unit) => unit.id === id)).toBe(true);
    }
  });
});

describe("parseInput", () => {
  const read = (text: string, prefer?: Parameters<typeof parseInput>[1]) => {
    const parsed = parseInput(text, prefer);
    if (!parsed.ok) throw new Error(parsed.message);
    return { value: parsed.value, from: parsed.from?.id, to: parsed.to?.id };
  };

  it.each([
    ["12.5", 12.5], ["-4", -4], ["1/2", 0.5], ["1 1/2", 1.5], ["1½", 1.5], ["½", 0.5], ["1e3", 1000], ["2.5E-3", 0.0025],
    ["1,234.5", 1234.5], ["1,234,567", 1234567], ["1,5", 1.5], [".25", 0.25], ["5.", 5], ["−3", -3], ["3 × 10^4", 30000],
  ])("reads %s", (text, value) => expect(read(text).value).toBeCloseTo(value, 10));

  it.each([
    ["5 ft 3 in", 5.25, "foot"], ["5'3\"", 5.25, "foot"], ["5’ 3”", 5.25, "foot"], ["5ft3in", 5.25, "foot"], ["5 ft 3", 5.25, "foot"],
    ["5' 3 1/2\"", 5 + 3.5 / 12, "foot"], ["-5 ft 3 in", -5.25, "foot"], ["7 lb 8 oz", 7.5, "pound"], ["1h 30m", 1.5, "hour"],
    ["2 m2", 2, "square-meter"], ["3 mW", 3, "milliwatt"], ["3 MW", 3, "megawatt"], ["20 C", 20, "celsius"], ["8 L/100km", 8, "liters-per-100km"],
    ["12 sq ft", 12, "square-foot"], ["10 us fl oz", 10, "us-fluid-ounce"],
  ])("reads %s with its unit", (text, value, from) => {
    const result = read(text);
    expect(result.value).toBeCloseTo(value, 10);
    expect(result.from).toBe(from);
  });

  it.each([
    ["5 miles to km", "mile", "kilometer"], ["100 F in C", "fahrenheit", "celsius"], ["5 in in cm", "inch", "centimeter"],
    ["5 ft 3 in to cm", "foot", "centimeter"], ["30 mpg to l/100km", "miles-per-gallon-us", "liters-per-100km"], ["2 cups to ml", "us-cup", "milliliter"],
  ])("reads the question %s", (text, from, to) => {
    const result = read(text);
    expect([result.from, result.to]).toEqual([from, to]);
  });

  it("prefers the open category when a name is ambiguous", () => {
    expect(read("5 m", "time").from).toBe("minute");
    expect(read("5 m").from).toBe("meter");
    expect(read("2 cups", "cooking").from).toBe("cup-cooking");
  });

  it("rejects what it can't read", () => {
    for (const text of ["abc", "5 blorps", "1/0", "5 ft 3 kg", "5 kg to miles", "1,23,4"]) expect(parseInput(text).ok).toBe(false);
    expect(parseInput("  ")).toMatchObject({ ok: false, empty: true });
    expect(parseInput("5 F 3 C").ok).toBe(false);
  });
});

describe("formatting", () => {
  it("formats for reading", () => {
    expect(formatValue(1234567.891)).toBe("1,234,567.9");
    expect(formatValue(1234567.891, "d2")).toBe("1,234,567.89");
    expect(formatValue(2, "d2")).toBe("2.00");
    expect(formatValue(1.5e-9)).toBe("1.5 × 10⁻⁹");
    expect(formatValue(-3)).toBe("−3");
    expect(formatValue(0.1 + 0.2)).toBe("0.3");
    expect(formatValue(Infinity)).toBe("Not defined");
  });
  it("copies plain digits", () => {
    expect(plain(1234567.891)).toBe("1234567.9");
    expect(plain(1234.5, "d2")).toBe("1234.50");
    expect(plain(3.28084, "s3")).toBe("3.28");
  });
  it("shows formulas", () => {
    expect(getFormula(u("fahrenheit"), u("celsius"))).toBe("°C = (°F − 32) × 5/9");
    expect(getFormula(u("inch"), u("centimeter"))).toBe("1 in = 2.54 cm");
    expect(getFormula(u("miles-per-gallon-us"), u("liters-per-100km"))).toBe("L/100km = 235.21458 ÷ mpg");
    expect(getFormula(u("celsius"), u("romer"))).toBe("°Rø = °C × 0.525 + 7.5");
  });
});

describe("lists", () => {
  it("converts many lines and flags bad ones", () => {
    const rows = convertLines("1\n5 ft 3 in\noops\n2 m\n3 kg", u("foot"), u("inch"));
    expect(rows.map((row) => row.result && Math.round(row.result * 100) / 100)).toEqual([12, 63, undefined, 78.74, undefined]);
  });
  it("keeps recents unique and favorites toggled", () => {
    const a = { from: "foot", to: "meter" };
    const b = { from: "pound", to: "kilogram" };
    expect(addRecent([a, b], b)).toEqual([b, a]);
    expect(toggleFavorite(toggleFavorite([], a), a)).toEqual([]);
  });
  it("drops saved pairs it no longer knows", () => {
    const saved = parseSavedState(JSON.stringify({ favorites: [{ from: "foot", to: "meter" }, { from: "foot", to: "kilogram" }, { id: 1 }], precision: 4 }));
    expect(saved.favorites).toEqual([{ from: "foot", to: "meter" }]);
    expect(saved.precision).toBe("auto");
    expect(parseSavedState("{oops").recents).toEqual([]);
  });
  it("searches by name, symbol and alias", () => {
    expect(matchesUnit(u("metric-ton"), "tonne")).toBe(true);
    expect(matchesUnit(u("us-gallon"), "gal us")).toBe(true);
    expect(matchesUnit(u("foot"), "kilo")).toBe(false);
  });
});

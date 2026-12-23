import type { BatchRow, Precision, UnitDefinition } from "./types";
import { isFunctionUnit } from "./types";
import { parseInput } from "./parse";

export function toBase(value: number, unit: UnitDefinition): number {
  return isFunctionUnit(unit) ? unit.toBase(value) : value * unit.factor;
}

export function fromBase(base: number, unit: UnitDefinition): number {
  return isFunctionUnit(unit) ? unit.fromBase(base) : base / unit.factor;
}

export function convert(value: number, from: UnitDefinition, to: UnitDefinition): number {
  if (from.id === to.id) return value;
  if (!isFunctionUnit(from) && !isFunctionUnit(to)) return value * (from.factor / to.factor);
  return fromBase(toBase(value, from), to);
}

const TEMPERATURE_FORMULAS: Record<string, Record<string, string>> = {
  celsius: {
    fahrenheit: "°F = °C × 9/5 + 32",
    kelvin: "K = °C + 273.15",
    rankine: "°R = (°C + 273.15) × 9/5",
  },
  fahrenheit: {
    celsius: "°C = (°F − 32) × 5/9",
    kelvin: "K = (°F − 32) × 5/9 + 273.15",
    rankine: "°R = °F + 459.67",
  },
  kelvin: {
    celsius: "°C = K − 273.15",
    fahrenheit: "°F = (K − 273.15) × 9/5 + 32",
    rankine: "°R = K × 9/5",
  },
  rankine: {
    celsius: "°C = (°R − 491.67) × 5/9",
    fahrenheit: "°F = °R − 459.67",
    kelvin: "K = °R × 5/9",
  },
};

/** One line describing how the conversion works. */
export function getFormula(from: UnitDefinition, to: UnitDefinition): string {
  if (from.id === to.id) return "Same unit";
  const known = TEMPERATURE_FORMULAS[from.id]?.[to.id];
  if (known) return known;
  if (from.category === "temperature") {
    // Every temperature scale here is a straight line.
    const offset = convert(0, from, to);
    const slope = convert(1, from, to) - offset;
    const tail = Math.abs(offset) < 1e-9 ? "" : ` ${offset < 0 ? "−" : "+"} ${plain(Math.abs(offset))}`;
    return `${to.symbol} = ${from.symbol} × ${plain(slope)}${tail}`;
  }
  if (from.category === "fuel-economy") {
    const inverse = (from.id === "liters-per-100km") !== (to.id === "liters-per-100km");
    if (inverse) return `${to.symbol} = ${plain(convert(1, from, to))} ÷ ${from.symbol}`;
  }
  return `1 ${from.symbol} = ${plain(convert(1, from, to))} ${to.symbol}`;
}

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻",
};

/** Digits only, for copying: no grouping, "1.5e-9" for tiny and huge values. */
export function plain(value: number, precision: Precision = "auto"): string {
  if (!Number.isFinite(value)) return "";
  const rounded = round(value, precision);
  if (precision.startsWith("d") && Math.abs(rounded) < 1e15) return rounded.toFixed(Number(precision.slice(1)));
  return String(rounded);
}

function round(value: number, precision: Precision): number {
  if (precision.startsWith("d")) {
    const decimals = Number(precision.slice(1));
    return Math.abs(value) < 1e15 ? Number(value.toFixed(decimals)) : value;
  }
  const digits = precision === "auto" ? 8 : Number(precision.slice(1));
  const rounded = Number(value.toPrecision(digits));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** For reading: grouped thousands and "1.5 × 10⁻⁹" for tiny and huge values. */
export function formatValue(value: number, precision: Precision = "auto"): string {
  if (Number.isNaN(value)) return "–";
  if (!Number.isFinite(value)) return "Not defined";
  const rounded = round(value, precision);
  const abs = Math.abs(rounded);
  if (abs !== 0 && (abs >= 1e15 || (abs < 1e-6 && !precision.startsWith("d")))) {
    const [mantissa, exponent] = rounded.toExponential().split("e");
    const power = exponent.replace("+", "").replace(/./g, (char) => SUPERSCRIPTS[char] ?? char);
    return `${mantissa.replace("-", "−")} × 10${power}`;
  }
  const decimals = precision.startsWith("d") ? Number(precision.slice(1)) : undefined;
  return rounded
    .toLocaleString("en-US", {
      minimumFractionDigits: decimals ?? 0,
      maximumFractionDigits: decimals ?? 20,
    })
    .replace("-", "−");
}

/** A caution for values that can't happen, such as −300 °C. */
export function getWarning(value: number, from: UnitDefinition): string | undefined {
  if (from.category === "temperature" && toBase(value, from) < -273.15 - 1e-9) {
    return "That is below absolute zero (−273.15 °C), so it isn't a real temperature.";
  }
  if (from.category === "fuel-economy" && value === 0) {
    return "Zero can't be converted between distance per fuel and fuel per distance.";
  }
  return undefined;
}

/** Convert a pasted column. Each line may use its own unit from the same category. */
export function convertLines(text: string, from: UnitDefinition, to: UnitDefinition): BatchRow[] {
  return text
    .split(/\r?\n|\t|;/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((input) => {
      const parsed = parseInput(input, from.category);
      if (!parsed.ok) return { input };
      const unit = parsed.from ?? from;
      if (unit.category !== from.category) return { input };
      return { input, value: parsed.value, result: convert(parsed.value, unit, to) };
    });
}

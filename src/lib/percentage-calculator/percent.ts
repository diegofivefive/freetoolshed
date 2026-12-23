export interface Answer {
  value: number;
  /** Percent answers get a % sign. */
  unit: "number" | "percent";
  /** The working, one step per line. */
  steps: string[];
  /** A short sentence for context, e.g. "an increase". */
  note?: string;
}

export type Outcome = Answer | { error: string };

/** A number for display: grouped, with at most `digits` decimals and no trailing zeros. */
export function show(value: number, digits = 6): string {
  if (!Number.isFinite(value)) return "undefined";
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-6 || abs >= 1e15)) return value.toPrecision(6).replace(/\.?0+(e|$)/, "$1");
  // Clean up binary noise such as 0.1 + 0.2 before rounding.
  return Number(value.toPrecision(14)).toLocaleString("en-US", { maximumFractionDigits: digits });
}

const money = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const showMoney = (value: number) => (Math.abs(value) < 0.005 ? "0.00" : money(value));

/** Read what people type: "1,250", "$40", "15%", ".5". NaN when it isn't a number. */
export function readNumber(text: string): number {
  const clean = text.trim().replace(/^([-−]?)\s*[$€£¥]/, "$1").replace(/−/g, "-").replace(/%$/, "").replace(/[,\s]/g, "");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : NaN;
}

/** What is a% of b? */
export function percentOf(a: number, b: number): Outcome {
  const value = (a * b) / 100;
  return { value, unit: "number", steps: [`${show(a)}% = ${show(a)} ÷ 100 = ${show(a / 100, 8)}`, `${show(a / 100, 8)} × ${show(b)} = ${show(value)}`] };
}

/** a is what percent of b? */
export function whatPercent(a: number, b: number): Outcome {
  if (b === 0) return { error: "The second number can't be 0, because nothing is a percentage of 0." };
  const value = (a / b) * 100;
  return { value, unit: "percent", steps: [`${show(a)} ÷ ${show(b)} = ${show(a / b, 8)}`, `${show(a / b, 8)} × 100 = ${show(value)}%`] };
}

/** a is b% of what? */
export function wholeFrom(a: number, b: number): Outcome {
  if (b === 0) return { error: "The percentage can't be 0." };
  const value = (a / b) * 100;
  return { value, unit: "number", steps: [`${show(b)}% = ${show(b / 100, 8)}`, `${show(a)} ÷ ${show(b / 100, 8)} = ${show(value)}`] };
}

/** Percentage change from a to b. */
export function change(a: number, b: number): Outcome {
  if (a === 0) return { error: "There is no percentage change from 0. Any increase from nothing is infinitely large." };
  const value = ((b - a) / Math.abs(a)) * 100;
  return {
    value,
    unit: "percent",
    note: value > 0 ? "an increase" : value < 0 ? "a decrease" : "no change",
    steps: [
      `${show(b)} − ${show(a)} = ${show(b - a)}`,
      `${show(b - a)} ÷ ${show(Math.abs(a))} = ${show((b - a) / Math.abs(a), 8)}`,
      `× 100 = ${show(value)}%`,
    ],
  };
}

/** a increased or decreased by b%. */
export function adjust(a: number, b: number, direction: "up" | "down"): Outcome {
  const factor = direction === "up" ? 1 + b / 100 : 1 - b / 100;
  const value = (a * (100 + (direction === "up" ? b : -b))) / 100;
  return {
    value,
    unit: "number",
    steps: [`1 ${direction === "up" ? "+" : "−"} ${show(b / 100, 8)} = ${show(factor, 8)}`, `${show(a)} × ${show(factor, 8)} = ${show(value)}`],
  };
}

/** The number before a change of b% left a. */
export function original(a: number, b: number, direction: "up" | "down"): Outcome {
  const factor = direction === "up" ? 1 + b / 100 : 1 - b / 100;
  if (factor === 0) return { error: "After a 100% decrease nothing is left, so the original can't be worked out." };
  const value = a / factor;
  return {
    value,
    unit: "number",
    steps: [`1 ${direction === "up" ? "+" : "−"} ${show(b / 100, 8)} = ${show(factor, 8)}`, `${show(a)} ÷ ${show(factor, 8)} = ${show(value)}`],
  };
}

/** How far apart two numbers are, with neither as the starting point. */
export function difference(a: number, b: number): Outcome {
  const average = (Math.abs(a) + Math.abs(b)) / 2;
  if (average === 0) return { error: "At least one number has to be something other than 0." };
  const value = (Math.abs(a - b) / average) * 100;
  return {
    value,
    unit: "percent",
    steps: [
      `Difference: ${show(Math.abs(a - b))}`,
      `Average: (${show(Math.abs(a))} + ${show(Math.abs(b))}) ÷ 2 = ${show(average)}`,
      `${show(Math.abs(a - b))} ÷ ${show(average)} × 100 = ${show(value)}%`,
    ],
  };
}

export interface DiscountResult {
  saved: number;
  beforeTax: number;
  tax: number;
  total: number;
  /** The single discount that has the same effect. */
  effective: number;
}

/** Discounts are taken one after the other, then tax is added. */
export function discount(price: number, percents: number[], taxPercent: number): DiscountResult {
  const beforeTax = percents.reduce((left, percent) => left * (1 - percent / 100), price);
  const tax = (beforeTax * taxPercent) / 100;
  return { saved: price - beforeTax, beforeTax, tax, total: beforeTax + tax, effective: price === 0 ? 0 : (1 - beforeTax / price) * 100 };
}

export interface TipResult {
  tip: number;
  total: number;
  perPerson: number;
  tipPerPerson: number;
  /** What the tip comes to after rounding. */
  tipPercent: number;
}

const roundCents = (value: number) => Math.round(value * 100 + 1e-7) / 100;

/**
 * Split a bill. Each share is rounded up to the cent (or the whole amount), so the
 * shares always cover the bill, and any excess goes to the tip.
 */
export function tip(bill: number, percent: number, people: number, roundUp: boolean): TipResult {
  const exact = roundCents(bill) + roundCents((bill * percent) / 100);
  const unit = roundUp ? 1 : 0.01;
  const perPerson = roundCents(Math.ceil(exact / people / unit - 1e-6) * unit);
  const total = roundCents(perPerson * people);
  const tipTotal = roundCents(total - bill);
  return { tip: tipTotal, total, perPerson, tipPerPerson: tipTotal / people, tipPercent: bill === 0 ? 0 : (tipTotal / bill) * 100 };
}

export interface PriceResult {
  cost: number;
  price: number;
  profit: number;
  markup: number;
  margin: number;
}

export type PriceKnown = "price" | "markup" | "margin";

/** Work out price, profit, markup and margin from the cost and any one of the others. */
export function pricing(cost: number, known: PriceKnown, value: number): PriceResult | { error: string } {
  if (cost <= 0) return { error: "The cost has to be more than 0." };
  if (known === "margin" && value >= 100) return { error: "A margin has to be less than 100%, because the cost is always part of the price." };
  const price = known === "price" ? value : known === "markup" ? cost * (1 + value / 100) : cost / (1 - value / 100);
  if (price <= 0) return { error: "The price has to be more than 0." };
  const profit = price - cost;
  return { cost, price, profit, markup: (profit / cost) * 100, margin: (profit / price) * 100 };
}

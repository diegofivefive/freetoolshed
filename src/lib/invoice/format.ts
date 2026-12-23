import { formatISODate } from "@/lib/document/dates";
import type { CurrencyCode, DateFormatPreference } from "./types";

export function currencyDecimals(currency: CurrencyCode): number {
  return currency === "JPY" || currency === "KRW" ? 0 : 2;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const decimals = currencyDecimals(currency);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    // The rupee and won signs aren't in the PDF fonts, so use the letters.
    currencyDisplay: currency === "INR" || currency === "KRW" ? "code" : "symbol",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(amount)
    .replace(/\u00a0/g, " ");
}

export function formatDate(isoDate: string, preference: DateFormatPreference = "Month D, YYYY"): string {
  return formatISODate(isoDate, preference);
}

/** 8.25 becomes "8.25%", 20 becomes "20%". */
export function formatRate(rate: number): string {
  return `${Number(rate.toFixed(3))}%`;
}

const UNIT_LABELS: Record<string, { singular: string; plural: string }> = {
  hour: { singular: "hr", plural: "hrs" },
  day: { singular: "day", plural: "days" },
  unit: { singular: "unit", plural: "units" },
  service: { singular: "service", plural: "services" },
};

/** Plain "3" for items, "3 hrs" for hours, "3 pallets" for a custom unit. */
export function formatQuantityWithUnit(quantity: number, unitType: string): string {
  const count = String(Number(quantity.toFixed(4)));
  if (!unitType || unitType === "item") return count;
  const labels = UNIT_LABELS[unitType];
  return `${count} ${labels ? (quantity === 1 ? labels.singular : labels.plural) : unitType}`;
}

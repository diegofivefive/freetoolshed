import type { DeductionCategory, DeductionEntry, EarningsEntry, PayFrequency, PayPeriod, PayStubCalculations, PayStubData, PayType } from "./types";
import { addDays, addMonths, daysBetween } from "@/lib/document/dates";
import { PAY_FREQUENCY_OPTIONS } from "./constants";

export const round2 = (value: number): number =>
  (Math.sign(value) * Math.round(Math.abs(value) * 100 + 1e-7)) / 100 || 0;

/** Hourly pay and overtime are hours times rate. Everything else is a plain amount. */
export const usesHours = (entry: EarningsEntry, payType: PayType): boolean =>
  entry.type === "overtime" || (entry.type === "regular" && payType === "hourly");

export const payPeriodsPerYear = (frequency: PayFrequency): number =>
  PAY_FREQUENCY_OPTIONS.find((option) => option.value === frequency)?.perYear ?? 26;

export const salaryPerPeriod = (annual: number, frequency: PayFrequency): number =>
  round2(annual / payPeriodsPerYear(frequency));

/**
 * Change this period's amount and move the year-to-date figure with it. A year
 * to date below the current amount was never filled in, so it is left alone.
 */
export function withAmount<T extends { currentAmount: number; ytdAmount: number }>(entry: T, amount: number): T {
  const currentAmount = round2(amount);
  if (currentAmount === entry.currentAmount) return entry;
  const tracked = entry.ytdAmount >= entry.currentAmount;
  return {
    ...entry,
    currentAmount,
    ytdAmount: tracked ? round2(entry.ytdAmount - entry.currentAmount + currentAmount) : entry.ytdAmount,
  };
}

const sum = <T,>(entries: T[], pick: (entry: T) => number) =>
  round2(entries.reduce((total, entry) => total + pick(entry), 0));

/** Refresh every deduction that is a share of gross pay. */
export function applyPercentages(earnings: EarningsEntry[], deductions: DeductionEntry[]): DeductionEntry[] {
  const gross = sum(earnings, (entry) => entry.currentAmount);
  return deductions.map((entry) => (entry.percent > 0 ? withAmount(entry, (gross * entry.percent) / 100) : entry));
}

export function calculatePayStub(earnings: EarningsEntry[], deductions: DeductionEntry[]): PayStubCalculations {
  const inCategory = (category: DeductionCategory) =>
    sum(deductions.filter((entry) => entry.category === category), (entry) => entry.currentAmount);
  const grossPay = sum(earnings, (entry) => entry.currentAmount);
  const totalDeductions = sum(deductions, (entry) => entry.currentAmount);
  const ytdGrossPay = sum(earnings, (entry) => entry.ytdAmount);
  const ytdTotalDeductions = sum(deductions, (entry) => entry.ytdAmount);
  return {
    grossPay,
    totalTaxes: inCategory("tax"),
    totalPreTaxDeductions: inCategory("pre-tax"),
    totalPostTaxDeductions: inCategory("post-tax"),
    totalDeductions,
    netPay: round2(grossPay - totalDeductions),
    ytdGrossPay,
    ytdTotalDeductions,
    ytdNetPay: round2(ytdGrossPay - ytdTotalDeductions),
  };
}

/** Last day of a pay period that starts on the given day. */
export function periodEnd(start: string, frequency: PayFrequency): string {
  if (!start) return "";
  if (frequency === "weekly") return addDays(start, 6);
  if (frequency === "bi-weekly") return addDays(start, 13);
  if (frequency === "monthly") return addDays(addMonths(start, 1), -1);
  const day = Number(start.slice(8));
  // Twice a month normally means the 1st to the 15th and the 16th to the end.
  if (day <= 15) return addDays(start, 14);
  return addDays(addMonths(`${start.slice(0, 7)}-01`, 1), -1);
}

export function nextPeriod(period: PayPeriod): PayPeriod {
  if (!period.endDate) return period;
  const startDate = addDays(period.endDate, 1);
  const endDate = periodEnd(startDate, period.payFrequency);
  const lag = period.payDate ? (daysBetween(period.endDate, period.payDate) ?? 0) : 0;
  return { ...period, startDate, endDate, payDate: addDays(endDate, lag) };
}

/** The following stub for the same person: new dates, same amounts, year to date carried on. */
export function nextPayStub(data: PayStubData): PayStubData {
  const payPeriod = nextPeriod(data.payPeriod);
  const sameYear = payPeriod.payDate.slice(0, 4) === data.payPeriod.payDate.slice(0, 4);
  const roll = <T extends { id: string; currentAmount: number; ytdAmount: number }>(entry: T): T => ({
    ...entry,
    id: crypto.randomUUID(),
    ytdAmount: sameYear
      ? round2(Math.max(entry.ytdAmount, entry.currentAmount) + entry.currentAmount)
      : entry.currentAmount,
  });
  return {
    ...structuredClone(data),
    payPeriod,
    earnings: data.earnings.map(roll),
    deductions: data.deductions.map(roll),
  };
}

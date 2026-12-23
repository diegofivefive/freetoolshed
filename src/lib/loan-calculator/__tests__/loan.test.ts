import { describe, expect, it } from "vitest";
import { buildSchedule, formatMonths, groupByYear, monthlyPayment, readAmount, scheduleCsv, type LoanInput } from "../loan";

const BASE: LoanInput = {
  principal: 200000,
  annualRate: 6,
  months: 360,
  firstPayment: { year: 2026, month: 10 },
  extraMonthly: 0,
  extraYearly: 0,
  oneTime: 0,
  oneTimeAt: 1,
};

describe("monthlyPayment", () => {
  it("matches published figures", () => {
    expect(monthlyPayment(200000, 6, 360)).toBe(1199.1);
    expect(monthlyPayment(100000, 5, 360)).toBe(536.82);
    expect(monthlyPayment(25000, 7, 60)).toBe(495.03);
    expect(monthlyPayment(12000, 0, 24)).toBe(500);
  });
});

describe("buildSchedule", () => {
  const plain = buildSchedule(BASE);
  it("ends at exactly zero", () => {
    expect(plain.payments).toHaveLength(360);
    expect(plain.payments[359].balance).toBe(0);
    expect(plain.payments[0]).toMatchObject({ year: 2026, month: 10, interest: 1000, principal: 199.1 });
    expect(plain.payments[2]).toMatchObject({ year: 2027, month: 0 });
    expect(plain.totalPaid).toBeCloseTo(200000 + plain.totalInterest, 2);
    expect(Math.abs(plain.totalInterest - 231676.38)).toBeLessThan(5);
    expect(plain.payments.reduce((sum, p) => sum + p.principal, 0)).toBeCloseTo(200000, 2);
  });
  it("extra payments shorten the loan", () => {
    const extra = buildSchedule({ ...BASE, extraMonthly: 200 });
    expect(extra.payments.length).toBeLessThan(260);
    expect(extra.totalInterest).toBeLessThan(plain.totalInterest);
    expect(extra.payments[extra.payments.length - 1].balance).toBe(0);
    expect(extra.totalPaid).toBeCloseTo(200000 + extra.totalInterest, 2);
  });
  it("applies yearly and one-time extras when they are due", () => {
    const { payments } = buildSchedule({ ...BASE, extraYearly: 1000, oneTime: 5000, oneTimeAt: 3 });
    expect(payments[2].extra).toBe(5000);
    expect(payments[11].extra).toBe(1000);
    expect(payments[12].extra).toBe(0);
  });
  it("handles no interest and a payoff in one go", () => {
    const zero = buildSchedule({ ...BASE, principal: 1000, annualRate: 0, months: 3 });
    expect(zero.payments.map((p) => p.payment)).toEqual([333.33, 333.33, 333.34]);
    expect(buildSchedule({ ...BASE, oneTime: 1e9 }).payments).toHaveLength(1);
  });
  it("groups by calendar year", () => {
    const years = groupByYear(plain.payments);
    expect(years[0].payments).toHaveLength(2);
    expect(years[1].payments).toHaveLength(12);
    expect(years[years.length - 1].balance).toBe(0);
  });
  it("writes one CSV line per payment", () => {
    const lines = scheduleCsv(plain.payments).split("\r\n");
    expect(lines).toHaveLength(361);
    expect(lines[1]).toBe("1,2026-11,1199.10,0.00,1000.00,199.10,199800.90");
  });
});

it("reads and formats", () => {
  expect(readAmount("$350,000")).toBe(350000);
  expect(readAmount("350k")).toBe(350000);
  expect(readAmount("6.5%")).toBe(6.5);
  expect(readAmount("")).toBeNaN();
  expect(readAmount("12 or 13")).toBeNaN();
  expect(formatMonths(27)).toBe("2 years 3 months");
  expect(formatMonths(12)).toBe("1 year");
});

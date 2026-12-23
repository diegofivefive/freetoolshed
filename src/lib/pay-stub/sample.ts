import { applyPercentages } from "./calculations";
import { createDeduction, createDefaultPayStubData, createEarning } from "./constants";
import type { PayStubData } from "./types";

const base = createDefaultPayStubData("en-US");
const earnings = [
  { ...createEarning("1"), hours: 80, rate: 30, currentAmount: 2400, ytdAmount: 14400 },
  { ...createEarning("2", "overtime"), hours: 4, rate: 45, currentAmount: 180, ytdAmount: 720 },
];

/** Content for the template thumbnails. */
export const SAMPLE_PAY_STUB: PayStubData = {
  ...base,
  employer: { ...base.employer, companyName: "Harbor Studio", address: "14 Pier Road\nPortland, ME 04101" },
  employee: { ...base.employee, name: "Sample Employee", employeeId: "0042" },
  earnings,
  deductions: applyPercentages(earnings, [
    { ...createDeduction("federal-income-tax", "3"), currentAmount: 260, ytdAmount: 1530 },
    { ...createDeduction("social-security", "4"), ytdAmount: 780 },
    { ...createDeduction("medicare", "5"), ytdAmount: 182 },
    { ...createDeduction("401k", "6"), currentAmount: 120, ytdAmount: 720 },
  ]),
};

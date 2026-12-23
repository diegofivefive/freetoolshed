import type {
  DateFormatPreference,
  DeductionCategory,
  DeductionEntry,
  DeductionType,
  EarningsEntry,
  EarningType,
  PayFrequency,
  PayStubData,
  PayType,
  TemplateName,
} from "./types";
import { DEFAULT_ACCENT, defaultCurrency } from "@/lib/invoice/constants";
import { addDays, todayISO } from "@/lib/document/dates";
import { defaultPaperSize } from "@/lib/document/paper";

export { ACCENT_PRESETS, DATE_FORMAT_OPTIONS, DEFAULT_ACCENT } from "@/lib/invoice/constants";

export const PAY_FREQUENCY_OPTIONS: { label: string; value: PayFrequency; perYear: number }[] = [
  { label: "Weekly", value: "weekly", perYear: 52 },
  { label: "Every two weeks", value: "bi-weekly", perYear: 26 },
  { label: "Twice a month", value: "semi-monthly", perYear: 24 },
  { label: "Monthly", value: "monthly", perYear: 12 },
];

export const PAY_TYPE_OPTIONS: { label: string; value: PayType }[] = [
  { label: "Hourly", value: "hourly" },
  { label: "Salary", value: "salary" },
];

export const EARNING_TYPES: { label: string; value: EarningType }[] = [
  { label: "Regular", value: "regular" },
  { label: "Overtime", value: "overtime" },
  { label: "Bonus", value: "bonus" },
  { label: "Commission", value: "commission" },
  { label: "Tips", value: "tips" },
  { label: "Other", value: "other" },
];

export const DEDUCTION_CATEGORIES: { label: string; value: DeductionCategory }[] = [
  { label: "Tax", value: "tax" },
  { label: "Pre-tax", value: "pre-tax" },
  { label: "After tax", value: "post-tax" },
];

export const DEDUCTION_TYPES: {
  label: string;
  value: DeductionType;
  category: DeductionCategory;
  percent?: number;
  usual?: boolean;
}[] = [
  { label: "Federal income tax", value: "federal-income-tax", category: "tax", usual: true },
  { label: "State income tax", value: "state-income-tax", category: "tax", usual: true },
  { label: "Social Security", value: "social-security", category: "tax", percent: 6.2, usual: true },
  { label: "Medicare", value: "medicare", category: "tax", percent: 1.45, usual: true },
  { label: "401(k)", value: "401k", category: "pre-tax", usual: true },
  { label: "Health insurance", value: "health-insurance", category: "pre-tax", usual: true },
  { label: "Dental and vision", value: "dental-vision", category: "pre-tax" },
  { label: "HSA or FSA", value: "hsa-fsa", category: "pre-tax" },
  { label: "Roth 401(k)", value: "roth-401k", category: "post-tax" },
  { label: "Life insurance", value: "life-insurance", category: "post-tax" },
  { label: "Garnishment", value: "garnishment", category: "post-tax" },
  { label: "Union dues", value: "union-dues", category: "post-tax" },
  { label: "Other", value: "other", category: "post-tax" },
];

/** Types that used to be filed under pre-tax although they are taxes. */
export const TAX_TYPES: ReadonlySet<DeductionType> = new Set(
  DEDUCTION_TYPES.filter((type) => type.category === "tax").map((type) => type.value),
);

export const TEMPLATE_OPTIONS: { value: TemplateName; label: string; description: string }[] = [
  { value: "standard", label: "Standard", description: "Ruled tables" },
  { value: "modern", label: "Modern", description: "Color band and cards" },
  { value: "compact", label: "Compact", description: "Small type, one page" },
];

export function createEarning(id: string = crypto.randomUUID(), type: EarningType = "regular"): EarningsEntry {
  const label = EARNING_TYPES.find((entry) => entry.value === type)?.label ?? "";
  return { id, label: type === "other" ? "" : label, type, hours: 0, rate: 0, currentAmount: 0, ytdAmount: 0 };
}

export function createDeduction(type: DeductionType = "other", id: string = crypto.randomUUID()): DeductionEntry {
  const entry = DEDUCTION_TYPES.find((option) => option.value === type);
  return {
    id,
    label: type === "other" ? "" : (entry?.label ?? ""),
    type,
    category: entry?.category ?? "post-tax",
    percent: entry?.percent ?? 0,
    currentAmount: 0,
    ytdAmount: 0,
  };
}

export function createDefaultPayStubData(locale?: string): PayStubData {
  const today = todayISO();
  const currency = defaultCurrency(locale);
  return {
    employer: { companyName: "", address: "", phone: "", ein: "", logoUrl: null },
    employee: { name: "", address: "", employeeId: "", ssnLast4: "", department: "" },
    payPeriod: { startDate: addDays(today, -13), endDate: today, payDate: today, payFrequency: "bi-weekly" },
    earnings: [createEarning()],
    deductions: [],
    settings: {
      payType: "hourly",
      annualSalary: 0,
      currency,
      template: "standard",
      accentColor: DEFAULT_ACCENT,
      dateFormat: currency === "USD" ? "MM/DD/YYYY" : "Month D, YYYY",
      showSsnLast4: true,
      showYtd: true,
      paperSize: defaultPaperSize(currency, locale),
    },
  };
}

import type { PaperSize } from "@/lib/document/paper";
import type { CurrencyCode } from "@/lib/invoice/types";

// ── Employer ──

export interface EmployerInfo {
  companyName: string;
  address: string;
  phone: string;
  ein: string;
  logoUrl: string | null;
}

// ── Employee ──

export interface EmployeeInfo {
  name: string;
  address: string;
  employeeId: string;
  ssnLast4: string;
  department: string;
}

// ── Pay Period ──

export type PayFrequency = "weekly" | "bi-weekly" | "semi-monthly" | "monthly";

export interface PayPeriod {
  startDate: string;
  endDate: string;
  payDate: string;
  payFrequency: PayFrequency;
}

// ── Pay Type ──

export type PayType = "hourly" | "salary";

// ── Earnings ──

export type EarningType =
  | "regular"
  | "overtime"
  | "bonus"
  | "commission"
  | "tips"
  | "other";

export interface EarningsEntry {
  id: string;
  label: string;
  type: EarningType;
  hours: number;
  rate: number;
  currentAmount: number;
  ytdAmount: number;
}

// ── Deductions ──

export type DeductionCategory = "tax" | "pre-tax" | "post-tax";

export type DeductionType =
  | "federal-income-tax"
  | "state-income-tax"
  | "social-security"
  | "medicare"
  | "401k"
  | "health-insurance"
  | "dental-vision"
  | "hsa-fsa"
  | "roth-401k"
  | "life-insurance"
  | "garnishment"
  | "union-dues"
  | "other";

export interface DeductionEntry {
  id: string;
  label: string;
  category: DeductionCategory;
  type: DeductionType;
  /** When above 0, the amount follows gross pay. */
  percent: number;
  currentAmount: number;
  ytdAmount: number;
}

// ── Settings ──

export type TemplateName = "standard" | "modern" | "compact";

export type DateFormatPreference =
  | "MM/DD/YYYY"
  | "DD/MM/YYYY"
  | "YYYY-MM-DD"
  | "Month D, YYYY";

export interface PayStubSettings {
  payType: PayType;
  /** Used to work out a salaried period. 0 when not used. */
  annualSalary: number;
  currency: CurrencyCode;
  template: TemplateName;
  accentColor: string;
  dateFormat: DateFormatPreference;
  showSsnLast4: boolean;
  showYtd: boolean;
  paperSize: PaperSize;
}

// ── Calculations (derived, never persisted) ──

export interface PayStubCalculations {
  grossPay: number;
  totalTaxes: number;
  totalPreTaxDeductions: number;
  totalPostTaxDeductions: number;
  totalDeductions: number;
  netPay: number;
  ytdGrossPay: number;
  ytdTotalDeductions: number;
  ytdNetPay: number;
}

// ── Top-level state ──

export interface PayStubData {
  employer: EmployerInfo;
  employee: EmployeeInfo;
  payPeriod: PayPeriod;
  earnings: EarningsEntry[];
  deductions: DeductionEntry[];
  settings: PayStubSettings;
}

// ── Persistence ──

export interface SavedPayStub {
  id: string;
  data: PayStubData;
  createdAt: string;
  updatedAt: string;
}

export interface PayStubDefaults {
  employer: EmployerInfo;
  settings: Partial<PayStubSettings>;
}

export interface ExportEnvelope {
  tool: "freetoolshed-pay-stub-generator";
  version: 1;
  exportedAt: string;
  stubs: SavedPayStub[];
}

// ── Roster ──

export interface DeductionTemplate {
  label: string;
  category: DeductionCategory;
  type: DeductionType;
  percent: number;
  currentAmount: number;
}

export interface RosterEmployee {
  id: string;
  employee: EmployeeInfo;
  deductionTemplates: DeductionTemplate[];
  createdAt: string;
  updatedAt: string;
}

// ── Reducer Actions ──

export type PayStubAction =
  | { type: "SET_EMPLOYER"; payload: Partial<EmployerInfo> }
  | { type: "SET_EMPLOYEE"; payload: Partial<EmployeeInfo> }
  | { type: "SET_PAY_PERIOD"; payload: Partial<PayPeriod> }
  | { type: "SET_SETTINGS"; payload: Partial<PayStubSettings> }
  | { type: "ADD_EARNING"; payload: { id: string; afterId?: string; earningType?: EarningType } }
  | { type: "REMOVE_EARNING"; payload: string }
  | { type: "UPDATE_EARNING"; payload: { id: string } & Partial<EarningsEntry> }
  | { type: "MOVE_EARNING"; payload: { from: number; to: number } }
  | { type: "ADD_DEDUCTION"; payload: { id: string; afterId?: string } }
  | { type: "REMOVE_DEDUCTION"; payload: string }
  | { type: "UPDATE_DEDUCTION"; payload: { id: string } & Partial<DeductionEntry> }
  | { type: "MOVE_DEDUCTION"; payload: { from: number; to: number } }
  | { type: "ADD_USUAL_DEDUCTIONS" }
  | { type: "APPLY_ROSTER_EMPLOYEE"; payload: RosterEmployee }
  | { type: "LOAD"; payload: PayStubData };

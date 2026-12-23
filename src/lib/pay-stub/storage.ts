import type {
  DeductionEntry,
  DeductionTemplate,
  DeductionType,
  EmployeeInfo,
  EmployerInfo,
  ExportEnvelope,
  PayStubData,
  PayStubDefaults,
  RosterEmployee,
  SavedPayStub,
} from "./types";
import { CURRENCIES } from "@/lib/invoice/constants";
import {
  asBoolean,
  asColor,
  asImage,
  asNumber,
  asOneOf,
  asRecord,
  asString,
  newId,
  type Raw,
} from "@/lib/document/coerce";
import { readJson, writeJson } from "@/lib/document/local-store";
import { defaultPaperSize, isPaperSize } from "@/lib/document/paper";
import { createDefaultPayStubData, DEDUCTION_TYPES, EARNING_TYPES, TAX_TYPES } from "./constants";

const DRAFT_KEY = "freetoolshed-paystub-draft";
const HISTORY_KEY = "freetoolshed-paystub-history";
const DEFAULTS_KEY = "freetoolshed-paystub-defaults";
const ROSTER_KEY = "freetoolshed-paystub-roster";

// ── Migration ─────────────────────────────────────────────────

const migrateEmployer = (value: unknown): EmployerInfo => {
  const raw = asRecord(value);
  return {
    companyName: asString(raw.companyName),
    address: asString(raw.address),
    phone: asString(raw.phone),
    ein: asString(raw.ein),
    logoUrl: asImage(raw.logoUrl),
  };
};

const migrateEmployee = (value: unknown): EmployeeInfo => {
  const raw = asRecord(value);
  return {
    name: asString(raw.name),
    address: asString(raw.address),
    employeeId: asString(raw.employeeId),
    ssnLast4: asString(raw.ssnLast4),
    department: asString(raw.department),
  };
};

function migrateDeductionTemplate(value: unknown): DeductionTemplate {
  const raw = asRecord(value);
  const type: DeductionType = asOneOf(raw.type, DEDUCTION_TYPES.map((entry) => entry.value), "other");
  const category = asOneOf(raw.category, ["tax", "pre-tax", "post-tax"], "pre-tax");
  return {
    label: asString(raw.label),
    type,
    // Taxes were filed under "pre-tax" before there was a tax category.
    category: category === "pre-tax" && TAX_TYPES.has(type) ? "tax" : category,
    percent: asNumber(raw.percent),
    currentAmount: asNumber(raw.currentAmount),
  };
}

/** Bring any saved stub up to the current shape without changing its totals. */
export function migratePayStubData(input: unknown): PayStubData {
  const raw = asRecord(input);
  const base = createDefaultPayStubData();
  const period = asRecord(raw.payPeriod);
  const s = asRecord(raw.settings);
  // Stubs were in US dollars before there was a currency setting.
  const currency = asOneOf(s.currency, CURRENCIES.map((c) => c.code), "USD");

  return {
    employer: migrateEmployer(raw.employer),
    employee: migrateEmployee(raw.employee),
    payPeriod: {
      startDate: asString(period.startDate, base.payPeriod.startDate),
      endDate: asString(period.endDate, base.payPeriod.endDate),
      payDate: asString(period.payDate, base.payPeriod.payDate),
      payFrequency: asOneOf(period.payFrequency, ["weekly", "bi-weekly", "semi-monthly", "monthly"], "bi-weekly"),
    },
    earnings: Array.isArray(raw.earnings)
      ? raw.earnings.map(asRecord).map((entry) => ({
          id: asString(entry.id) || newId(),
          label: asString(entry.label),
          type: asOneOf(entry.type, EARNING_TYPES.map((type) => type.value), "regular"),
          hours: asNumber(entry.hours),
          rate: asNumber(entry.rate),
          currentAmount: asNumber(entry.currentAmount),
          ytdAmount: asNumber(entry.ytdAmount),
        }))
      : base.earnings,
    deductions: Array.isArray(raw.deductions)
      ? raw.deductions.map((entry: unknown) => ({
          ...migrateDeductionTemplate(entry),
          id: asString(asRecord(entry).id) || newId(),
          ytdAmount: asNumber(asRecord(entry).ytdAmount),
        }))
      : [],
    settings: {
      payType: asOneOf(s.payType, ["hourly", "salary"], "hourly"),
      annualSalary: asNumber(s.annualSalary),
      currency,
      template: asOneOf(s.template, ["standard", "modern", "compact"], "standard"),
      accentColor: asColor(s.accentColor, "#10b981"),
      dateFormat: asOneOf(s.dateFormat, ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD", "Month D, YYYY"], "MM/DD/YYYY"),
      showSsnLast4: asBoolean(s.showSsnLast4, true),
      showYtd: asBoolean(s.showYtd, true),
      paperSize: isPaperSize(s.paperSize) ? s.paperSize : defaultPaperSize(currency),
    },
  };
}

// ── Draft ─────────────────────────────────────────────────────

/** False when the browser refused, e.g. because storage is full. */
export const saveDraft = (data: PayStubData): boolean => writeJson(DRAFT_KEY, data);

export function loadDraft(): PayStubData | null {
  const raw = readJson(DRAFT_KEY);
  return raw ? migratePayStubData(raw) : null;
}

// ── History ───────────────────────────────────────────────────

function migrateSaved(entry: unknown): SavedPayStub {
  const raw: Raw = asRecord(entry);
  const now = new Date().toISOString();
  return {
    id: asString(raw.id) || newId(),
    data: migratePayStubData(raw.data),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now),
  };
}

export function loadHistory(): SavedPayStub[] {
  const raw = readJson(HISTORY_KEY);
  return Array.isArray(raw) ? raw.map(migrateSaved) : [];
}

const key = ({ employer, employee, payPeriod }: PayStubData) =>
  [employer.companyName, employee.name, payPeriod.startDate, payPeriod.endDate, payPeriod.payDate].join("\n");

/** Save to history. The same person and pay period is updated in place. Null when storage is full. */
export function saveToHistory(data: PayStubData): { saved: SavedPayStub; updated: boolean } | null {
  const history = loadHistory();
  const now = new Date().toISOString();
  const existing = history.find((entry) => key(entry.data) === key(data));
  const saved: SavedPayStub = {
    id: existing?.id ?? newId(),
    data,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  return writeJson(HISTORY_KEY, [saved, ...history.filter((entry) => entry !== existing)])
    ? { saved, updated: Boolean(existing) }
    : null;
}

export function deleteFromHistory(id: string): void {
  writeJson(HISTORY_KEY, loadHistory().filter((entry) => entry.id !== id));
}

export function mergeIntoHistory(stubs: SavedPayStub[]): { added: number; skipped: number } | null {
  const history = loadHistory();
  const known = new Set(history.map((entry) => entry.id));
  const fresh = stubs.filter((entry) => !known.has(entry.id));
  if (fresh.length > 0 && !writeJson(HISTORY_KEY, [...fresh, ...history])) return null;
  return { added: fresh.length, skipped: stubs.length - fresh.length };
}

// ── Defaults for new stubs ────────────────────────────────────

export function saveDefaults(data: PayStubData): boolean {
  const { template, accentColor, dateFormat, payType, currency, showSsnLast4, showYtd, paperSize } = data.settings;
  const defaults: PayStubDefaults = {
    employer: { ...data.employer },
    settings: { template, accentColor, dateFormat, payType, currency, showSsnLast4, showYtd, paperSize },
  };
  return writeJson(DEFAULTS_KEY, defaults);
}

export function createNewPayStub(): PayStubData {
  const fresh = createDefaultPayStubData();
  const raw = readJson(DEFAULTS_KEY);
  if (!raw) return fresh;
  const saved = asRecord(raw);
  const clean = migratePayStubData(saved);
  const stored = Object.keys(asRecord(saved.settings));
  fresh.employer = clean.employer;
  fresh.settings = {
    ...fresh.settings,
    ...Object.fromEntries(Object.entries(clean.settings).filter(([name]) => stored.includes(name))),
  };
  return fresh;
}

// ── JSON export and import ────────────────────────────────────

export function exportJson(stubs: SavedPayStub[]): string {
  const envelope: ExportEnvelope = {
    tool: "freetoolshed-pay-stub-generator",
    version: 1,
    exportedAt: new Date().toISOString(),
    stubs,
  };
  return JSON.stringify(envelope, null, 2);
}

export function wrapCurrent(data: PayStubData): SavedPayStub {
  const now = new Date().toISOString();
  return { id: newId(), data, createdAt: now, updatedAt: now };
}

export type ImportResult = { success: true; stubs: SavedPayStub[] } | { success: false; error: string };

export function parseImportedJson(json: string): ImportResult {
  let parsed: Raw;
  try {
    parsed = asRecord(JSON.parse(json));
  } catch {
    return { success: false, error: "That file isn't valid JSON. Choose a backup exported from this tool." };
  }
  if (parsed.tool !== "freetoolshed-pay-stub-generator" || !Array.isArray(parsed.stubs)) {
    return { success: false, error: "That file isn't a pay stub backup. Choose a file exported from this tool." };
  }
  const stubs = parsed.stubs.filter((entry) => asRecord(asRecord(entry).data).employee).map(migrateSaved);
  return stubs.length > 0
    ? { success: true, stubs }
    : { success: false, error: "That backup has no pay stubs in it." };
}

// ── Saved employees ───────────────────────────────────────────

export function loadRoster(): RosterEmployee[] {
  const raw = readJson(ROSTER_KEY);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(asRecord)
    .map((entry) => ({
      id: asString(entry.id) || newId(),
      employee: migrateEmployee(entry.employee),
      deductionTemplates: Array.isArray(entry.deductionTemplates)
        ? entry.deductionTemplates.map(migrateDeductionTemplate)
        : [],
      createdAt: asString(entry.createdAt),
      updatedAt: asString(entry.updatedAt),
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Save an employee and their deductions. The same name and ID is updated. */
export function saveToRoster(employee: EmployeeInfo, deductions: DeductionEntry[]): boolean {
  const roster = loadRoster();
  const now = new Date().toISOString();
  const existing = roster.find(
    (entry) => entry.employee.name === employee.name && entry.employee.employeeId === employee.employeeId,
  );
  const saved: RosterEmployee = {
    id: existing?.id ?? newId(),
    employee: { ...employee },
    deductionTemplates: deductions.map(({ label, category, type, percent, currentAmount }) => ({
      label,
      category,
      type,
      percent,
      currentAmount,
    })),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  return writeJson(ROSTER_KEY, [saved, ...roster.filter((entry) => entry !== existing)]);
}

export function deleteFromRoster(id: string): void {
  writeJson(ROSTER_KEY, loadRoster().filter((entry) => entry.id !== id));
}

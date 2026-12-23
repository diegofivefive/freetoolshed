import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculatePayStub, nextPayStub, periodEnd, salaryPerPeriod } from "../calculations";
import { createDefaultPayStubData, createDeduction, createEarning } from "../constants";
import { payStubReducer } from "../reducer";
import { payStubFileName, renderPayStubPdf, renderPayStubsPdf } from "../render";
import { validatePayStub } from "../schema";
import {
  createNewPayStub,
  exportJson,
  loadDraft,
  loadHistory,
  loadRoster,
  migratePayStubData,
  parseImportedJson,
  saveDraft,
  saveToHistory,
  saveToRoster,
} from "../storage";
import type { PayStubAction, PayStubData, TemplateName } from "../types";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

const run = (state: PayStubData, ...actions: PayStubAction[]) => actions.reduce(payStubReducer, state);
const totals = (data: PayStubData) => calculatePayStub(data.earnings, data.deductions);

function stub(): PayStubData {
  const data = createDefaultPayStubData("en-US");
  data.employer.companyName = "Shed Co";
  data.employee.name = "Ana Reyes";
  data.earnings = [createEarning("e1")];
  data.payPeriod = { startDate: "2026-03-02", endDate: "2026-03-15", payDate: "2026-03-20", payFrequency: "bi-weekly" };
  return data;
}

/** What the first release stored. */
const LEGACY = {
  employer: { companyName: "Old Co", address: "", phone: "", ein: "", logoUrl: null },
  employee: { name: "Sam", address: "", employeeId: "7", ssnLast4: "1234", department: "" },
  payPeriod: { startDate: "2026-01-01", endDate: "2026-01-14", payDate: "2026-01-16", payFrequency: "bi-weekly" },
  earnings: [{ id: "a", label: "Regular", type: "regular", hours: 80, rate: 25, currentAmount: 2000, ytdAmount: 2000 }],
  deductions: [
    { id: "d", label: "Federal Income Tax", type: "federal-income-tax", category: "pre-tax", currentAmount: 200, ytdAmount: 200 },
    { id: "k", label: "401(k)", type: "401k", category: "pre-tax", currentAmount: 100, ytdAmount: 100 },
  ],
  settings: { payType: "hourly", template: "modern", accentColor: "#10b981", dateFormat: "MM/DD/YYYY", showSsnLast4: true },
};

describe("pay", () => {
  it("multiplies hours by rate and starts overtime at time and a half", () => {
    const data = run(
      stub(),
      { type: "UPDATE_EARNING", payload: { id: "e1", hours: 80, rate: 25 } },
      { type: "ADD_EARNING", payload: { id: "o", earningType: "overtime" } },
      { type: "UPDATE_EARNING", payload: { id: "o", hours: 4 } },
    );
    expect(data.earnings[1]).toMatchObject({ rate: 37.5, currentAmount: 150, ytdAmount: 150 });
    expect(totals(data).grossPay).toBe(2150);
  });
  it("splits a yearly salary over the pay periods and follows the frequency", () => {
    expect(salaryPerPeriod(52000, "bi-weekly")).toBe(2000);
    const data = run(
      stub(),
      { type: "SET_SETTINGS", payload: { payType: "salary" } },
      { type: "SET_SETTINGS", payload: { annualSalary: 60000 } },
      { type: "SET_PAY_PERIOD", payload: { payFrequency: "monthly" } },
    );
    expect(data.earnings[0].currentAmount).toBe(5000);
    expect(data.payPeriod.endDate).toBe("2026-04-01");
  });
  it("keeps percentage deductions in step with gross until an amount is typed", () => {
    let data = run(stub(), { type: "ADD_USUAL_DEDUCTIONS" }, { type: "UPDATE_EARNING", payload: { id: "e1", hours: 80, rate: 25 } });
    const social = data.deductions.find((entry) => entry.type === "social-security")!;
    expect(social).toMatchObject({ currentAmount: 124, category: "tax" });
    expect(totals(data)).toMatchObject({ totalTaxes: 153, netPay: 1847 });
    data = run(data, { type: "UPDATE_DEDUCTION", payload: { id: social.id, currentAmount: 100 } });
    expect(data.deductions.find((entry) => entry.id === social.id)).toMatchObject({ percent: 0, currentAmount: 100 });
    expect(run(data, { type: "ADD_USUAL_DEDUCTIONS" }).deductions).toHaveLength(data.deductions.length);
  });
  it("moves year to date with the current amount, unless it was never filled in", () => {
    const data = stub();
    data.earnings[0] = { ...data.earnings[0], type: "bonus", currentAmount: 100, ytdAmount: 700 };
    const change: PayStubAction = { type: "UPDATE_EARNING", payload: { id: "e1", currentAmount: 150 } };
    expect(run(data, change).earnings[0].ytdAmount).toBe(750);
    data.earnings[0].ytdAmount = 0;
    expect(run(data, change).earnings[0].ytdAmount).toBe(0);
  });
});

describe("pay periods", () => {
  it("knows where each kind of period ends", () => {
    expect(periodEnd("2026-03-02", "weekly")).toBe("2026-03-08");
    expect(periodEnd("2026-02-01", "monthly")).toBe("2026-02-28");
    expect(periodEnd("2026-02-01", "semi-monthly")).toBe("2026-02-15");
    expect(periodEnd("2026-02-16", "semi-monthly")).toBe("2026-02-28");
  });
  it("rolls to the next period and restarts the year", () => {
    const data = stub();
    data.earnings[0] = { ...data.earnings[0], currentAmount: 2000, ytdAmount: 10000 };
    const next = nextPayStub(data);
    expect(next.payPeriod).toMatchObject({ startDate: "2026-03-16", endDate: "2026-03-29", payDate: "2026-04-03" });
    expect(next.earnings[0]).toMatchObject({ currentAmount: 2000, ytdAmount: 12000 });
    data.payPeriod = { ...data.payPeriod, startDate: "2026-12-14", endDate: "2026-12-27", payDate: "2026-12-31" };
    expect(nextPayStub(data).earnings[0].ytdAmount).toBe(2000);
  });
});

describe("storage", () => {
  it("loads a first-release draft with the same totals and files taxes as taxes", () => {
    store.set("freetoolshed-paystub-draft", JSON.stringify(LEGACY));
    const draft = loadDraft()!;
    expect(draft.settings).toMatchObject({ accentColor: "#10b981", template: "modern", currency: "USD", paperSize: "letter" });
    expect(draft.deductions.map((entry) => entry.category)).toEqual(["tax", "pre-tax"]);
    expect(totals(draft)).toMatchObject({ netPay: 1700, totalTaxes: 200, totalPreTaxDeductions: 100 });
  });
  it("loads old history, defaults and saved employees", () => {
    store.set("freetoolshed-paystub-history", JSON.stringify([{ id: "x", data: LEGACY, createdAt: "c", updatedAt: "u" }]));
    expect(loadHistory()[0]).toMatchObject({ id: "x", data: { employee: { name: "Sam" } } });
    store.set("freetoolshed-paystub-defaults", JSON.stringify({ employer: LEGACY.employer, settings: { template: "compact", accentColor: "#ec4899", dateFormat: "DD/MM/YYYY", payType: "salary" } }));
    expect(createNewPayStub()).toMatchObject({ employer: { companyName: "Old Co" }, settings: { template: "compact", accentColor: "#ec4899" } });
    store.set("freetoolshed-paystub-roster", JSON.stringify([{ id: "r", employee: LEGACY.employee, deductionTemplates: [{ label: "Medicare", category: "pre-tax", type: "medicare" }], createdAt: "1", updatedAt: "1" }]));
    const [saved] = loadRoster();
    expect(saved.deductionTemplates[0]).toEqual({ label: "Medicare", category: "tax", type: "medicare", percent: 0, currentAmount: 0 });
    expect(run(stub(), { type: "APPLY_ROSTER_EMPLOYEE", payload: saved }).employee.name).toBe("Sam");
    saveToRoster(saved.employee, []);
    expect(loadRoster()).toHaveLength(1);
  });
  it("round trips drafts and backups, and updates the same period in history", () => {
    const data = stub();
    saveDraft(data);
    expect(loadDraft()).toEqual(data);
    saveToHistory(data);
    expect(saveToHistory(data)?.updated).toBe(true);
    const result = parseImportedJson(exportJson(loadHistory()));
    expect(result.success && result.stubs).toEqual(loadHistory());
    expect(parseImportedJson('{"tool":"other"}').success).toBe(false);
    expect(migratePayStubData("junk").earnings).toHaveLength(1);
  });
});

describe("output", () => {
  it("says what is missing", () => {
    expect(validatePayStub(createDefaultPayStubData()).map((problem) => problem.fieldId)).toEqual(["employer-name", "employee-name"]);
    expect(validatePayStub(stub())).toEqual([]);
    const wrong = stub();
    wrong.payPeriod.endDate = "2026-01-01";
    expect(validatePayStub(wrong)[0].fieldId).toBe("period-end");
  });
  it("names the file", () => expect(payStubFileName(stub())).toBe("Pay-stub-Ana-Reyes-2026-03-20.pdf"));
  it.each(["standard", "modern", "compact"] as TemplateName[])("renders %s on both papers, short and long", async (template) => {
    for (const paperSize of ["letter", "a4"] as const) {
      const data = stub();
      data.settings = { ...data.settings, template, paperSize };
      expect((await renderPayStubPdf(data)).getNumberOfPages()).toBe(1);
      data.deductions = Array.from({ length: 90 }, () => createDeduction("medicare"));
      expect((await renderPayStubPdf(data)).getNumberOfPages()).toBeGreaterThan(1);
      expect((await renderPayStubsPdf([stub(), data, stub()])).getNumberOfPages()).toBeGreaterThan(3);
    }
  });
});

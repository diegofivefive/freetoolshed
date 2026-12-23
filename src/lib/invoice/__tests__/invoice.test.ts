import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateInvoice } from "../calculations";
import { createDefaultInvoiceData, DEFAULT_ACCENT } from "../constants";
import { formatCurrency, formatQuantityWithUnit } from "../format";
import { invoiceReducer } from "../reducer";
import { invoiceFileName, renderInvoicePdf } from "../render";
import { validateInvoice } from "../schema";
import {
  createNewInvoice,
  duplicateInvoice,
  exportJson,
  getNextInvoiceNumber,
  incrementNumber,
  loadDraft,
  loadHistory,
  mergeIntoHistory,
  migrateInvoiceData,
  parseImportedJson,
  saveDefaults,
  saveDraft,
  saveInvoiceNumber,
  saveToHistory,
} from "../storage";
import type { InvoiceData, LineItem, TemplateName } from "../types";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
});

const line = (quantity: number, unitPrice: number, extra: Partial<LineItem> = {}): LineItem => ({
  id: `${quantity}-${unitPrice}-${Math.random()}`,
  description: "Work",
  quantity,
  unitPrice,
  taxEnabled: true,
  taxRate: 0,
  unitType: "item",
  ...extra,
});

function invoice(lines: LineItem[], settings: Partial<InvoiceData["settings"]> = {}): InvoiceData {
  const data = createDefaultInvoiceData("en-US");
  return {
    ...data,
    company: { ...data.company, name: "Shed Co" },
    client: { ...data.client, name: "Acme & Co." },
    lineItems: lines,
    settings: { ...data.settings, ...settings },
  };
}
const total = (data: InvoiceData) => calculateInvoice(data.lineItems, data.settings);

/** What the first release wrote to localStorage. */
const LEGACY = {
  company: { name: "Old Co", address: "1 Main St", phone: "", email: "", website: "", taxId: "", logoUrl: null },
  client: { name: "Client", email: "", address: "", phone: "" },
  lineItems: [{ id: "a", description: "Thing", quantity: 2, unitPrice: 50, taxEnabled: true, taxRate: 0 }],
  settings: {
    invoiceNumber: "INV-0007",
    invoiceDate: "2026-01-10",
    dueDate: "2026-02-09",
    paymentTerms: "net-30",
    customTermsDays: null,
    currency: "USD",
    taxRate: 10,
    discountType: "flat",
    discountValue: 5,
    template: "classic",
    accentColor: "#10b981",
  },
  notes: "Thanks",
  terms: "",
};

describe("calculateInvoice", () => {
  it("takes the discount off before tax for new documents", () => {
    const calc = total(invoice([line(1, 100)], { taxRate: 10, discountValue: 20 }));
    expect(calc).toMatchObject({ subtotal: 100, discountAmount: 20, totalTax: 8, grandTotal: 88 });
  });
  it("adds shipping, taxed only when asked", () => {
    const base = { taxRate: 10, shipping: 20 };
    expect(total(invoice([line(1, 100)], base)).grandTotal).toBe(130);
    expect(total(invoice([line(1, 100)], { ...base, shippingTaxable: true })).grandTotal).toBe(132);
  });
  it("finds the tax inside tax-inclusive prices", () => {
    const calc = total(invoice([line(1, 120)], { taxRate: 20, pricesIncludeTax: true }));
    expect(calc).toMatchObject({ totalTax: 20, grandTotal: 120 });
  });
  it("lists each tax rate and skips untaxed lines", () => {
    const calc = total(
      invoice([line(1, 100), line(1, 100, { taxRate: 5 }), line(1, 100, { taxEnabled: false })], { taxRate: 20 }),
    );
    expect(calc.taxLines).toEqual([{ rate: 20, amount: 20 }, { rate: 5, amount: 5 }]);
  });
  it("works out the balance, and treats a receipt as paid in full", () => {
    expect(total(invoice([line(1, 100)], { amountPaid: 40 })).balanceDue).toBe(60);
    expect(total(invoice([line(1, 100)], { documentType: "receipt" }))).toMatchObject({ amountPaid: 100, balanceDue: 0 });
    expect(total(invoice([line(1, 100)], { documentType: "quote", amountPaid: 40 })).amountPaid).toBe(0);
  });
  it("rounds to the currency and never discounts below zero", () => {
    expect(total(invoice([line(3, 33.4)], { currency: "JPY" })).subtotal).toBe(100);
    expect(total(invoice([line(1, 1.005)])).subtotal).toBe(1.01);
    expect(total(invoice([line(1, 10)], { discountType: "flat", discountValue: 50 })).grandTotal).toBe(0);
  });
});

describe("migration", () => {
  it("loads a first-release draft with the same look and total", () => {
    store.set("freetoolshed-invoice-draft", JSON.stringify(LEGACY));
    const draft = loadDraft()!;
    expect(draft.settings).toMatchObject({
      accentColor: "#10b981",
      template: "classic",
      documentType: "invoice",
      paperSize: "letter",
      discountBeforeTax: false,
      showStatusStamp: true,
    });
    expect(draft.lineItems[0].unitType).toBe("item");
    // 100 + 10 tax - 5 discount, as before
    expect(total(draft).grandTotal).toBe(105);
  });
  it("loads old history and survives junk", () => {
    store.set("freetoolshed-invoice-history", JSON.stringify([{ id: "x", data: LEGACY, createdAt: "c", updatedAt: "u" }]));
    expect(loadHistory()[0]).toMatchObject({ id: "x", updatedAt: "u", data: { notes: "Thanks", status: "draft" } });
    const odd = migrateInvoiceData({ settings: { template: "nope", currency: 4, taxRate: "7" }, lineItems: "no" });
    expect(odd.settings).toMatchObject({ template: "modern", currency: "USD", taxRate: 7 });
    expect(migrateInvoiceData(null).lineItems).toHaveLength(1);
  });
  it("is stable for current documents", () => {
    const data = invoice([line(1, 5)], { shipping: 3, poNumber: "PO-1", documentType: "quote", paperSize: "a4" });
    saveDraft(data);
    expect(loadDraft()).toEqual(data);
  });
  it("uses cobalt for new documents and keeps saved defaults", () => {
    expect(createNewInvoice().settings.accentColor).toBe(DEFAULT_ACCENT);
    store.set(
      "freetoolshed-invoice-defaults",
      JSON.stringify({ company: { name: "Old Co" }, settings: { currency: "EUR", taxRate: 19, template: "compact", accentColor: "#ec4899", dateFormat: "DD/MM/YYYY" } }),
    );
    const fresh = createNewInvoice();
    expect(fresh.company.name).toBe("Old Co");
    expect(fresh.settings).toMatchObject({ currency: "EUR", accentColor: "#ec4899", discountBeforeTax: true, showStatusStamp: false });
  });
});

describe("numbering and history", () => {
  it("continues the visitor's own numbering", () => {
    expect(incrementNumber("2026-009")).toBe("2026-010");
    expect(incrementNumber("ABC")).toBeNull();
    store.set("freetoolshed-invoice-last-number", "0007");
    expect(getNextInvoiceNumber()).toBe("INV-0008");
    saveInvoiceNumber("2026-041");
    expect(getNextInvoiceNumber()).toBe("2026-042");
    expect(getNextInvoiceNumber("quote")).toBe("QUO-0001");
  });
  it("updates the same document instead of piling up copies", () => {
    const data = invoice([line(1, 5)]);
    saveToHistory(data);
    expect(saveToHistory({ ...data, notes: "v2" })?.updated).toBe(true);
    expect(loadHistory()).toHaveLength(1);
    saveToHistory({ ...data, client: { ...data.client, name: "Other" } });
    expect(loadHistory()).toHaveLength(2);
  });
  it("round trips through a backup file", () => {
    const entry = saveToHistory(invoice([line(2, 5)]))!.saved;
    const result = parseImportedJson(exportJson([entry]));
    expect(result.success && result.invoices[0]).toEqual(entry);
    expect(result.success && mergeIntoHistory(result.invoices)).toEqual({ added: 0, skipped: 1 });
    expect(parseImportedJson("{}").success).toBe(false);
    expect(parseImportedJson("nope").success).toBe(false);
  });
  it("duplicates with a new number and nothing paid", () => {
    saveInvoiceNumber("INV-0003");
    const copy = duplicateInvoice(invoice([line(1, 5)], { invoiceNumber: "INV-0003", amountPaid: 5 }));
    expect(copy.settings).toMatchObject({ invoiceNumber: "INV-0004", amountPaid: 0 });
  });
  it("saves defaults", () => {
    saveDefaults({ ...invoice([line(1, 1)], { taxLabel: "VAT", taxRate: 20 }), terms: "14 days" });
    expect(createNewInvoice()).toMatchObject({ terms: "14 days", settings: { taxLabel: "VAT", taxRate: 20 } });
  });
});

describe("reducer", () => {
  it("adds after a row, moves rows and never leaves the table empty", () => {
    let state = invoice([line(1, 1, { id: "a", unitType: "hour" }), line(1, 2, { id: "b" })]);
    state = invoiceReducer(state, { type: "ADD_LINE_ITEM", payload: { id: "n", afterId: "a" } });
    expect(state.lineItems.map((item) => item.id)).toEqual(["a", "n", "b"]);
    expect(state.lineItems[1].unitType).toBe("hour");
    state = invoiceReducer(state, { type: "MOVE_LINE_ITEM", payload: { from: 2, to: 0 } });
    expect(state.lineItems.map((item) => item.id)).toEqual(["b", "a", "n"]);
    for (const id of ["a", "b", "n"]) state = invoiceReducer(state, { type: "REMOVE_LINE_ITEM", payload: id });
    expect(state.lineItems).toHaveLength(1);
  });
});

describe("output", () => {
  it("names files and formats text", () => {
    expect(invoiceFileName(invoice([], { invoiceNumber: "INV-0012" }))).toBe("Invoice-INV-0012-Acme-Co.pdf");
    expect(formatCurrency(5, "INR")).toBe("INR 5.00");
    expect(formatQuantityWithUnit(1.5, "hour")).toBe("1.5 hrs");
  });
  it("says what is missing", () => {
    const problems = validateInvoice(createDefaultInvoiceData());
    expect(problems.map((problem) => problem.fieldId).slice(0, 2)).toEqual(["company-name", "client-name"]);
    expect(validateInvoice(invoice([line(1, 5)]))).toEqual([]);
  });
  it.each(["modern", "classic", "compact"] as TemplateName[])("renders %s on both papers, over several pages", async (template) => {
    for (const paperSize of ["letter", "a4"] as const) {
      const lines = Array.from({ length: 70 }, (_, i) => line(i + 1, 12.5));
      const doc = await renderInvoicePdf({ ...invoice(lines, { template, paperSize, taxRate: 8 }), notes: "Long note. ".repeat(200) });
      expect(Math.round(doc.internal.pageSize.getWidth())).toBe(paperSize === "letter" ? 216 : 210);
      expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    }
  });
});

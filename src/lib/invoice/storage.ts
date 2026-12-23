import type {
  DocumentType,
  ExportEnvelope,
  InvoiceData,
  InvoiceDefaults,
  LineItem,
  SavedInvoice,
} from "./types";
import {
  calculateDueDate,
  createDefaultInvoiceData,
  CURRENCIES,
  DOCUMENT_TYPES,
  getDocumentType,
  PAYMENT_TERMS_OPTIONS,
} from "./constants";
import { asBoolean, asColor, asImage, asNumber, asOneOf, asRecord, asString, newId, type Raw } from "@/lib/document/coerce";
import { todayISO } from "@/lib/document/dates";
import { readJson, writeJson } from "@/lib/document/local-store";
import { defaultPaperSize, isPaperSize } from "@/lib/document/paper";

const DRAFT_KEY = "freetoolshed-invoice-draft";
/** Digits only. Written since the first version, so it is still read. */
const INVOICE_NUMBER_KEY = "freetoolshed-invoice-last-number";
/** The last full number for each document type, e.g. { invoice: "2026-014" }. */
const LAST_NUMBERS_KEY = "freetoolshed-invoice-last-numbers";
const HISTORY_KEY = "freetoolshed-invoice-history";
const DEFAULTS_KEY = "freetoolshed-invoice-defaults";

// ── Migration ─────────────────────────────────────────────────

/**
 * Bring any saved invoice up to the current shape. Options that did not exist
 * when it was saved get the value that reproduces how it used to look and add up,
 * not the default for new documents.
 */
export function migrateInvoiceData(input: unknown): InvoiceData {
  const raw = asRecord(input);
  const base = createDefaultInvoiceData();
  const company = asRecord(raw.company);
  const client = asRecord(raw.client);
  const s = asRecord(raw.settings);
  const d = base.settings;

  const currency = asOneOf(s.currency, CURRENCIES.map((c) => c.code), "USD");
  const defaultRate = asNumber(s.taxRate);
  const lineItems: LineItem[] = (Array.isArray(raw.lineItems) ? raw.lineItems : base.lineItems).map(
    (entry: unknown) => {
      const item = asRecord(entry);
      return {
        id: asString(item.id) || newId(),
        description: asString(item.description),
        quantity: asNumber(item.quantity, 1),
        unitPrice: asNumber(item.unitPrice),
        // Lines used to start untaxed, so setting a tax rate did nothing. With no
        // rate set, switching them on changes no total and makes the rate work.
        taxEnabled: asBoolean(item.taxEnabled, false) || (defaultRate === 0 && asNumber(item.taxRate) === 0),
        taxRate: asNumber(item.taxRate),
        unitType: asString(item.unitType, "item"),
      };
    },
  );

  return {
    company: {
      name: asString(company.name),
      address: asString(company.address),
      phone: asString(company.phone),
      email: asString(company.email),
      website: asString(company.website),
      taxId: asString(company.taxId),
      logoUrl: asImage(company.logoUrl),
    },
    client: {
      name: asString(client.name),
      email: asString(client.email),
      address: asString(client.address),
      phone: asString(client.phone),
    },
    lineItems,
    settings: {
      documentType: asOneOf(s.documentType, DOCUMENT_TYPES.map((t) => t.value), "invoice"),
      invoiceNumber: asString(s.invoiceNumber, d.invoiceNumber),
      poNumber: asString(s.poNumber),
      invoiceDate: asString(s.invoiceDate, d.invoiceDate),
      dueDate: asString(s.dueDate, d.dueDate),
      paymentTerms: asOneOf(s.paymentTerms, PAYMENT_TERMS_OPTIONS.map((t) => t.value), "net-30"),
      customTermsDays: typeof s.customTermsDays === "number" ? s.customTermsDays : null,
      currency,
      taxRate: asNumber(s.taxRate),
      taxLabel: asString(s.taxLabel, "Tax"),
      pricesIncludeTax: asBoolean(s.pricesIncludeTax, false),
      discountBeforeTax: asBoolean(s.discountBeforeTax, false),
      shipping: asNumber(s.shipping),
      shippingLabel: asString(s.shippingLabel, "Shipping"),
      shippingTaxable: asBoolean(s.shippingTaxable, false),
      amountPaid: asNumber(s.amountPaid),
      discountType: asOneOf(s.discountType, ["percentage", "flat"], "percentage"),
      discountValue: asNumber(s.discountValue),
      template: asOneOf(s.template, ["modern", "classic", "compact"], "modern"),
      // Emerald was the default before cobalt; keep it for documents that never chose.
      accentColor: asColor(s.accentColor, "#10b981"),
      dateFormat: asOneOf(s.dateFormat, ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD", "Month D, YYYY"], "Month D, YYYY"),
      paperSize: isPaperSize(s.paperSize) ? s.paperSize : defaultPaperSize(currency),
      showStatusStamp: asBoolean(s.showStatusStamp, true),
    },
    notes: asString(raw.notes),
    terms: asString(raw.terms),
    status: asOneOf(raw.status, ["draft", "sent", "paid", "overdue"], "draft"),
    paymentLink: asString(raw.paymentLink),
  };
}

// ── Draft ─────────────────────────────────────────────────────

/** False when the browser refused, e.g. because storage is full. */
export function saveDraft(data: InvoiceData): boolean {
  return writeJson(DRAFT_KEY, data);
}

export function loadDraft(): InvoiceData | null {
  const raw = readJson(DRAFT_KEY);
  return raw ? migrateInvoiceData(raw) : null;
}

// ── Numbering ─────────────────────────────────────────────────

/** "2026-009" becomes "2026-010". Null when there is no number at the end. */
export function incrementNumber(value: string): string | null {
  const match = /^(.*?)(\d+)$/.exec(value.trim());
  if (!match) return null;
  const next = String(Number(match[2]) + 1);
  return match[1] + next.padStart(match[2].length, "0");
}

/** The first version stored bare digits like 0007, which isn't valid JSON. */
function readLegacyNumber(): number {
  try {
    return Number.parseInt(localStorage.getItem(INVOICE_NUMBER_KEY) ?? "", 10) || 0;
  } catch {
    return 0;
  }
}

export function getNextInvoiceNumber(type: DocumentType = "invoice"): string {
  const last = asString(asRecord(readJson(LAST_NUMBERS_KEY))[type]);
  const next = last && incrementNumber(last);
  if (next) return next;
  const legacy = type === "invoice" ? readLegacyNumber() : 0;
  return `${getDocumentType(type).prefix}-${String(legacy + 1).padStart(4, "0")}`;
}

/** Remember a number that was used, so the next document follows it. */
export function saveInvoiceNumber(invoiceNumber: string, type: DocumentType = "invoice"): void {
  const digits = /(\d+)$/.exec(invoiceNumber.trim());
  if (!digits) return;
  writeJson(LAST_NUMBERS_KEY, { ...asRecord(readJson(LAST_NUMBERS_KEY)), [type]: invoiceNumber.trim() });
  if (type === "invoice") writeJson(INVOICE_NUMBER_KEY, Number(digits[1]));
}

// ── History ───────────────────────────────────────────────────

function migrateSaved(entry: unknown): SavedInvoice {
  const raw: Raw = asRecord(entry);
  const now = new Date().toISOString();
  return {
    id: asString(raw.id) || newId(),
    data: migrateInvoiceData(raw.data),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now),
  };
}

export function loadHistory(): SavedInvoice[] {
  const raw = readJson(HISTORY_KEY);
  return Array.isArray(raw) ? raw.map(migrateSaved) : [];
}

const sameDocument = (a: InvoiceData, b: InvoiceData) =>
  a.settings.documentType === b.settings.documentType &&
  a.settings.invoiceNumber.trim() === b.settings.invoiceNumber.trim() &&
  a.client.name.trim() === b.client.name.trim();

/**
 * Save to history. A document with the same type, number and client is updated
 * in place. Returns null when the browser could not store it.
 */
export function saveToHistory(data: InvoiceData): { saved: SavedInvoice; updated: boolean } | null {
  const history = loadHistory();
  const now = new Date().toISOString();
  const existing = history.find((entry) => sameDocument(entry.data, data));
  const saved: SavedInvoice = {
    id: existing?.id ?? newId(),
    data,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const ok = writeJson(HISTORY_KEY, [saved, ...history.filter((entry) => entry !== existing)]);
  return ok ? { saved, updated: Boolean(existing) } : null;
}

export function deleteFromHistory(id: string): void {
  writeJson(HISTORY_KEY, loadHistory().filter((entry) => entry.id !== id));
}

/** Add imported documents, skipping ones already there. Null when storage is full. */
export function mergeIntoHistory(invoices: SavedInvoice[]): { added: number; skipped: number } | null {
  const history = loadHistory();
  const known = new Set(history.map((entry) => entry.id));
  const fresh = invoices.filter((entry) => !known.has(entry.id));
  if (fresh.length > 0 && !writeJson(HISTORY_KEY, [...fresh, ...history])) return null;
  return { added: fresh.length, skipped: invoices.length - fresh.length };
}

/** Same content with the next number, today's date and nothing paid. */
export function duplicateInvoice(source: InvoiceData): InvoiceData {
  const copy = structuredClone(source);
  const today = todayISO();
  copy.settings.invoiceNumber = getNextInvoiceNumber(copy.settings.documentType);
  copy.settings.invoiceDate = today;
  copy.settings.dueDate = calculateDueDate(today, copy.settings.paymentTerms, copy.settings.customTermsDays);
  copy.settings.amountPaid = 0;
  copy.status = "draft";
  return copy;
}

// ── Defaults for new documents ────────────────────────────────

export function saveDefaults(data: InvoiceData): boolean {
  const { currency, taxRate, taxLabel, pricesIncludeTax, template, accentColor, dateFormat, paperSize, showStatusStamp } =
    data.settings;
  const defaults: InvoiceDefaults = {
    company: { ...data.company },
    settings: { currency, taxRate, taxLabel, pricesIncludeTax, template, accentColor, dateFormat, paperSize, showStatusStamp },
    terms: data.terms,
    paymentLink: data.paymentLink,
  };
  return writeJson(DEFAULTS_KEY, defaults);
}

/** A new document: saved defaults (if any) and the next free number. */
export function createNewInvoice(type: DocumentType = "invoice"): InvoiceData {
  const fresh = createDefaultInvoiceData();
  const raw = readJson(DEFAULTS_KEY);
  if (raw) {
    const saved = asRecord(raw);
    // Run the stored values through the migration so they are safe to use, then
    // take only the ones that were really stored.
    const clean = migrateInvoiceData(saved);
    const stored = Object.keys(asRecord(saved.settings));
    fresh.company = clean.company;
    fresh.settings = {
      ...fresh.settings,
      ...Object.fromEntries(Object.entries(clean.settings).filter(([key]) => stored.includes(key))),
    };
    if (!stored.includes("paperSize")) fresh.settings.paperSize = defaultPaperSize(fresh.settings.currency);
    fresh.terms = clean.terms;
    fresh.paymentLink = clean.paymentLink;
  }
  fresh.settings.documentType = type;
  fresh.settings.invoiceNumber = getNextInvoiceNumber(type);
  return fresh;
}

// ── JSON export and import ────────────────────────────────────

export function exportJson(invoices: SavedInvoice[]): string {
  const envelope: ExportEnvelope = {
    tool: "freetoolshed-invoice-generator",
    version: 1,
    exportedAt: new Date().toISOString(),
    invoices,
  };
  return JSON.stringify(envelope, null, 2);
}

export function wrapCurrent(data: InvoiceData): SavedInvoice {
  const now = new Date().toISOString();
  return { id: newId(), data, createdAt: now, updatedAt: now };
}

export type ImportResult =
  | { success: true; invoices: SavedInvoice[] }
  | { success: false; error: string };

export function parseImportedJson(json: string): ImportResult {
  let parsed: Raw;
  try {
    parsed = asRecord(JSON.parse(json));
  } catch {
    return { success: false, error: "That file isn't valid JSON. Choose a backup exported from this tool." };
  }
  if (parsed.tool !== "freetoolshed-invoice-generator" || !Array.isArray(parsed.invoices)) {
    return { success: false, error: "That file isn't an invoice backup. Choose a file exported from this tool." };
  }
  const invoices = parsed.invoices.filter((entry) => asRecord(asRecord(entry).data).settings).map(migrateSaved);
  return invoices.length > 0
    ? { success: true, invoices }
    : { success: false, error: "That backup has no invoices in it." };
}

import type {
  Currency,
  CurrencyCode,
  DateFormatPreference,
  DocumentType,
  InvoiceData,
  InvoiceStatus,
  LineItem,
  PaymentTerms,
  TemplateName,
} from "./types";
import { addDays, todayISO } from "@/lib/document/dates";
import { defaultPaperSize, localeRegion } from "@/lib/document/paper";

export const CURRENCIES: Currency[] = [
  { code: "USD", name: "US dollar", symbol: "$", decimals: 2 },
  { code: "EUR", name: "Euro", symbol: "€", decimals: 2 },
  { code: "GBP", name: "British pound", symbol: "£", decimals: 2 },
  { code: "CAD", name: "Canadian dollar", symbol: "CA$", decimals: 2 },
  { code: "AUD", name: "Australian dollar", symbol: "A$", decimals: 2 },
  { code: "JPY", name: "Japanese yen", symbol: "¥", decimals: 0 },
  { code: "CHF", name: "Swiss franc", symbol: "CHF", decimals: 2 },
  { code: "CNY", name: "Chinese yuan", symbol: "¥", decimals: 2 },
  { code: "INR", name: "Indian rupee", symbol: "₹", decimals: 2 },
  { code: "BRL", name: "Brazilian real", symbol: "R$", decimals: 2 },
  { code: "MXN", name: "Mexican peso", symbol: "MX$", decimals: 2 },
  { code: "KRW", name: "South Korean won", symbol: "₩", decimals: 0 },
  { code: "SEK", name: "Swedish krona", symbol: "kr", decimals: 2 },
  { code: "NOK", name: "Norwegian krone", symbol: "kr", decimals: 2 },
  { code: "DKK", name: "Danish krone", symbol: "kr", decimals: 2 },
  { code: "NZD", name: "New Zealand dollar", symbol: "NZ$", decimals: 2 },
  { code: "SGD", name: "Singapore dollar", symbol: "S$", decimals: 2 },
  { code: "HKD", name: "Hong Kong dollar", symbol: "HK$", decimals: 2 },
  { code: "ZAR", name: "South African rand", symbol: "R", decimals: 2 },
  { code: "PLN", name: "Polish zloty", symbol: "zł", decimals: 2 },
];

const REGION_CURRENCY: Record<string, CurrencyCode> = {
  US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", JP: "JPY", CH: "CHF", CN: "CNY", IN: "INR",
  BR: "BRL", MX: "MXN", KR: "KRW", SE: "SEK", NO: "NOK", DK: "DKK", NZ: "NZD", SG: "SGD",
  HK: "HKD", ZA: "ZAR", PL: "PLN",
  AT: "EUR", BE: "EUR", DE: "EUR", ES: "EUR", FI: "EUR", FR: "EUR", GR: "EUR", IE: "EUR",
  IT: "EUR", LU: "EUR", NL: "EUR", PT: "EUR",
};

export function defaultCurrency(locale?: string): CurrencyCode {
  return REGION_CURRENCY[localeRegion(locale) ?? "US"] ?? "USD";
}

export const DOCUMENT_TYPES: {
  value: DocumentType;
  label: string;
  prefix: string;
  /** Label for the second date. Receipts have none. */
  secondDate: string | null;
  clientHeading: string;
}[] = [
  { value: "invoice", label: "Invoice", prefix: "INV", secondDate: "Due date", clientHeading: "Bill to" },
  { value: "quote", label: "Quote", prefix: "QUO", secondDate: "Valid until", clientHeading: "Prepared for" },
  { value: "estimate", label: "Estimate", prefix: "EST", secondDate: "Valid until", clientHeading: "Prepared for" },
  { value: "receipt", label: "Receipt", prefix: "REC", secondDate: null, clientHeading: "Received from" },
];

export function getDocumentType(type: DocumentType) {
  return DOCUMENT_TYPES.find((entry) => entry.value === type) ?? DOCUMENT_TYPES[0];
}

export const PAYMENT_TERMS_OPTIONS: { label: string; value: PaymentTerms; days: number | null }[] = [
  { label: "Due on receipt", value: "due-on-receipt", days: 0 },
  { label: "Net 7", value: "net-7", days: 7 },
  { label: "Net 15", value: "net-15", days: 15 },
  { label: "Net 30", value: "net-30", days: 30 },
  { label: "Net 45", value: "net-45", days: 45 },
  { label: "Net 60", value: "net-60", days: 60 },
  { label: "Net 90", value: "net-90", days: 90 },
  { label: "Custom date", value: "custom", days: null },
];

export const UNIT_TYPES = [
  { label: "Item", value: "item" },
  { label: "Hour", value: "hour" },
  { label: "Day", value: "day" },
  { label: "Unit", value: "unit" },
  { label: "Service", value: "service" },
] as const;

export const STATUS_OPTIONS: { label: string; value: InvoiceStatus; color: string }[] = [
  { label: "Draft", value: "draft", color: "#a1a1aa" },
  { label: "Sent", value: "sent", color: "#a8772a" },
  { label: "Paid", value: "paid", color: "#27587c" },
  { label: "Overdue", value: "overdue", color: "#ec4899" },
];

export const TEMPLATE_OPTIONS: { value: TemplateName; label: string; description: string }[] = [
  { value: "modern", label: "Modern", description: "Open and light" },
  { value: "classic", label: "Classic", description: "Color band and ruled boxes" },
  { value: "compact", label: "Compact", description: "Small type for long lists" },
];

export const DATE_FORMAT_OPTIONS: { label: string; value: DateFormatPreference }[] = [
  { label: "July 4, 2026", value: "Month D, YYYY" },
  { label: "07/04/2026 (month first)", value: "MM/DD/YYYY" },
  { label: "04/07/2026 (day first)", value: "DD/MM/YYYY" },
  { label: "2026-07-04", value: "YYYY-MM-DD" },
];

export const DEFAULT_ACCENT = "#27587c";

export const ACCENT_PRESETS = [
  { name: "Steel blue", hex: DEFAULT_ACCENT },
  { name: "Navy", hex: "#1f2f4a" },
  { name: "Oxblood", hex: "#7a2323" },
  { name: "Walnut", hex: "#6a3b26" },
  { name: "Copper", hex: "#a84e1c" },
  { name: "Plum", hex: "#6b3a55" },
  { name: "Slate", hex: "#475569" },
  { name: "Black", hex: "#18181b" },
];

export function calculateDueDate(invoiceDate: string, terms: PaymentTerms, customDays: number | null): string {
  const days = PAYMENT_TERMS_OPTIONS.find((option) => option.value === terms)?.days ?? customDays ?? 30;
  return addDays(invoiceDate, days);
}

export function createLineItem(id: string = crypto.randomUUID()): LineItem {
  return { id, description: "", quantity: 1, unitPrice: 0, taxEnabled: true, taxRate: 0, unitType: "item" };
}

export function createDefaultInvoiceData(locale?: string): InvoiceData {
  const today = todayISO();
  const currency = defaultCurrency(locale);
  return {
    company: { name: "", address: "", phone: "", email: "", website: "", taxId: "", logoUrl: null },
    client: { name: "", email: "", address: "", phone: "" },
    lineItems: [createLineItem()],
    settings: {
      documentType: "invoice",
      invoiceNumber: "INV-0001",
      poNumber: "",
      invoiceDate: today,
      dueDate: addDays(today, 30),
      paymentTerms: "net-30",
      customTermsDays: null,
      currency,
      taxRate: 0,
      taxLabel: "Tax",
      pricesIncludeTax: false,
      discountBeforeTax: true,
      shipping: 0,
      shippingLabel: "Shipping",
      shippingTaxable: false,
      amountPaid: 0,
      discountType: "percentage",
      discountValue: 0,
      template: "modern",
      accentColor: DEFAULT_ACCENT,
      dateFormat: "Month D, YYYY",
      paperSize: defaultPaperSize(currency, locale),
      showStatusStamp: false,
    },
    notes: "",
    terms: "",
    status: "draft",
    paymentLink: "",
  };
}

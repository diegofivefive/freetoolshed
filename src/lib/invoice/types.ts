import type { PaperSize } from "@/lib/document/paper";

export interface CompanyInfo {
  name: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  taxId: string;
  logoUrl: string | null;
}

export interface ClientInfo {
  name: string;
  email: string;
  address: string;
  phone: string;
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxEnabled: boolean;
  /** 0 means "use the document's tax rate". */
  taxRate: number;
  unitType: string;
}

export type DocumentType = "invoice" | "quote" | "estimate" | "receipt";

export type PaymentTerms =
  | "due-on-receipt"
  | "net-7"
  | "net-15"
  | "net-30"
  | "net-45"
  | "net-60"
  | "net-90"
  | "custom";

export type CurrencyCode =
  | "USD" | "EUR" | "GBP" | "CAD" | "AUD"
  | "JPY" | "CHF" | "CNY" | "INR" | "BRL"
  | "MXN" | "KRW" | "SEK" | "NOK" | "DKK"
  | "NZD" | "SGD" | "HKD" | "ZAR" | "PLN";

export interface Currency {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
}

export type DiscountType = "percentage" | "flat";

export type TemplateName = "modern" | "classic" | "compact";

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";

export type DateFormatPreference =
  | "MM/DD/YYYY"
  | "DD/MM/YYYY"
  | "YYYY-MM-DD"
  | "Month D, YYYY";

export interface InvoiceSettings {
  documentType: DocumentType;
  poNumber: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  paymentTerms: PaymentTerms;
  customTermsDays: number | null;
  currency: CurrencyCode;
  taxRate: number;
  /** "Tax", "VAT", "GST"... */
  taxLabel: string;
  pricesIncludeTax: boolean;
  /** False only for documents made before this option existed. */
  discountBeforeTax: boolean;
  shipping: number;
  shippingLabel: string;
  shippingTaxable: boolean;
  /** On a receipt, 0 means paid in full. */
  amountPaid: number;
  discountType: DiscountType;
  discountValue: number;
  template: TemplateName;
  accentColor: string;
  dateFormat: DateFormatPreference;
  paperSize: PaperSize;
  /** Print the status as a light stamp behind the page. */
  showStatusStamp: boolean;
}

export interface InvoiceData {
  company: CompanyInfo;
  client: ClientInfo;
  lineItems: LineItem[];
  settings: InvoiceSettings;
  notes: string;
  terms: string;
  status: InvoiceStatus;
  paymentLink: string;
}

export interface SavedInvoice {
  id: string;
  data: InvoiceData;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDefaults {
  company: CompanyInfo;
  settings: Partial<InvoiceSettings>;
  terms?: string;
  paymentLink?: string;
}

export interface ExportEnvelope {
  tool: "freetoolshed-invoice-generator";
  version: 1;
  exportedAt: string;
  invoices: SavedInvoice[];
}

export type InvoiceAction =
  | { type: "SET_COMPANY"; payload: Partial<CompanyInfo> }
  | { type: "SET_CLIENT"; payload: Partial<ClientInfo> }
  | { type: "SET_SETTINGS"; payload: Partial<InvoiceSettings> }
  | { type: "SET_FIELDS"; payload: Partial<Pick<InvoiceData, "notes" | "terms" | "status" | "paymentLink">> }
  | { type: "ADD_LINE_ITEM"; payload: { id: string; afterId?: string } }
  | { type: "REMOVE_LINE_ITEM"; payload: string }
  | { type: "UPDATE_LINE_ITEM"; payload: { id: string } & Partial<LineItem> }
  | { type: "MOVE_LINE_ITEM"; payload: { from: number; to: number } }
  | { type: "LOAD"; payload: InvoiceData };

export interface LineItemTotal {
  id: string;
  amount: number;
}

export interface TaxLine {
  rate: number;
  amount: number;
}

export interface InvoiceCalculations {
  lineItemTotals: LineItemTotal[];
  subtotal: number;
  discountAmount: number;
  shipping: number;
  taxLines: TaxLine[];
  totalTax: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
}

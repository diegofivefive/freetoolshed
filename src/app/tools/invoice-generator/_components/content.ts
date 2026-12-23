import type { ToolGuideSection } from "@/components/shared/tool-guide";
import type { DocumentToolContent } from "@/components/shared/document/document-tool-page";

export const CONTENT: DocumentToolContent = {
  slug: "invoice-generator",
  title: "Free invoice generator",
  description: "Make invoices, quotes, estimates and receipts with tax, discounts and a live PDF preview.",
  intro: "Fill in the form, watch the PDF take shape beside it, and download it. Also makes quotes, estimates and receipts.",
  summary:
    "The preview is the PDF itself, so what you see is what your client gets. Tax, discounts, shipping and the balance due are added up as you type. Everything stays in this browser, and there is no account.",
  features: [
    { title: "Four document types", body: "Invoice, quote, estimate and receipt, each with its own wording and numbering." },
    { title: "Tax your way", body: "One rate or a rate per line, your own tax name such as VAT or GST, and prices with or without tax included." },
    { title: "Balance due", body: "Enter a deposit or part payment and the invoice shows what is left to pay." },
    { title: "Letter or A4", body: "Three templates on either paper size, with your logo and color. Long documents continue on numbered pages." },
  ],
  howToTitle: "How to make an invoice",
  steps: [
    { title: "Add the details", desc: "Choose the document type, then enter your business and your client. Save your business as a default to skip this next time." },
    { title: "List the work", desc: "Give each line a description, quantity and price. Press Enter for another line and drag to reorder." },
    { title: "Check the totals", desc: "Set tax, a discount, shipping or an amount already paid. The totals update at once." },
    { title: "Download the PDF", desc: "The file is named after the document, its number and the client, and a copy is kept in history." },
  ],
  limits: [
    "It makes the document but does not send it, take payments or remind clients who are late.",
    "It does not look up tax rates. Enter the rate that applies to you, and check what your country requires on an invoice.",
    "Documents are kept in this browser only. Export a backup before you clear site data or change computers.",
    "PDF text covers Western European letters. Other scripts, such as Greek, Arabic or Chinese, print as question marks.",
    "It makes ordinary PDFs, not structured e-invoices such as Peppol, XRechnung or Factur-X.",
  ],
  faqs: [
    { q: "Is my client's information uploaded?", a: "No. The PDF is made on your device, and drafts and history are kept in this browser's storage. Nothing is sent to a server." },
    { q: "How does invoice numbering work?", a: "After you download or save a document, the next one gets the following number. It keeps your own pattern, so 2026-009 is followed by 2026-010. Quotes, estimates and receipts are counted separately." },
    { q: "Can I charge different tax rates on one invoice?", a: "Yes. Set the main rate under Tax and totals, then change the rate on any line that differs. Set it to 0 for a line without tax. Each rate gets its own line in the totals." },
    { q: "Is the discount taken off before or after tax?", a: "Before tax on new documents. You can change that under Tax, discount and fee options. Invoices saved here before that option existed keep the total they had." },
    { q: "Can I turn a quote into an invoice?", a: "Yes. Open the quote from history, and change the document type to Invoice. It gets the next invoice number and the quote stays in history. Check the date and due date." },
    { q: "Can clients pay from the invoice?", a: "Only if you have a payment page elsewhere. Paste its address as the payment link and it can be clicked in the PDF. This tool does not handle money." },
    { q: "How do I move my invoices to another computer?", a: "Open History and choose Export backup. On the other computer, open History and import that file." },
  ],
};

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  { title: "Start a document", content: "Pick invoice, quote, estimate or receipt at the top of the form. The number, headings and dates change to match." },
  { title: "Work with line items", content: "Each row has a quantity, unit, price and total. Use a negative price for a credit.", steps: ["Press Enter in any box to add a row below", "Drag the handle, or focus it and press the up and down arrows, to move a row", "Type any unit you like, such as pallet or page"] },
  { title: "Set tax and discounts", content: "The tax rate applies to every line. Once it is set, each line shows its own rate that you can change. More choices are under Tax, discount and fee options." },
  { title: "Record a payment", content: "Enter the amount already paid and the invoice shows the balance due. A receipt counts as paid in full unless you enter an amount." },
  { title: "Save your defaults", content: "Save as my defaults stores your business details, logo, currency, tax, terms and design for new documents." },
  { title: "Use history", content: "Downloading or printing keeps a copy in History. Open one to edit it, or duplicate it to bill the same client again with the next number." },
  { title: "Back up", content: "Export backup in History saves everything to one file. Import adds a backup to what is already there." },
];

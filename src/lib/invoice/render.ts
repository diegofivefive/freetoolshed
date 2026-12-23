import type { jsPDF } from "jspdf";
import type { InvoiceData } from "./types";
import { calculateInvoice } from "./calculations";
import { getDocumentType } from "./constants";
import { createPdf, drawPageNumbers } from "@/lib/document/pdf";
import { fileNamePart, toPdfData } from "@/lib/document/pdf-text";

/** Build the PDF. The live preview, the download and printing all use this. */
export async function renderInvoicePdf(source: InvoiceData): Promise<jsPDF> {
  const data = toPdfData(source);
  const input = { data, calc: calculateInvoice(data.lineItems, data.settings) };
  const label = getDocumentType(data.settings.documentType).label;
  const doc = await createPdf(data.settings.paperSize, `${label} ${data.settings.invoiceNumber}`.trim());
  switch (data.settings.template) {
    case "modern":
      await (await import("./templates/modern")).renderModernTemplate(doc, input);
      break;
    case "classic":
      await (await import("./templates/classic")).renderClassicTemplate(doc, input);
      break;
    case "compact":
      await (await import("./templates/compact")).renderCompactTemplate(doc, input);
      break;
  }
  drawPageNumbers(doc, data.settings.invoiceNumber);
  return doc;
}

/** "Invoice-INV-0012-Acme-Co.pdf": says what it is when it lands in an inbox. */
export function invoiceFileName(data: InvoiceData, extension = "pdf"): string {
  const parts = [
    getDocumentType(data.settings.documentType).label,
    data.settings.invoiceNumber,
    data.client.name,
  ].map(fileNamePart);
  return `${parts.filter(Boolean).join("-")}.${extension}`;
}

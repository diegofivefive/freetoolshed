import type { InvoiceData } from "./types";
import { getDocumentType } from "./constants";

/** Something that has to be filled in before the document can be exported. */
export interface InvoiceProblem {
  /** id of the form control to focus. */
  fieldId: string;
  message: string;
}

export const itemFieldId = (itemId: string, field: "description" | "quantity" | "price") =>
  `item-${itemId}-${field}`;

export function validateInvoice(data: InvoiceData): InvoiceProblem[] {
  const problems: InvoiceProblem[] = [];
  const need = (ok: unknown, fieldId: string, message: string) => {
    if (!ok) problems.push({ fieldId, message });
  };
  const type = getDocumentType(data.settings.documentType);
  const name = type.label.toLowerCase();

  need(data.settings.invoiceNumber.trim(), "invoice-number", `Give the ${name} a number`);
  need(data.settings.invoiceDate, "invoice-date", `Set the ${name} date`);
  if (type.secondDate) {
    need(data.settings.dueDate, "due-date", name === "invoice" ? "Set the due date" : "Set the valid-until date");
  }
  need(data.company.name.trim(), "company-name", "Add your business name");
  need(data.client.name.trim(), "client-name", "Add the client's name");
  need(data.lineItems.length > 0, "add-line-item", "Add at least one line item");
  data.lineItems.forEach((item, i) => {
    need(item.description.trim(), itemFieldId(item.id, "description"), `Describe line item ${i + 1}`);
    need(item.quantity > 0, itemFieldId(item.id, "quantity"), `Set a quantity above 0 for line item ${i + 1}`);
  });
  return problems;
}

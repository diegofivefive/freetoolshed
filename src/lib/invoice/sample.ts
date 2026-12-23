import { createDefaultInvoiceData, createLineItem } from "./constants";
import type { InvoiceData } from "./types";

const base = createDefaultInvoiceData("en-US");
const item = (id: string, description: string, quantity: number, unitPrice: number) => ({
  ...createLineItem(id),
  description,
  quantity,
  unitPrice,
});

/** Content for the template thumbnails. */
export const SAMPLE_INVOICE: InvoiceData = {
  ...base,
  company: { ...base.company, name: "Harbor Studio", address: "14 Pier Road\nPortland, ME 04101", email: "hello@example.com" },
  client: { ...base.client, name: "Elm Street Bakery", address: "9 Elm Street\nBoston, MA 02110" },
  lineItems: [
    item("1", "Logo and brand guide", 1, 1800),
    item("2", "Menu design", 3, 240),
    item("3", "Window lettering", 1, 650),
  ],
  settings: { ...base.settings, taxRate: 5 },
  notes: "Thank you for your business.",
};

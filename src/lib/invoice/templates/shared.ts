import type { jsPDF } from "jspdf";
import type { InvoiceCalculations, InvoiceData } from "../types";
import { getDocumentType, STATUS_OPTIONS } from "../constants";
import { formatCurrency, formatDate, formatQuantityWithUnit, formatRate } from "../format";
import {
  drawText,
  hexToRgb,
  INK,
  lineHeight,
  measureText,
  pageHeight,
  pageWidth,
  readableOn,
  rgbArray,
  SOFT,
  tableEnd,
  textAccent,
  type Rgb,
} from "@/lib/document/pdf";

export interface TemplateInput {
  data: InvoiceData;
  calc: InvoiceCalculations;
}

/** Space kept free at the bottom of every page for the page number. */
export const BOTTOM = 16;

export const companyDetails = ({ company }: InvoiceData): string =>
  [company.address, company.email, company.phone, company.website, company.taxId && `Tax ID: ${company.taxId}`]
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");

export const clientDetails = ({ client }: InvoiceData): string =>
  [client.address, client.email, client.phone].map((line) => line.trim()).filter(Boolean).join("\n");

/** Number, dates and PO number as label and value pairs. */
export function documentMeta({ settings }: InvoiceData): [string, string][] {
  const type = getDocumentType(settings.documentType);
  const rows: [string, string][] = [
    ["Number", settings.invoiceNumber],
    ["Date", formatDate(settings.invoiceDate, settings.dateFormat)],
  ];
  if (type.secondDate) rows.push([type.secondDate, formatDate(settings.dueDate, settings.dateFormat)]);
  if (settings.poNumber.trim()) rows.push(["PO number", settings.poNumber.trim()]);
  return rows;
}

/** Faint status word across the first page. Draw it last: it is see-through. */
export function drawStatusStamp(doc: jsPDF, { settings, status }: InvoiceData): void {
  const option = STATUS_OPTIONS.find((entry) => entry.value === status);
  if (!settings.showStatusStamp || !option) return;
  const color = hexToRgb(option.color);
  const label = option.label.toUpperCase();
  const angle = 30;
  const radians = (angle * Math.PI) / 180;
  doc.setPage(1);
  doc.saveGraphicsState();
  doc.setGState(doc.GState({ opacity: 0.13 }));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(80);
  doc.setTextColor(color.r, color.g, color.b);
  const half = doc.getTextWidth(label) / 2;
  doc.text(label, pageWidth(doc) / 2 - half * Math.cos(radians), pageHeight(doc) / 2 + half * Math.sin(radians), { angle });
  doc.restoreGraphicsState();
}

interface TableStyle {
  margin: number;
  size: number;
  padding: number;
  look: "plain" | "grid";
}

export async function drawItems(
  doc: jsPDF,
  { data, calc }: TemplateInput,
  y: number,
  { margin, size, padding, look }: TableStyle,
): Promise<number> {
  const { settings, lineItems } = data;
  const accent = hexToRgb(settings.accentColor);
  const { default: autoTable } = await import("jspdf-autotable");
  const rates = new Set(
    lineItems.filter((item) => item.taxEnabled).map((item) => item.taxRate || settings.taxRate),
  );
  // A tax column only helps when lines differ.
  const mixedTax =
    calc.totalTax !== 0 && (rates.size > 1 || lineItems.some((item) => !item.taxEnabled));
  const line = look === "grid" ? { lineColor: [205, 205, 205] as [number, number, number], lineWidth: 0.2 } : {};

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: margin, bottom: BOTTOM },
    head: [["Description", "Qty", "Price", ...(mixedTax ? [(settings.taxLabel || "Tax").replace(/ /g, "\u00a0")] : []), "Amount"]],
    body: lineItems.map((item, i) => [
      item.description || "Description",
      formatQuantityWithUnit(item.quantity, item.unitType),
      formatCurrency(item.unitPrice, settings.currency),
      ...(mixedTax
        ? [item.taxEnabled ? formatRate(item.taxRate || settings.taxRate) : "None"]
        : []),
      formatCurrency(calc.lineItemTotals[i]?.amount ?? 0, settings.currency),
    ]),
    theme: "plain",
    rowPageBreak: "avoid",
    styles: { fontSize: size, cellPadding: padding, textColor: [50, 50, 50], overflow: "linebreak", ...line },
    headStyles: {
      fillColor: rgbArray(accent),
      textColor: rgbArray(readableOn(accent)),
      fontStyle: "bold",
      fontSize: size - 0.5,
    },
    alternateRowStyles: look === "plain" ? { fillColor: [248, 248, 250] } : {},
    columnStyles: Object.fromEntries([
      [0, { cellWidth: "auto" as const }],
      ...(mixedTax ? [1, 2, 3, 4] : [1, 2, 3]).map((column, i, all) => [
        column,
        {
          cellWidth: "wrap" as const,
          halign: "right" as const,
          fontStyle: i === all.length - 1 ? ("bold" as const) : ("normal" as const),
        },
      ]),
    ]),
    didParseCell: (cell) => {
      if (cell.section === "head" && cell.column.index > 0) cell.cell.styles.halign = "right";
    },
  });
  return tableEnd(doc);
}

export interface TotalRow {
  label: string;
  value: string;
  strong?: boolean;
}

/** Everything around the grand total, in the order it is added up. */
export function totalRows({ data, calc }: TemplateInput): { before: TotalRow[]; total: TotalRow; after: TotalRow[] } {
  const { settings } = data;
  const money = (amount: number) => formatCurrency(amount, settings.currency);
  const taxName = settings.taxLabel.trim() || "Tax";
  const before: TotalRow[] = [];
  const hasSteps = calc.discountAmount > 0 || calc.shipping > 0 || calc.totalTax !== 0;
  if (hasSteps) before.push({ label: "Subtotal", value: money(calc.subtotal) });
  const discount: TotalRow = {
    label: settings.discountType === "percentage" ? `Discount (${formatRate(settings.discountValue)})` : "Discount",
    value: `-${money(calc.discountAmount)}`,
  };
  if (calc.discountAmount > 0 && settings.discountBeforeTax) before.push(discount);
  if (calc.shipping > 0) before.push({ label: settings.shippingLabel.trim() || "Shipping", value: money(calc.shipping) });
  if (!settings.pricesIncludeTax) {
    for (const line of calc.taxLines) {
      before.push({ label: `${taxName} (${formatRate(line.rate)})`, value: money(line.amount) });
    }
  }
  if (calc.discountAmount > 0 && !settings.discountBeforeTax) before.push(discount);

  const after: TotalRow[] = [];
  if (settings.pricesIncludeTax) {
    for (const line of calc.taxLines) {
      after.push({ label: `Includes ${taxName} (${formatRate(line.rate)})`, value: money(line.amount) });
    }
  }
  if (calc.amountPaid > 0) {
    after.push({ label: "Amount paid", value: money(calc.amountPaid) });
    if (settings.documentType === "invoice" || calc.balanceDue !== 0) {
      after.push({ label: "Balance due", value: money(calc.balanceDue), strong: true });
    }
  }
  return {
    before,
    total: { label: "Total", value: money(calc.grandTotal), strong: true },
    after,
  };
}

export function drawTotals(
  doc: jsPDF,
  input: TemplateInput,
  startY: number,
  { margin, size, width, bar }: { margin: number; size: number; width: number; bar: boolean },
): number {
  const accent = hexToRgb(input.data.settings.accentColor);
  const { before, total, after } = totalRows(input);
  const step = lineHeight(size, 1.65);
  const totalSize = size + 3.5;
  const totalHeight = lineHeight(totalSize, 1.7);
  const height = (before.length + after.length) * step + totalHeight + 8;
  let y = startY + 7;
  // The totals stay together on one page.
  if (y + height > pageHeight(doc) - BOTTOM) {
    doc.addPage();
    y = margin + 5;
  }
  const right = pageWidth(doc) - margin;
  const inset = bar ? 4 : 0;
  const left = right - width;

  const row = (entry: TotalRow, rowSize: number, color: Rgb) => {
    const options = { size: rowSize, color, bold: entry.strong };
    drawText(doc, entry.value, right - inset, y, { ...options, align: "right" });
    drawText(doc, entry.label, left + inset, y, options);
  };

  for (const entry of before) {
    row(entry, size, SOFT);
    y += step;
  }
  if (bar) {
    const boxHeight = totalHeight + 2;
    doc.setFillColor(accent.r, accent.g, accent.b);
    doc.roundedRect(left, y - 2.5, width, boxHeight, 1.5, 1.5, "F");
    y += boxHeight / 2 - 2.5 + totalSize * 0.3528 * 0.36;
    row(total, totalSize, readableOn(accent));
    y += boxHeight / 2 + 5;
  } else {
    doc.setDrawColor(accent.r, accent.g, accent.b);
    doc.setLineWidth(0.5);
    doc.line(left, y - 2, right, y - 2);
    y += totalSize * 0.3528 + 1;
    row(total, totalSize, textAccent(accent));
    y += step + 1.5;
  }
  for (const entry of after) {
    row(entry, entry.strong ? size + 1.5 : size, entry.strong ? INK : SOFT);
    y += step;
  }
  return y;
}

/** Payment link, notes and terms. Long text continues on the next page. */
export function drawNotes(doc: jsPDF, data: InvoiceData, startY: number, margin: number, size: number): void {
  const accent = textAccent(hexToRgb(data.settings.accentColor));
  const width = pageWidth(doc) - margin * 2;
  const limit = pageHeight(doc) - BOTTOM;
  let y = startY + 6;
  const breakPage = (at: number, needed: number) => {
    if (at + needed <= limit) return at;
    doc.addPage();
    return margin + 5;
  };
  const block = (title: string, text: string, color: Rgb = SOFT) => {
    if (!text.trim()) return;
    // Short blocks stay whole. Long ones start here and continue on the next page.
    const height = measureText(doc, text.trim(), width, size) + lineHeight(size, 1.45);
    y = breakPage(y, Math.min(height, lineHeight(size) * 7) - lineHeight(size) / 2);
    y = drawText(doc, title, margin, y, { size, color: accent, bold: true, spacing: 1.45 });
    y = drawText(doc, text.trim(), margin, y, { size, color, width, breakPage }) + 3.5;
  };
  const link = data.paymentLink.trim();
  if (link) {
    const pageBefore = doc.getNumberOfPages();
    const top = y;
    block("Pay online", link, accent);
    if (/^https?:\/\//i.test(link)) {
      const onNewPage = doc.getNumberOfPages() > pageBefore;
      const from = onNewPage ? margin : top;
      doc.link(margin, from, width, y - from - 3, { url: link });
    }
  }
  block("Notes", data.notes);
  block(data.settings.documentType === "invoice" ? "Terms and conditions" : "Terms", data.terms);
}

import type { jsPDF } from "jspdf";
import type { PayStubCalculations, PayStubData } from "../types";
import { drawText, hexToRgb, INK, lineHeight, pageHeight, pageWidth, readableOn, rgbArray, SOFT, tableEnd, textAccent } from "@/lib/document/pdf";
import { usesHours } from "../calculations";
import { DEDUCTION_CATEGORIES } from "../constants";
import { formatCurrency, formatDate } from "../format";

export interface TemplateInput {
  data: PayStubData;
  calc: PayStubCalculations;
}

export const BOTTOM = 16;

export const employerDetails = ({ employer }: PayStubData): string =>
  [employer.address, employer.phone, employer.ein && `EIN: ${employer.ein}`]
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");

export const employeeDetails = ({ employee, settings }: PayStubData): string =>
  [
    employee.address,
    employee.employeeId && `Employee ID: ${employee.employeeId}`,
    settings.showSsnLast4 && employee.ssnLast4 && `SSN: ***-**-${employee.ssnLast4}`,
    employee.department && `Department: ${employee.department}`,
  ]
    .filter((line): line is string => Boolean(line && line.trim()))
    .join("\n");

export const periodRows = ({ payPeriod, settings }: PayStubData): [string, string][] => [
  ["Pay date", formatDate(payPeriod.payDate, settings.dateFormat)],
  ["Period start", formatDate(payPeriod.startDate, settings.dateFormat)],
  ["Period end", formatDate(payPeriod.endDate, settings.dateFormat)],
];

interface TableStyle {
  margin: number;
  size: number;
  padding: number;
  look: "plain" | "grid";
}

/** Earnings and deductions, each with its heading. Returns where they end. */
export async function drawTables(doc: jsPDF, { data }: TemplateInput, startY: number, style: TableStyle): Promise<number> {
  const { default: autoTable } = await import("jspdf-autotable");
  const { settings, earnings, deductions } = data;
  const accent = hexToRgb(settings.accentColor);
  const money = (amount: number) => formatCurrency(amount, settings.currency);
  const { margin, size, padding, look } = style;
  const border =
    look === "grid" ? { lineColor: [205, 205, 205] as [number, number, number], lineWidth: 0.2 } : {};
  const ytd = settings.showYtd;

  const table = (title: string, head: string[], body: string[][], y: number, leftColumns: number): number => {
    let top = y;
    if (top + lineHeight(size) * 6 > pageHeight(doc) - BOTTOM) {
      doc.addPage();
      top = margin + 4;
    }
    drawText(doc, title, margin, top, { size: size + 1, color: textAccent(accent), bold: true });
    const currentColumn = head.indexOf("Current");
    autoTable(doc, {
      startY: top + 2,
      margin: { left: margin, right: margin, top: margin, bottom: BOTTOM },
      head: [head],
      body,
      theme: "plain",
      rowPageBreak: "avoid",
      styles: { fontSize: size, cellPadding: padding, textColor: [50, 50, 50], ...border },
      headStyles: {
        fillColor: rgbArray(accent),
        textColor: rgbArray(readableOn(accent)),
        fontStyle: "bold",
        fontSize: size - 0.5,
      },
      alternateRowStyles: look === "plain" ? { fillColor: [248, 248, 250] } : {},
      columnStyles: Object.fromEntries(
        head.map((_, i) => [
          i,
          i === 0
            ? { cellWidth: "auto" as const }
            : i < leftColumns
              ? { cellWidth: size * 3.2 }
              : {
                  // Same widths in both tables, so the money columns line up.
                  cellWidth: i >= currentColumn ? size * 3.6 : size * 2.9,
                  halign: "right" as const,
                  fontStyle: i === currentColumn ? ("bold" as const) : ("normal" as const),
                },
        ]),
      ),
      didParseCell: (cell) => {
        if (cell.section === "head" && cell.column.index >= leftColumns) cell.cell.styles.halign = "right";
      },
    });
    return tableEnd(doc);
  };

  const withHours = earnings.some((entry) => usesHours(entry, settings.payType) && entry.hours > 0);
  let y = table(
    "Earnings",
    ["Description", ...(withHours ? ["Hours", "Rate"] : []), "Current", ...(ytd ? ["Year to date"] : [])],
    earnings.map((entry) => {
      const hours = usesHours(entry, settings.payType) && entry.hours > 0;
      return [
        entry.label || "Earning",
        ...(withHours ? [hours ? String(entry.hours) : "", hours ? money(entry.rate) : ""] : []),
        money(entry.currentAmount),
        ...(ytd ? [money(entry.ytdAmount)] : []),
      ];
    }),
    startY,
    1,
  );
  if (deductions.length > 0) {
    const sorted = DEDUCTION_CATEGORIES.flatMap(({ value, label }) =>
      deductions.filter((entry) => entry.category === value).map((entry) => ({ ...entry, group: label })),
    );
    y = table(
      "Taxes and deductions",
      ["Description", "Type", "Current", ...(ytd ? ["Year to date"] : [])],
      sorted.map((entry) => [
        entry.label || "Deduction",
        entry.group,
        money(entry.currentAmount),
        ...(ytd ? [money(entry.ytdAmount)] : []),
      ]),
      y + lineHeight(size) * 2,
      2,
    );
  }
  return y;
}

/** Gross to net, with the year to date beside it. Kept together on one page. */
export function drawSummary(
  doc: jsPDF,
  { data, calc }: TemplateInput,
  startY: number,
  { margin, size, bar }: { margin: number; size: number; bar: boolean },
): number {
  const { settings } = data;
  const accent = hexToRgb(settings.accentColor);
  const money = (amount: number) => formatCurrency(amount, settings.currency);
  const minus = (amount: number) => (amount ? `-${money(amount)}` : money(0));
  const step = lineHeight(size, 1.65);
  const rows: [string, string][] = [["Gross pay", money(calc.grossPay)]];
  if (calc.totalTaxes) rows.push(["Taxes", minus(calc.totalTaxes)]);
  if (calc.totalPreTaxDeductions) rows.push(["Pre-tax deductions", minus(calc.totalPreTaxDeductions)]);
  if (calc.totalPostTaxDeductions) rows.push(["After-tax deductions", minus(calc.totalPostTaxDeductions)]);
  const netSize = size + 3.5;
  const netHeight = lineHeight(netSize, 1.8);
  const height = (rows.length + 1) * step + netHeight + 6;

  let y = startY + 9;
  if (y + height > pageHeight(doc) - BOTTOM) {
    doc.addPage();
    y = margin + 5;
  }
  const right = pageWidth(doc) - margin;
  const width = (right - margin) * 0.48;
  const left = right - width;
  const inset = bar ? 3.5 : 0;
  const line = (x: number, end: number, at: number, label: string, value: string) => {
    drawText(doc, label, x, at, { size, color: SOFT });
    drawText(doc, value, end, at, { size, color: INK, align: "right" });
  };

  // Year to date on the left
  if (settings.showYtd) {
    const end = margin + (right - margin) * 0.42;
    drawText(doc, "Year to date", margin, y, { size: size + 0.5, color: textAccent(accent), bold: true });
    line(margin, end, y + step, "Gross pay", money(calc.ytdGrossPay));
    line(margin, end, y + step * 2, "Taxes and deductions", minus(calc.ytdTotalDeductions));
    line(margin, end, y + step * 3, "Net pay", money(calc.ytdNetPay));
  }

  drawText(doc, "This pay period", left + inset, y, { size: size + 0.5, color: textAccent(accent), bold: true });
  y += step;
  for (const [label, value] of rows) {
    line(left + inset, right - inset, y, label, value);
    y += step;
  }
  const color = bar ? readableOn(accent) : textAccent(accent);
  if (bar) {
    doc.setFillColor(accent.r, accent.g, accent.b);
    doc.roundedRect(left, y - 2.5, width, netHeight + 1, 1.5, 1.5, "F");
  } else {
    doc.setDrawColor(accent.r, accent.g, accent.b);
    doc.setLineWidth(0.5);
    doc.line(left, y - 2, right, y - 2);
  }
  const baseline = y - 2 + netHeight / 2 + netSize * 0.3528 * 0.36;
  drawText(doc, "Net pay", left + inset, baseline, { size: netSize, color, bold: true });
  drawText(doc, money(calc.netPay), right - inset, baseline, { size: netSize, color, bold: true, align: "right" });
  return y + netHeight;
}

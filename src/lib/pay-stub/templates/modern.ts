import type { jsPDF } from "jspdf";
import { BODY, drawImage, drawText, fitFontSize, hexToRgb, INK, measureText, pageWidth, readableOn, SOFT, textAccent, tint } from "@/lib/document/pdf";
import { drawSummary, drawTables, employeeDetails, employerDetails, periodRows, type TemplateInput } from "./shared";

export async function renderModernTemplate(doc: jsPDF, input: TemplateInput): Promise<void> {
  const { data } = input;
  const accent = hexToRgb(data.settings.accentColor);
  const onAccent = readableOn(accent);
  const heading = textAccent(accent);
  const width = pageWidth(doc);
  const margin = 16;

  doc.setFillColor(accent.r, accent.g, accent.b);
  doc.rect(0, 0, width, 24, "F");
  let nameX = margin;
  // Measure first, then draw again on a white plate so any logo stays readable.
  const probe = drawImage(doc, data.employer.logoUrl, margin + 1.5, 5.5, 34, 13);
  if (probe) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, 4, probe.width + 3, 16, 1.5, 1.5, "F");
    drawImage(doc, data.employer.logoUrl, margin + 1.5, 5.5 + (13 - probe.height) / 2, 34, 13);
    nameX = margin + probe.width + 8;
  }
  drawText(doc, "Pay stub", width - margin, 14.2, { size: 17, color: onAccent, bold: true, align: "right" });
  const room = width - margin - doc.getTextWidth("Pay stub") - 8 - nameX;
  const name = data.employer.companyName || "Employer";
  const nameSize = fitFontSize(doc, name, room, 13, 8);
  drawText(doc, name, nameX, 14, { size: nameSize, color: onAccent, bold: true });

  // Three cards: employer, employee and period
  const gap = 5;
  const card = (width - margin * 2 - gap * 2) / 3;
  const inner = card - 7;
  const employer = employerDetails(data);
  const employee = employeeDetails(data);
  const employeeName = data.employee.name || "Employee name";
  const nameHeight = measureText(doc, employeeName, inner, 9.5, true);
  const height =
    Math.max(
      measureText(doc, employer, inner, 8),
      nameHeight + measureText(doc, employee, inner, 8),
      periodRows(data).length * 4.4,
    ) + 12;
  const wash = tint(accent, 0.07);
  const y = 31;
  ["Employer", "Employee", "Pay period"].forEach((title, i) => {
    const x = margin + i * (card + gap);
    doc.setFillColor(wash.r, wash.g, wash.b);
    doc.roundedRect(x, y, card, height, 1.5, 1.5, "F");
    drawText(doc, title, x + 3.5, y + 5.5, { size: 8, color: heading, bold: true });
  });
  drawText(doc, employer, margin + 3.5, y + 10.5, { size: 8, color: BODY, width: inner });
  const employeeX = margin + card + gap + 3.5;
  const next = drawText(doc, employeeName, employeeX, y + 10.5, { size: 9.5, color: INK, bold: true, width: inner });
  drawText(doc, employee, employeeX, next, { size: 8, color: BODY, width: inner });
  const periodX = margin + (card + gap) * 2 + 3.5;
  periodRows(data).forEach(([label, value], i) => {
    drawText(doc, label, periodX, y + 10.5 + i * 4.4, { size: 8, color: SOFT });
    drawText(doc, value, periodX + inner, y + 10.5 + i * 4.4, { size: 8, color: INK, align: "right" });
  });

  const end = await drawTables(doc, input, y + height + 9, { margin, size: 8.5, padding: 2.4, look: "plain" });
  drawSummary(doc, input, end, { margin, size: 9, bar: true });
}

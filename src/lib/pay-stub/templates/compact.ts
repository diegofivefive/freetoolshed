import type { jsPDF } from "jspdf";
import { drawImage, drawText, hexToRgb, INK, pageWidth, SOFT, textAccent, tint } from "@/lib/document/pdf";
import { drawSummary, drawTables, employeeDetails, employerDetails, periodRows, type TemplateInput } from "./shared";

export async function renderCompactTemplate(doc: jsPDF, input: TemplateInput): Promise<void> {
  const { data } = input;
  const accent = hexToRgb(data.settings.accentColor);
  const heading = textAccent(accent);
  const margin = 14;
  const contentWidth = pageWidth(doc) - margin * 2;
  const half = contentWidth / 2 - 5;

  const logo = drawImage(doc, data.employer.logoUrl, margin, margin - 1, 22, 13);
  const nameX = logo ? margin + logo.width + 4 : margin;
  const nameWidth = half - (nameX - margin);
  let leftY = drawText(doc, data.employer.companyName || "Employer", nameX, margin + 3, { size: 11, color: heading, bold: true, width: nameWidth });
  leftY = drawText(doc, employerDetails(data), nameX, leftY - 0.5, { size: 7.5, color: SOFT, width: nameWidth });
  if (logo) leftY = Math.max(leftY, margin + logo.height + 3);

  const rightX = margin + half + 10;
  let rightY = drawText(doc, data.employee.name || "Employee name", rightX, margin + 3, { size: 11, color: INK, bold: true, width: half });
  rightY = drawText(doc, employeeDetails(data), rightX, rightY - 0.5, { size: 7.5, color: SOFT, width: half });

  let y = Math.max(leftY, rightY) + 1;
  const wash = tint(accent, 0.09);
  doc.setFillColor(wash.r, wash.g, wash.b);
  doc.roundedRect(margin, y, contentWidth, 7.5, 1, 1, "F");
  drawText(doc, "Pay stub", margin + 3, y + 5, { size: 8.5, color: heading, bold: true });
  const cell = (contentWidth - 30) / 3;
  periodRows(data).forEach(([label, value], i) => {
    const x = margin + 30 + i * cell;
    drawText(doc, `${label}:`, x, y + 4.9, { size: 7.5, color: SOFT });
    const offset = doc.getTextWidth(`${label}: `);
    drawText(doc, value, x + offset, y + 4.9, { size: 7.5, color: INK });
  });
  y += 14;

  y = await drawTables(doc, input, y, { margin, size: 7.2, padding: 1.5, look: "plain" });
  drawSummary(doc, input, y - 2, { margin, size: 7.8, bar: false });
}

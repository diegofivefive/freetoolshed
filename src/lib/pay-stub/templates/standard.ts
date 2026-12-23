import type { jsPDF } from "jspdf";
import { drawImage, drawText, hexToRgb, INK, pageWidth, SOFT, textAccent } from "@/lib/document/pdf";
import { drawSummary, drawTables, employeeDetails, employerDetails, periodRows, type TemplateInput } from "./shared";

export async function renderStandardTemplate(doc: jsPDF, input: TemplateInput): Promise<void> {
  const { data } = input;
  const accent = textAccent(hexToRgb(data.settings.accentColor));
  const margin = 18;
  const right = pageWidth(doc) - margin;
  const half = (right - margin) / 2 - 5;

  let y = margin;
  const logo = drawImage(doc, data.employer.logoUrl, margin, y - 4, 50, 22);
  if (logo) y += logo.height + 2;
  y = drawText(doc, data.employer.companyName || "Employer", margin, y + 1, { size: 14, color: accent, bold: true, width: half });
  y = drawText(doc, employerDetails(data), margin, y - 1, { size: 8.5, color: SOFT, width: half });

  let rightY = drawText(doc, "Pay stub", right, margin + 2, { size: 22, color: accent, bold: true, align: "right" }) - 1;
  for (const [label, value] of periodRows(data)) {
    drawText(doc, label, right - 38, rightY, { size: 8.5, color: SOFT, align: "right" });
    rightY = drawText(doc, value, right, rightY, { size: 8.5, color: INK, align: "right", spacing: 1.45 });
  }

  y = Math.max(y, rightY) + 2;
  doc.setDrawColor(205, 205, 205);
  doc.setLineWidth(0.3);
  doc.line(margin, y, right, y);
  y += 7;
  y = drawText(doc, "Employee", margin, y, { size: 8.5, color: accent, bold: true, spacing: 1.5 });
  y = drawText(doc, data.employee.name || "Employee name", margin, y, { size: 11, color: INK, bold: true, width: right - margin });
  y = drawText(doc, employeeDetails(data), margin, y, { size: 8.5, color: SOFT, width: right - margin });

  y = await drawTables(doc, input, y + 5, { margin, size: 8.5, padding: 2.4, look: "grid" });
  drawSummary(doc, input, y, { margin, size: 9, bar: false });
}

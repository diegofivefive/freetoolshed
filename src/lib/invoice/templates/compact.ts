import type { jsPDF } from "jspdf";
import { getDocumentType } from "../constants";
import { drawImage, drawText, hexToRgb, INK, pageWidth, SOFT, textAccent, tint } from "@/lib/document/pdf";
import {
  clientDetails,
  companyDetails,
  documentMeta,
  drawItems,
  drawNotes,
  drawStatusStamp,
  drawTotals,
  type TemplateInput,
} from "./shared";

export async function renderCompactTemplate(doc: jsPDF, input: TemplateInput): Promise<void> {
  const { data } = input;
  const { company, client, settings } = data;
  const type = getDocumentType(settings.documentType);
  const accent = hexToRgb(settings.accentColor);
  const accentText = textAccent(accent);
  const margin = 15;
  const contentWidth = pageWidth(doc) - margin * 2;
  const half = (contentWidth - 10) / 2;

  // Business beside client
  const logo = drawImage(doc, company.logoUrl, margin, margin - 1, 24, 14);
  const nameX = logo ? margin + logo.width + 4 : margin;
  let leftY = drawText(doc, company.name || "Your business", nameX, margin + 4, {
    size: 12,
    color: accentText,
    bold: true,
    width: half - (nameX - margin),
  });
  leftY = drawText(doc, companyDetails(data), nameX, leftY - 0.5, { size: 7.5, color: SOFT, width: half - (nameX - margin) });
  if (logo) leftY = Math.max(leftY, margin + logo.height + 3);

  const rightX = margin + half + 10;
  let rightY = drawText(doc, type.clientHeading, rightX, margin + 2, { size: 7.5, color: accentText, bold: true, spacing: 1.5 });
  rightY = drawText(doc, client.name || "Client name", rightX, rightY, { size: 9.5, color: INK, bold: true, width: half });
  rightY = drawText(doc, clientDetails(data), rightX, rightY, { size: 7.5, color: SOFT, width: half });

  // Details strip. Each value sits under its label.
  let y = Math.max(leftY, rightY) + 1;
  const meta: [string, string][] = documentMeta(data).map(([label, value]) => [
    label === "Number" ? `${type.label} number` : label,
    value,
  ]);
  const cell = contentWidth / meta.length;
  const wash = tint(accent, 0.09);
  doc.setFillColor(wash.r, wash.g, wash.b);
  doc.roundedRect(margin, y, contentWidth, 11.5, 1, 1, "F");
  meta.forEach(([label, value], i) => {
    const x = margin + 3 + i * cell;
    drawText(doc, label, x, y + 4.3, { size: 6.8, color: SOFT });
    drawText(doc, value, x, y + 8.8, { size: 8.5, color: INK, bold: true });
  });
  y += 15;

  y = await drawItems(doc, input, y, { margin, size: 7.5, padding: 1.8, look: "plain" });
  y = drawTotals(doc, input, y - 1, { margin, size: 8, width: 62, bar: false });
  drawNotes(doc, data, y - 2, margin, 7.5);
  drawStatusStamp(doc, data);
}

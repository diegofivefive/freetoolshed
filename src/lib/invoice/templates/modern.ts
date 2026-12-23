import type { jsPDF } from "jspdf";
import { getDocumentType } from "../constants";
import { drawImage, drawText, hexToRgb, INK, pageWidth, SOFT, textAccent } from "@/lib/document/pdf";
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

export async function renderModernTemplate(doc: jsPDF, input: TemplateInput): Promise<void> {
  const { data } = input;
  const { company, client, settings } = data;
  const type = getDocumentType(settings.documentType);
  const accentText = textAccent(hexToRgb(settings.accentColor));
  const margin = 18;
  const right = pageWidth(doc) - margin;
  const half = (right - margin) / 2 - 5;

  // Business on the left
  let y = margin;
  const logo = drawImage(doc, company.logoUrl, margin, y - 4, 55, 24);
  if (logo) y += logo.height + 3;
  y = drawText(doc, company.name || "Your business", margin, y + 1, { size: 14, color: accentText, bold: true, width: half });
  y = drawText(doc, companyDetails(data), margin, y - 1, { size: 9, color: SOFT, width: half });

  // Document type and details on the right
  let rightY = drawText(doc, type.label, right, margin + 3, { size: 25, color: accentText, bold: true, align: "right" }) - 2;
  for (const [label, value] of documentMeta(data)) {
    drawText(doc, label, right - 42, rightY, { size: 9, color: SOFT, align: "right" });
    rightY = drawText(doc, value, right, rightY, {
      size: 9,
      color: INK,
      bold: label === "Number",
      align: "right",
      width: 40,
      spacing: 1.45,
    });
  }

  y = Math.max(y, rightY) + 8;
  y = drawText(doc, type.clientHeading, margin, y, { size: 9, color: accentText, bold: true, spacing: 1.5 });
  y = drawText(doc, client.name || "Client name", margin, y, { size: 11, color: INK, bold: true, width: half });
  y = drawText(doc, clientDetails(data), margin, y, { size: 9, color: SOFT, width: half });

  y = await drawItems(doc, input, y + 4, { margin, size: 9, padding: 3, look: "plain" });
  y = drawTotals(doc, input, y, { margin, size: 9.5, width: 74, bar: false });
  drawNotes(doc, data, y, margin, 9);
  drawStatusStamp(doc, data);
}

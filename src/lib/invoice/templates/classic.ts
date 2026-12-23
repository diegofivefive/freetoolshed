import type { jsPDF } from "jspdf";
import { getDocumentType } from "../constants";
import {
  BODY,
  drawImage,
  drawText,
  fitFontSize,
  hexToRgb,
  INK,
  lineHeight,
  measureText,
  pageWidth,
  readableOn,
  textAccent,
} from "@/lib/document/pdf";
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

export async function renderClassicTemplate(doc: jsPDF, input: TemplateInput): Promise<void> {
  const { data } = input;
  const { company, client, settings } = data;
  const type = getDocumentType(settings.documentType);
  const accent = hexToRgb(settings.accentColor);
  const accentText = textAccent(accent);
  const onAccent = readableOn(accent);
  const width = pageWidth(doc);
  const margin = 20;
  const contentWidth = width - margin * 2;

  // Color band. The logo sits on a white plate so any logo stays readable.
  doc.setFillColor(accent.r, accent.g, accent.b);
  doc.rect(0, 0, width, 26, "F");
  let nameX = margin;
  if (company.logoUrl) {
    const plate = { x: margin, y: 5, h: 16 };
    const probe = drawImage(doc, company.logoUrl, plate.x + 1.5, plate.y + 1.5, 36, plate.h - 3);
    if (probe) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(plate.x, plate.y, probe.width + 3, plate.h, 1.5, 1.5, "F");
      drawImage(doc, company.logoUrl, plate.x + 1.5, plate.y + 1.5 + (plate.h - 3 - probe.height) / 2, 36, plate.h - 3);
      nameX = margin + probe.width + 8;
    }
  }
  drawText(doc, type.label, width - margin, 15.5, { size: 18, color: onAccent, bold: true, align: "right" });
  const nameWidth = width - margin - doc.getTextWidth(type.label) - 8 - nameX;
  const name = company.name || "Your business";
  const nameSize = fitFontSize(doc, name, nameWidth, 14, 8);
  drawText(doc, name, nameX, 15.2, { size: nameSize, color: onAccent, bold: true });

  // From and details, in two boxes of equal height
  let y = 35;
  const gap = 8;
  const boxWidth = (contentWidth - gap) / 2;
  const from = companyDetails(data);
  const meta = documentMeta(data);
  const labelWidth = 24;
  const metaHeights = meta.map(([, value]) => measureText(doc, value, boxWidth - labelWidth - 8, 8.5, false, 1.35));
  const boxHeight =
    Math.max(measureText(doc, from, boxWidth - 8, 8.5), metaHeights.reduce((a, b) => a + b, 0)) + 13;
  const box = (x: number, top: number, w: number, h: number, title: string) => {
    doc.setDrawColor(205, 205, 205);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, top, w, h, 1.5, 1.5, "S");
    drawText(doc, title, x + 4, top + 6, { size: 8.5, color: accentText, bold: true });
  };
  box(margin, y, boxWidth, boxHeight, "From");
  drawText(doc, from, margin + 4, y + 11, { size: 8.5, color: BODY, width: boxWidth - 8 });
  const detailsX = margin + boxWidth + gap;
  box(detailsX, y, boxWidth, boxHeight, `${type.label} details`);
  let metaY = y + 11;
  for (const [label, value] of meta) {
    drawText(doc, label, detailsX + 4, metaY, { size: 8.5, color: INK, bold: true });
    metaY = drawText(doc, value, detailsX + 4 + labelWidth, metaY, {
      size: 8.5,
      color: BODY,
      width: boxWidth - labelWidth - 8,
      spacing: 1.35,
    });
  }
  y += boxHeight + 6;

  // Client
  const billTo = clientDetails(data);
  const clientName = client.name || "Client name";
  const clientHeight =
    11 +
    measureText(doc, clientName, contentWidth - 8, 9.5, true) +
    (billTo ? measureText(doc, billTo, contentWidth - 8, 8.5) : 0) +
    0.5;
  box(margin, y, contentWidth, clientHeight, type.clientHeading);
  const nextY = drawText(doc, clientName, margin + 4, y + 11, { size: 9.5, color: INK, bold: true, width: contentWidth - 8 });
  drawText(doc, billTo, margin + 4, nextY, { size: 8.5, color: BODY, width: contentWidth - 8 });
  y += clientHeight + lineHeight(9);

  y = await drawItems(doc, input, y, { margin, size: 9, padding: 2.8, look: "grid" });
  y = drawTotals(doc, input, y, { margin, size: 9.5, width: 80, bar: true });
  drawNotes(doc, data, y, margin, 9);
  drawStatusStamp(doc, data);
}

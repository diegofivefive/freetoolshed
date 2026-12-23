import type { jsPDF } from "jspdf";
import { createPdf, drawPageNumbers } from "@/lib/document/pdf";
import { fileNamePart, toPdfData } from "@/lib/document/pdf-text";
import { calculatePayStub } from "./calculations";
import type { PayStubData } from "./types";

async function drawStub(doc: jsPDF, source: PayStubData): Promise<void> {
  const firstPage = doc.getNumberOfPages();
  const data = toPdfData(source);
  const input = { data, calc: calculatePayStub(data.earnings, data.deductions) };
  switch (data.settings.template) {
    case "standard":
      await (await import("./templates/standard")).renderStandardTemplate(doc, input);
      break;
    case "modern":
      await (await import("./templates/modern")).renderModernTemplate(doc, input);
      break;
    case "compact":
      await (await import("./templates/compact")).renderCompactTemplate(doc, input);
      break;
  }
  drawPageNumbers(doc, data.employee.name, firstPage);
  doc.setPage(doc.getNumberOfPages());
}

/** Build the PDF. The live preview, the download and printing all use this. */
export async function renderPayStubPdf(data: PayStubData): Promise<jsPDF> {
  const doc = await createPdf(data.settings.paperSize, `Pay stub ${data.payPeriod.payDate}`.trim());
  await drawStub(doc, data);
  return doc;
}

/** Several stubs in one file, each starting on its own page. */
export async function renderPayStubsPdf(stubs: PayStubData[]): Promise<jsPDF> {
  const doc = await createPdf(stubs[0].settings.paperSize, "Pay stubs");
  for (const [i, stub] of stubs.entries()) {
    if (i > 0) doc.addPage(stub.settings.paperSize);
    await drawStub(doc, stub);
  }
  return doc;
}

export function payStubFileName({ employee, payPeriod }: PayStubData): string {
  return `${["Pay-stub", fileNamePart(employee.name), payPeriod.payDate].filter(Boolean).join("-")}.pdf`;
}

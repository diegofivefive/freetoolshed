import type { jsPDF } from "jspdf";
import { createPdf, drawPageNumbers } from "@/lib/document/pdf";
import { fileNamePart, toPdfData, toPdfText } from "@/lib/document/pdf-text";
import { buildOutline } from "./outline";
import type { ResumeData } from "./types";

/** Build the PDF. The live preview, the download and printing all use this. */
export async function renderResumePdf(data: ResumeData): Promise<jsPDF> {
  const { settings, personalInfo } = data;
  const { TEMPLATES } = await import("./templates");
  const outline = toPdfData(buildOutline(data));
  const doc = await createPdf(settings.paperSize, [outline.name, "Resume"].filter(Boolean).join(" - "));
  if (outline.name) doc.setProperties({ author: outline.name });
  TEMPLATES[settings.template](doc, { outline, settings, photo: personalInfo.photoUrl });
  drawPageNumbers(doc, toPdfText(outline.name));
  return doc;
}

export function resumeFileName({ personalInfo }: ResumeData, extension: "pdf" | "docx" | "txt" | "json" = "pdf"): string {
  return `${[fileNamePart(personalInfo.name), "Resume"].filter(Boolean).join("-")}.${extension}`;
}

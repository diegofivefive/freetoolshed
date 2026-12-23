import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  type PDFPage,
} from "pdf-lib";
import { PdfError } from "./errors";
import { boxFromCorners, type PageBox } from "./geometry";

/** Opening and saving PDFs for editing with pdf-lib. */

export async function loadDocument(data: ArrayBuffer | Uint8Array, name: string): Promise<PDFDocument> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(data, { updateMetadata: false, parseSpeed: 1500 });
    doc.getPages();
  } catch (error) {
    // pdf-lib's error classes lose their type when compiled, so instanceof doesn't work.
    if (error instanceof Error && /is encrypted/i.test(error.message)) throw new PdfError("restricted", name);
    throw new PdfError("damaged", name);
  }
  return doc;
}

export async function openForEditing(file: File): Promise<PDFDocument> {
  return loadDocument(await file.arrayBuffer(), file.name);
}

function corners(array: PDFArray | undefined): number[] | null {
  if (!array || array.size() < 4) return null;
  const values = [0, 1, 2, 3].map((i) => {
    const n = array.lookup(i);
    return n instanceof PDFNumber ? n.asNumber() : NaN;
  });
  return values.every(Number.isFinite) ? values : null;
}

/** The visible box and rotation of a page. */
export function getPageBox(page: PDFPage): PageBox {
  let media: number[] | null = null;
  let crop: number[] | null = null;
  try {
    media = corners(page.node.MediaBox());
  } catch {
    // Missing or malformed: viewers fall back to Letter.
  }
  try {
    crop = corners(page.node.CropBox());
  } catch {
    // An unreadable crop box is ignored.
  }
  return boxFromCorners(media ?? [0, 0, 612, 792], crop, page.getRotation().angle);
}

function isSigned(doc: PDFDocument): boolean {
  try {
    const form = doc.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
    const flags = form?.lookupMaybe(PDFName.of("SigFlags"), PDFNumber);
    return flags !== undefined && (flags.asNumber() & 1) === 1;
  } catch {
    return false;
  }
}

export async function inspectForEditing(file: File): Promise<{ boxes: PageBox[]; signed: boolean }> {
  const doc = await openForEditing(file);
  return { boxes: doc.getPages().map(getPageBox), signed: isSigned(doc) };
}

export function saveDocument(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
    objectsPerTick: 500,
  });
}

export function pdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}

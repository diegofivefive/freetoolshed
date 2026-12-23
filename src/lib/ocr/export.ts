import type { PDFDocument } from "pdf-lib";
import { getPageBox, openForEditing, pdfBlob, saveDocument } from "@/lib/pdf/document";
import { displaySize, normalizeTurn, placeRect } from "@/lib/pdf/geometry";

/** Longest side of a page made from a picture: A4 height in points. */
const PICTURE_PAGE_SIDE = 842;

const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;

export async function makeDocx(texts: string[]): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun } = await import("docx");
  const children = texts.flatMap((text, page) =>
    text
      .trim()
      .split(/\n{2,}/)
      .map((paragraph, i) => {
        const rightToLeft = RIGHT_TO_LEFT.test(paragraph);
        return new Paragraph({
          pageBreakBefore: page > 0 && i === 0,
          bidirectional: rightToLeft,
          spacing: { after: 160 },
          children: paragraph
            .split("\n")
            .map((line, n) => new TextRun({ text: line, break: n > 0 ? 1 : 0, size: 22, rightToLeft })),
        });
      }),
  );
  return Packer.toBlob(new Document({ sections: [{ children }] }));
}

export interface PdfPageInput {
  /** The PDF this page comes from; undefined for pictures. */
  original?: { file: File; number: number };
  turns: number;
  /** Picture of the page, used when there is no original page to keep. */
  picture: () => Promise<Blob>;
  /** Single page holding only invisible text, from the reader. */
  textPdf: Uint8Array | null;
}

/** The original pages with an invisible, searchable text layer. */
export async function makeSearchablePdf(pages: PdfPageInput[]): Promise<Blob> {
  const { PDFDocument, degrees } = await import("pdf-lib");
  const out = await PDFDocument.create();
  const originals = new Map<File, PDFDocument | null>();

  for (const input of pages) {
    let source: PDFDocument | null = null;
    if (input.original) {
      const { file } = input.original;
      if (!originals.has(file)) {
        // Locked or odd files can't be copied; their pages are added as pictures.
        originals.set(file, await openForEditing(file).catch(() => null));
      }
      source = originals.get(file) ?? null;
    }

    let page;
    if (source && input.original) {
      [page] = await out.copyPages(source, [input.original.number - 1]);
      out.addPage(page);
      page.setRotation(degrees(normalizeTurn(page.getRotation().angle + input.turns * 90)));
    } else {
      const blob = await input.picture();
      const bytes = await blob.arrayBuffer();
      const image = blob.type === "image/jpeg" ? await out.embedJpg(bytes) : await out.embedPng(bytes);
      const scale = PICTURE_PAGE_SIDE / Math.max(image.width, image.height);
      page = out.addPage([image.width * scale, image.height * scale]);
      page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    }

    if (input.textPdf) {
      const [layer] = await out.embedPdf(input.textPdf);
      const box = getPageBox(page);
      const place = placeRect(box, { x: 0, y: 0, ...displaySize(box) });
      page.drawPage(layer, {
        x: place.x,
        y: place.y,
        width: place.width,
        height: place.height,
        rotate: degrees(place.angle),
      });
    }
  }
  return pdfBlob(await saveDocument(out));
}

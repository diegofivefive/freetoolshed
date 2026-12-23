import type { IParagraphOptions, ParagraphChild } from "docx";
import { hexToRgb, textAccent } from "@/lib/document/pdf";
import { FONT_SIZE_OPTIONS, MARGIN_OPTIONS } from "./constants";
import { buildOutline } from "./outline";
import type { RichSegment } from "./rich-text";
import type { ResumeData } from "./types";

const FONTS = { helvetica: "Arial", times: "Times New Roman", courier: "Courier New" };

/** Twentieths of a point, the unit Word uses. */
const PAPER = { letter: { width: 12240, height: 15840 }, a4: { width: 11906, height: 16838 } };

const toHex = (hex: string): string => {
  const { r, g, b } = textAccent(hexToRgb(hex));
  return [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
};

/** A plain one-column Word document with the same content, whatever the PDF template. */
export async function resumeToDocx(data: ResumeData): Promise<Blob> {
  const { AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, TabStopType, TextRun } =
    await import("docx");
  const { settings } = data;
  const outline = buildOutline(data);
  const accent = settings.template === "minimal" ? "1e1e1e" : toHex(settings.accentColor);
  const sizes = FONT_SIZE_OPTIONS.find((option) => option.value === settings.fontSize) ?? FONT_SIZE_OPTIONS[1];
  const paper = PAPER[settings.paperSize];
  const margin = Math.round(1020 * (MARGIN_OPTIONS.find((option) => option.value === settings.marginSize)?.scale ?? 1));
  const soft = "646464";

  const rich = (segments: RichSegment[]): ParagraphChild[] =>
    segments.map(({ text, bold, italic, link }) =>
      link
        ? new ExternalHyperlink({ link, children: [new TextRun({ text, bold, italics: italic, underline: {} })] })
        : new TextRun({ text, bold, italics: italic }),
    );

  const para = (options: IParagraphOptions) => new Paragraph({ style: "Normal", ...options });

  const children: InstanceType<typeof Paragraph>[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(outline.name)] }),
  ];
  if (outline.title) children.push(para({ children: [new TextRun({ text: outline.title, size: sizes.headingPt * 2 - 2, color: soft })] }));
  if (outline.contacts.length > 0) {
    children.push(
      para({
        spacing: { before: 60 },
        children: outline.contacts.flatMap(({ text, url }, i) => [
          ...(i > 0 ? [new TextRun({ text: "  |  ", color: soft })] : []),
          url
            ? new ExternalHyperlink({ link: url, children: [new TextRun({ text, color: soft })] })
            : new TextRun({ text, color: soft }),
        ]),
      }),
    );
  }

  for (const block of outline.blocks) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(block.label)] }));
    if (block.kind === "text") {
      for (const line of block.paragraphs) children.push(para({ children: rich(line) }));
    } else if (block.kind === "list") {
      children.push(para({ text: block.items.map(({ name, level }) => (level ? `${name} (${level})` : name)).join(", ") }));
    } else {
      block.entries.forEach((entry, i) => {
        children.push(
          para({
            keepNext: Boolean(entry.detail || entry.bullets.length || entry.paragraphs.length),
            spacing: { before: i > 0 ? 140 : 0 },
            tabStops: [{ type: TabStopType.RIGHT, position: paper.width - margin * 2 }],
            children: [
              new TextRun({ text: entry.title, bold: true }),
              ...(entry.aside ? [new TextRun({ text: `\t${entry.aside}`, color: soft })] : []),
            ],
          }),
        );
        if (entry.detail) children.push(para({ children: [new TextRun({ text: entry.detail, color: soft })] }));
        if (entry.link) {
          children.push(
            para({ children: rich([{ text: entry.link.text, bold: false, italic: false, link: entry.link.url }]) }),
          );
        }
        for (const line of entry.paragraphs) children.push(para({ children: rich(line) }));
        for (const line of entry.bullets) {
          children.push(new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: rich(line) }));
        }
      });
    }
  }

  const font = FONTS[settings.fontFamily];
  const document = new Document({
    title: `${outline.name} - Resume`,
    creator: outline.name,
    styles: {
      // Some viewers ignore the document defaults, so the body style says it too.
      paragraphStyles: [{ id: "Normal", name: "Normal", quickFormat: true, run: { font, size: sizes.bodyPt * 2 } }],
      default: {
        document: { run: { font, size: sizes.bodyPt * 2 } },
        title: { run: { font, size: (sizes.headingPt + 8) * 2, bold: true, color: accent }, paragraph: { spacing: { after: 40 } } },
        heading1: {
          run: { font, size: sizes.headingPt * 2 - 4, bold: true, color: accent },
          paragraph: {
            spacing: { before: 240, after: 80 },
            keepNext: true,
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 2, color: accent } },
          },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 360, hanging: 240 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: { page: { size: paper, margin: { top: margin, bottom: margin, left: margin, right: margin } } },
        children,
      },
    ],
  });
  return Packer.toBlob(document);
}

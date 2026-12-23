import type { jsPDF } from "jspdf";
import {
  BODY,
  fitFontSize,
  hexToRgb,
  INK,
  lineHeight,
  pageHeight,
  pageWidth,
  SOFT,
  textAccent,
  tint,
  type Rgb,
} from "@/lib/document/pdf";
import { FONT_SIZE_OPTIONS, LINE_SPACING_OPTIONS, MARGIN_OPTIONS, SECTION_SPACING_OPTIONS } from "../constants";
import type { Contact, OutlineBlock, OutlineEntry, ResumeOutline } from "../outline";
import type { RichSegment } from "../rich-text";
import type { ResumeSettings } from "../types";

/** Room at the foot of the page for "Page 1 of 2". */
const FOOTER = 14;

export interface TemplateInput {
  outline: ResumeOutline;
  settings: ResumeSettings;
  photo: string | null;
}

export interface Look {
  doc: jsPDF;
  font: string;
  /** Body and heading size in points. */
  body: number;
  heading: number;
  line: number;
  sectionGap: number;
  marginScale: number;
  accent: Rgb;
  accentText: Rgb;
  /** Move down as usual but draw nothing, to learn a height. */
  measureOnly?: boolean;
}

const scaleOf = <T extends string>(options: readonly { value: T; scale: number }[], value: T) =>
  options.find((option) => option.value === value)?.scale ?? 1;

export function createLook(doc: jsPDF, settings: ResumeSettings): Look {
  const size = FONT_SIZE_OPTIONS.find((option) => option.value === settings.fontSize) ?? FONT_SIZE_OPTIONS[1];
  const accent = hexToRgb(settings.accentColor);
  return {
    doc,
    font: settings.fontFamily,
    body: size.bodyPt,
    heading: size.headingPt,
    line: 1.24 * scaleOf(LINE_SPACING_OPTIONS, settings.lineSpacing),
    sectionGap: 5 * scaleOf(SECTION_SPACING_OPTIONS, settings.sectionSpacing),
    marginScale: scaleOf(MARGIN_OPTIONS, settings.marginSize),
    accent,
    accentText: textAccent(accent),
  };
}

export interface Colors {
  title: Rgb;
  body: Rgb;
  soft: Rgb;
}

const ON_WHITE: Colors = { title: INK, body: BODY, soft: SOFT };

interface TextStyle {
  size: number;
  color: Rgb;
  bold?: boolean;
  align?: "left" | "center" | "right";
}

interface Run {
  text: string;
  bold: boolean;
  italic: boolean;
  link: string | null;
}

/**
 * A column of text that carries on to the next page when it is full. Positions
 * are the top of the next line, not its baseline.
 */
export class Flow {
  y: number;
  page: number;
  /** Where the column starts on pages after the first. */
  readonly top: number;
  readonly bottom: number;

  constructor(
    readonly look: Look,
    readonly x: number,
    public width: number,
    y: number,
    margin: number,
    private readonly paintPage?: () => void,
    readonly colors: Colors = ON_WHITE,
  ) {
    this.y = y;
    this.top = margin;
    this.bottom = pageHeight(look.doc) - Math.max(margin, FOOTER);
    this.page = look.doc.getCurrentPageInfo().pageNumber;
  }

  /** Move to the next page unless this much height is left. */
  room(height: number): void {
    const { doc } = this.look;
    doc.setPage(this.page);
    if (this.y + height <= this.bottom || this.y <= this.top) return;
    this.page += 1;
    if (this.page > doc.getNumberOfPages()) {
      doc.addPage();
      this.paintPage?.();
    }
    doc.setPage(this.page);
    this.y = this.top;
  }

  private apply({ bold, italic }: { bold?: boolean; italic?: boolean }, size: number, color: Rgb): void {
    const { doc, font } = this.look;
    doc.setFont(font, bold ? (italic ? "bolditalic" : "bold") : italic ? "italic" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color.r, color.g, color.b);
  }

  height = (size: number): number => lineHeight(size, this.look.line);

  /** Wrap mixed bold, italic and linked text, measuring every piece in its own style. */
  private wrap(segments: RichSegment[], width: number, size: number, bold: boolean): Run[][] {
    const { doc } = this.look;
    const measure = (run: Run) => {
      this.apply(run, size, INK);
      return doc.getTextWidth(run.text);
    };
    const lines: Run[][] = [[]];
    let used = 0;
    const place = (run: Run, w: number) => {
      const line = lines[lines.length - 1];
      const last = line.at(-1);
      if (last && last.bold === run.bold && last.italic === run.italic && last.link === run.link) last.text += run.text;
      else line.push({ ...run });
      used += w;
    };
    const newLine = () => {
      const last = lines[lines.length - 1].at(-1);
      if (last) last.text = last.text.trimEnd();
      lines.push([]);
      used = 0;
    };

    // A word can be made of several runs, as in <b>pre</b>fix.
    const words: Run[][] = [];
    let open = false;
    for (const segment of segments) {
      for (const part of segment.text.split(/(\s+)/)) {
        if (!part) continue;
        const run = { text: part, bold: bold || segment.bold, italic: segment.italic, link: segment.link };
        if (!part.trim()) {
          words.push([run]);
          open = false;
        } else if (open) words[words.length - 1].push(run);
        else {
          words.push([run]);
          open = true;
        }
      }
    }

    for (const word of words) {
      const total = word.reduce((sum, run) => sum + measure(run), 0);
      if (!word[0].text.trim()) {
        if (used > 0 && used + total <= width) place(word[0], total);
        continue;
      }
      if (used > 0 && used + total > width) newLine();
      for (const run of word) {
        const w = measure(run);
        if (used + w <= width) {
          place(run, w);
          continue;
        }
        // Longer than a whole line, such as a web address: split it.
        for (const char of run.text) {
          const piece = { ...run, text: char };
          const charWidth = measure(piece);
          if (used > 0 && used + charWidth > width) newLine();
          place(piece, charWidth);
        }
      }
    }
    return lines.filter((line) => line.length > 0);
  }

  /** Draw rich text. `mark` is a bullet hung to the left of the first line. */
  rich(segments: RichSegment[], style: TextStyle, indent = 0, mark = ""): void {
    const { doc } = this.look;
    const { size, color, bold = false, align = "left" } = style;
    const step = this.height(size);
    const lines = this.wrap(segments, this.width - indent, size, bold);
    // Don't leave one line of a short paragraph on its own page.
    if (lines.length <= 3) this.room(step * lines.length);
    lines.forEach((line, i) => {
      this.room(step);
      if (this.look.measureOnly) {
        this.y += step;
        return;
      }
      const baseline = this.y + size * 0.3528 * 0.95;
      const widths = line.map((run) => {
        this.apply(run, size, color);
        return doc.getTextWidth(run.text);
      });
      const total = widths.reduce((a, b) => a + b, 0);
      const free = this.width - indent - total;
      let x = this.x + indent + (align === "right" ? free : align === "center" ? free / 2 : 0);
      if (mark && i === 0) {
        this.apply({}, size, color);
        doc.text(mark, x - 3.2, baseline);
      }
      line.forEach((run, j) => {
        this.apply(run, size, color);
        doc.text(run.text, x, baseline);
        if (run.link) {
          doc.link(x, this.y, widths[j], step, { url: run.link });
          doc.setDrawColor(color.r, color.g, color.b);
          doc.setLineWidth(0.15);
          doc.line(x, baseline + 0.6, x + widths[j], baseline + 0.6);
        }
        x += widths[j];
      });
      this.y += step;
    });
  }

  text(text: string, style: TextStyle): void {
    if (text) this.rich([{ text, bold: false, italic: false, link: null }], style);
  }

  /** The name, made smaller until it fits on one line where possible. */
  name(text: string, size: number, color: Rgb, align: TextStyle["align"] = "left", bold = true): void {
    const { doc, font } = this.look;
    const fitted = fitFontSize(doc, text, this.width, size, size * 0.6, font, bold ? "bold" : "normal");
    this.text(text, { size: fitted, color, bold, align });
  }

  /** Contact details on as few lines as fit, never split inside one. */
  contactLine(contacts: Contact[], separator: string, style: TextStyle): void {
    const { doc } = this.look;
    let line: Contact[] = [];
    const flush = () => {
      if (line.length === 0) return;
      this.rich(
        line.flatMap((contact, i) => [
          ...(i > 0 ? [{ text: separator, bold: false, italic: false, link: null }] : []),
          { text: contact.text, bold: false, italic: false, link: null },
        ]),
        style,
      );
      line = [];
    };
    for (const contact of contacts) {
      this.apply(style, style.size, style.color);
      const next = [...line, contact].map((entry) => entry.text).join(separator);
      if (line.length > 0 && doc.getTextWidth(next) > this.width) flush();
      line.push(contact);
    }
    flush();
  }

  contactStack(contacts: Contact[], style: TextStyle, gap = 0): void {
    for (const contact of contacts) {
      this.text(contact.text, style);
      this.y += gap;
    }
  }

  // ── Sections ───────────────────────────────────────────────

  entry(item: OutlineEntry): void {
    const { doc, body } = this.look;
    const { title, body: text, soft } = this.colors;
    const step = this.height(body);
    // Keep the heading lines together with the first line of what follows.
    this.room(step * (1 + (item.detail ? 1 : 0) + (item.link ? 1 : 0) + (item.bullets.length + item.paragraphs.length > 0 ? 1 : 0)));

    this.apply({}, body - 0.5, soft);
    const asideWidth = item.aside ? doc.getTextWidth(item.aside) + 4 : 0;
    const beside = this.width - asideWidth > this.width * 0.5;
    const top = this.y;
    if (item.title) {
      const full = this.width;
      if (beside) this.width -= asideWidth;
      this.text(item.title, { size: body, color: title, bold: true });
      this.width = full;
    } else if (item.aside && beside) this.y += step;
    if (item.aside && beside) {
      // After the title, so that copied text reads in order.
      this.apply({}, body - 0.5, soft);
      doc.text(item.aside, this.x + this.width, top + body * 0.3528 * 0.95, { align: "right" });
    }
    if (item.aside && !beside) this.text(item.aside, { size: body - 0.5, color: soft });
    this.text(item.detail, { size: body, color: soft });
    if (item.link) {
      this.rich([{ text: item.link.text, bold: false, italic: false, link: item.link.url }], { size: body - 0.5, color: soft });
    }
    for (const line of item.paragraphs) this.rich(line, { size: body, color: text });
    if (item.bullets.length > 0) this.y += 0.5;
    for (const line of item.bullets) this.rich(line, { size: body, color: text }, 4.4, "•");
  }

  /** The body of a section. `stacked` puts each skill on its own line. */
  block(block: OutlineBlock, stacked = false): void {
    const { body } = this.look;
    const style = { size: body, color: this.colors.body };
    if (block.kind === "text") {
      for (const line of block.paragraphs) this.rich(line, style);
    } else if (block.kind === "entries") {
      block.entries.forEach((item, i) => {
        if (i > 0) this.y += body * 0.22;
        this.entry(item);
      });
    } else {
      const names = block.items.map(({ name, level }) => (level ? `${name} (${level})` : name));
      if (stacked) for (const name of names) this.text(name, style);
      else {
        this.contactLine(
          names.map((text) => ({ text, url: null })),
          "  •  ",
          style,
        );
      }
    }
  }

  /** Height to keep free so a heading never ends a page alone. */
  keep(headingSize: number): number {
    return this.height(headingSize) + this.height(this.look.body) * 3 + 2;
  }

  // ── Shapes ─────────────────────────────────────────────────

  rule(color: Rgb, weight: number, x = this.x, width = this.width, y = this.y): void {
    const { doc } = this.look;
    doc.setDrawColor(color.r, color.g, color.b);
    doc.setLineWidth(weight);
    doc.line(x, y, x + width, y);
  }
}

export const fillRect = (doc: jsPDF, color: Rgb, x: number, y: number, w: number, h: number): void => {
  doc.setFillColor(color.r, color.g, color.b);
  doc.rect(x, y, w, h, "F");
};

export const pageSize = (doc: jsPDF) => ({ width: pageWidth(doc), height: pageHeight(doc) });

export const pale = (color: Rgb): Rgb => tint(color, 0.35);

/** A round photo, cropped to fill the circle. False if the picture can't be read. */
export function drawPhoto(doc: jsPDF, photo: string | null, x: number, y: number, size: number): boolean {
  if (!photo) return false;
  try {
    const props = doc.getImageProperties(photo);
    const scale = size / Math.min(props.width, props.height);
    const w = props.width * scale;
    const h = props.height * scale;
    doc.saveGraphicsState();
    doc.circle(x + size / 2, y + size / 2, size / 2, null);
    doc.clip();
    doc.discardPath();
    try {
      doc.addImage(photo, props.fileType, x - (w - size) / 2, y - (h - size) / 2, w, h);
    } finally {
      doc.restoreGraphicsState();
    }
    return true;
  } catch {
    return false;
  }
}

import type { jsPDF } from "jspdf";
import { INK, readableOn, rgbArray, SOFT, type Rgb } from "@/lib/document/pdf";
import type { OutlineBlock } from "../outline";
import type { ResumeTemplateName, SectionType } from "../types";
import { createLook, drawPhoto, fillRect, Flow, pageSize, pale, type Look, type TemplateInput } from "./flow";

type Template = (doc: jsPDF, input: TemplateInput) => void;

const RULE_GRAY: Rgb = { r: 200, g: 200, b: 200 };
const nameOf = (input: TemplateInput) => input.outline.name || "Your Name";

/** One full-width column inside the page margins. */
function column(look: Look, margin: number, y?: number): Flow {
  const m = margin * look.marginScale;
  return new Flow(look, m, pageSize(look.doc).width - m * 2, y ?? m, m);
}

/** Heading in capitals with an optional line below. */
function heading(flow: Flow, label: string, size: number, color: Rgb, rule?: { color: Rgb; weight: number }): void {
  flow.room(flow.keep(size));
  flow.text(label.toUpperCase(), { size, color, bold: true });
  if (rule) flow.rule(rule.color, rule.weight, flow.x, flow.width, flow.y + 0.2);
  flow.y += rule ? 1.6 : 0.8;
}

function sections(flow: Flow, blocks: OutlineBlock[], drawHeading: (label: string) => void, stacked = false): void {
  blocks.forEach((block, i) => {
    if (i > 0) flow.y += flow.look.sectionGap;
    drawHeading(block.label);
    flow.block(block, stacked);
  });
}

/** Name and title on the left, contact details on the right. */
function splitHeader(flow: Flow, input: TemplateInput, nameSize: number, nameColor: Rgb, titleColor: Rgb): void {
  const { look } = flow;
  const { contacts, title } = input.outline;
  const rightWidth = contacts.length > 0 ? flow.width * 0.38 : 0;
  const right = new Flow(look, flow.x + flow.width - rightWidth, rightWidth, flow.y, flow.top);
  right.contactStack(contacts, { size: look.body - 1, color: SOFT, align: "right" });
  const left = new Flow(look, flow.x, flow.width - rightWidth - (rightWidth ? 5 : 0), flow.y, flow.top);
  left.name(nameOf(input), nameSize, nameColor);
  left.text(title, { size: look.heading - 2, color: titleColor });
  flow.y = Math.max(left.y, right.y);
}

const professional: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const flow = column(look, 18);
  splitHeader(flow, input, look.heading + 8, look.accentText, SOFT);
  flow.y += 2.5;
  fillRect(doc, look.accent, flow.x, flow.y, flow.width, 1.2);
  flow.y += 5;
  sections(flow, input.outline.blocks, (label) =>
    heading(flow, label, look.heading - 2, look.accentText, { color: look.accent, weight: 0.3 }),
  );
};

const compact: Template = (doc, input) => {
  const base = createLook(doc, input.settings);
  const look = { ...base, body: base.body - 1, heading: base.heading - 2, sectionGap: base.sectionGap * 0.6 };
  const flow = column(look, 12);
  splitHeader(flow, input, look.heading + 6, look.accentText, SOFT);
  flow.y += 1.2;
  flow.rule(look.accent, 0.4);
  flow.y += 2.5;
  sections(flow, input.outline.blocks, (label) =>
    heading(flow, label, look.heading - 1, look.accentText, { color: RULE_GRAY, weight: 0.2 }),
  );
};

const classic: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const flow = column(look, 20);
  flow.name(nameOf(input), look.heading + 8, INK, "center");
  flow.text(input.outline.title, { size: look.heading - 1, color: SOFT, align: "center" });
  flow.y += 1.2;
  flow.contactLine(input.outline.contacts, "  |  ", { size: look.body - 1, color: SOFT, align: "center" });
  flow.y += 2;
  flow.rule(INK, 0.4);
  flow.y += 4;
  sections(flow, input.outline.blocks, (label) =>
    heading(flow, label, look.heading - 2, INK, { color: RULE_GRAY, weight: 0.2 }),
  );
};

const minimal: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const flow = column(look, 22);
  flow.name(nameOf(input), look.heading + 6, INK, "left", false);
  flow.text(input.outline.title, { size: look.body + 1, color: SOFT });
  flow.contactLine(input.outline.contacts, "   ", { size: look.body - 1, color: SOFT });
  flow.y += 6;
  look.sectionGap *= 1.2;
  sections(flow, input.outline.blocks, (label) => heading(flow, label, look.body - 0.5, SOFT));
};

const bold: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const flow = column(look, 18);
  flow.name(nameOf(input).toUpperCase(), look.heading + 14, INK);
  flow.y += 1.5;
  fillRect(doc, look.accent, flow.x, flow.y, flow.width, 3);
  flow.y += 5.5;
  flow.text(input.outline.title.toUpperCase(), { size: look.heading, color: SOFT, bold: true });
  flow.contactLine(input.outline.contacts, "  |  ", { size: look.body - 1, color: SOFT });
  flow.y += 5;
  sections(flow, input.outline.blocks, (label) => {
    const size = look.heading;
    flow.room(flow.keep(size));
    fillRect(doc, look.accent, flow.x, flow.y + 0.3, 2.4, flow.height(size) - 0.6);
    const inner = new Flow(look, flow.x + 5, flow.width - 5, flow.y, flow.top);
    inner.text(label.toUpperCase(), { size, color: INK, bold: true });
    flow.room(0);
    flow.y = inner.y;
    flow.rule(RULE_GRAY, 0.2, flow.x, flow.width, flow.y + 0.4);
    flow.y += 2;
  });
};

const elegant: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const flow = column(look, 24);
  const double = () => {
    flow.rule(look.accent, 0.5);
    flow.rule(look.accent, 0.15, flow.x, flow.width, flow.y + 1.1);
  };
  double();
  flow.y += 4.5;
  flow.name(nameOf(input), look.heading + 8, INK, "center");
  flow.text(input.outline.title, { size: look.heading - 2, color: look.accentText, align: "center" });
  flow.y += 1.2;
  flow.contactLine(input.outline.contacts, "  ·  ", { size: look.body - 1, color: SOFT, align: "center" });
  flow.y += 2.5;
  double();
  flow.y += 6;
  sections(flow, input.outline.blocks, (label) => {
    const size = look.heading - 2;
    const text = label.toUpperCase();
    flow.room(flow.keep(size));
    doc.setFont(look.font, "bold");
    doc.setFontSize(size);
    const side = (flow.width - doc.getTextWidth(text)) / 2 - 4;
    if (side > 4) {
      const middle = flow.y + size * 0.3528 * 0.62;
      flow.rule(pale(look.accent), 0.3, flow.x, side, middle);
      flow.rule(pale(look.accent), 0.3, flow.x + flow.width - side, side, middle);
    }
    flow.text(text, { size, color: look.accentText, bold: true, align: "center" });
    flow.y += 1;
  });
};

const executive: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const page = pageSize(doc);
  const on = readableOn(look.accent);
  const draw = (measureOnly: boolean) => {
    const banner = column({ ...look, measureOnly }, 18, 11);
    banner.name(nameOf(input), look.heading + 10, on);
    banner.text(input.outline.title, { size: look.heading - 1, color: on });
    banner.y += 2;
    banner.contactLine(input.outline.contacts, "  |  ", { size: look.body - 1, color: on });
    return banner.y + 7;
  };
  const height = draw(true);
  fillRect(doc, look.accent, 0, 0, page.width, height);
  draw(false);
  const flow = column(look, 18, height + 7);
  sections(flow, input.outline.blocks, (label) =>
    heading(flow, label, look.heading - 2, look.accentText, { color: look.accent, weight: 0.3 }),
  );
};

const timeline: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const outer = column(look, 18);
  splitHeader(outer, input, look.heading + 8, INK, look.accentText);
  outer.y += 2.5;
  outer.rule(look.accent, 0.4);
  const x = outer.x + 3;
  const flow = new Flow(look, outer.x + 11, outer.width - 11, outer.y + 6, outer.top);
  const size = look.heading - 2;
  const dotAt = (y: number) => y + size * 0.3528 * 0.62;
  let from: { page: number; y: number } | null = null;
  const connect = (toPage: number, toY: number) => {
    if (!from) return;
    doc.setDrawColor(...rgbArray(pale(look.accent)));
    doc.setLineWidth(0.4);
    for (let page = from.page; page <= toPage; page++) {
      doc.setPage(page);
      const start = page === from.page ? from.y : flow.top;
      const end = page === toPage ? toY : flow.bottom;
      if (end > start) doc.line(x, start, x, end);
    }
  };
  sections(flow, input.outline.blocks, (label) => {
    flow.room(flow.keep(size));
    const y = dotAt(flow.y);
    connect(flow.page, y - 2.6);
    doc.setPage(flow.page);
    doc.setFillColor(look.accent.r, look.accent.g, look.accent.b);
    doc.circle(x, y, 1.5, "F");
    from = { page: flow.page, y: y + 2.6 };
    flow.text(label.toUpperCase(), { size, color: look.accentText, bold: true });
    flow.y += 0.8;
  });
  connect(flow.page, flow.y);
};

const technical: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const outer = column(look, 16);
  outer.name(nameOf(input), look.heading + 8, INK);
  outer.text(input.outline.title, { size: look.heading - 2, color: look.accentText });
  outer.y += 1.2;
  outer.contactLine(input.outline.contacts, "  |  ", { size: look.body - 1, color: SOFT });
  outer.y += 2;
  outer.rule(look.accent, 0.4);
  const gutter = 38;
  const flow = new Flow(look, outer.x + gutter + 4, outer.width - gutter - 4, outer.y + 5, outer.top);
  input.outline.blocks.forEach((block, i) => {
    if (i > 0) flow.y += look.sectionGap;
    flow.room(flow.keep(look.body));
    const start = { page: flow.page, y: flow.y };
    const label = new Flow(look, outer.x, gutter - 3, flow.y, outer.top);
    label.text(block.label.toUpperCase(), { size: look.body - 1, color: look.accentText, bold: true });
    doc.setPage(flow.page);
    flow.block(block);
    if (flow.page === start.page) flow.y = Math.max(flow.y, label.y);
    for (let page = start.page; page <= flow.page; page++) {
      doc.setPage(page);
      const top = page === start.page ? start.y : flow.top;
      const bottom = page === flow.page ? flow.y : flow.bottom;
      doc.setDrawColor(RULE_GRAY.r, RULE_GRAY.g, RULE_GRAY.b);
      doc.setLineWidth(0.3);
      doc.line(outer.x + gutter, top, outer.x + gutter, bottom);
    }
  });
};

const columns: Template = (doc, input) => {
  const look = createLook(doc, input.settings);
  const outer = column(look, 16);
  outer.name(nameOf(input), look.heading + 8, look.accentText, "center");
  outer.text(input.outline.title, { size: look.heading - 2, color: SOFT, align: "center" });
  outer.y += 1.2;
  outer.contactLine(input.outline.contacts, "  •  ", { size: look.body - 1, color: SOFT, align: "center" });
  outer.y += 2;
  outer.rule(look.accent, 0.4);
  const gap = 8;
  const width = (outer.width - gap) / 2;
  const start = outer.y + 4;
  const flows = [outer.x, outer.x + width + gap].map((x) => new Flow(look, x, width, start, outer.top));
  const used = [false, false];
  for (const block of input.outline.blocks) {
    // Each section goes to whichever column ends higher.
    const [a, b] = flows;
    const side = b.page < a.page || (b.page === a.page && b.y < a.y) ? 1 : 0;
    const flow = flows[side];
    doc.setPage(flow.page);
    if (used[side]) flow.y += look.sectionGap;
    used[side] = true;
    heading(flow, block.label, look.heading - 2, look.accentText, { color: look.accent, weight: 0.3 });
    flow.block(block);
  }
};

const SIDEBAR_TYPES: ReadonlySet<SectionType> = new Set(["skills", "languages", "certifications", "references"]);

/** Contact details and short lists on a colored side, the rest beside it. */
const sidebar =
  (side: "left" | "right"): Template =>
  (doc, input) => {
    const look = createLook(doc, input.settings);
    const page = pageSize(doc);
    const barWidth = 62;
    const pad = 8;
    const margin = 15 * look.marginScale;
    const barX = side === "left" ? 0 : page.width - barWidth;
    const paint = () => fillRect(doc, look.accent, barX, 0, barWidth, page.height);
    const on = readableOn(look.accent);
    paint();

    const small = { ...look, body: look.body - 1 };
    const bar = new Flow(small, barX + pad, barWidth - pad * 2, margin, margin, paint, { title: on, body: on, soft: on });
    if (drawPhoto(doc, input.photo, bar.x, bar.y, 28)) bar.y += 33;
    bar.contactStack(input.outline.contacts, { size: small.body, color: on }, 1.6);
    const blocks = input.outline.blocks;
    if (input.outline.contacts.length > 0) bar.y += look.sectionGap;
    sections(
      bar,
      blocks.filter((block) => SIDEBAR_TYPES.has(block.type)),
      (label) => heading(bar, label, look.body, on),
      true,
    );

    doc.setPage(1);
    const mainX = side === "left" ? barWidth + pad : margin;
    const main = new Flow(look, mainX, page.width - barWidth - pad - margin, margin, margin, paint);
    main.name(nameOf(input), look.heading + 8, INK);
    main.text(input.outline.title, { size: look.heading - 1, color: look.accentText });
    main.y += 4;
    sections(
      main,
      blocks.filter((block) => !SIDEBAR_TYPES.has(block.type)),
      (label) => heading(main, label, look.heading - 2, look.accentText, { color: look.accent, weight: 0.3 }),
    );
  };

export const TEMPLATES: Record<ResumeTemplateName, Template> = {
  professional,
  classic,
  minimal,
  compact,
  bold,
  elegant,
  executive,
  timeline,
  technical,
  modern: sidebar("left"),
  creative: sidebar("right"),
  columns,
};

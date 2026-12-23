/**
 * Descriptions and bullets are stored as a small piece of HTML that may hold
 * bold, italic, links and line breaks. Everything else is dropped when read.
 */

export interface RichSegment {
  /** May contain line breaks. */
  text: string;
  bold: boolean;
  italic: boolean;
  link: string | null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return ENTITIES[name.toLowerCase()] ?? whole;
    const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

const encode = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A web or mail address that is safe to link to, with https:// added when missing. */
export function safeLink(value: string): string | null {
  const text = value.trim();
  if (!text || /\s/.test(text)) return null;
  if (/^(https?:\/\/|mailto:)/i.test(text)) return text;
  if (/^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(text)) return `mailto:${text}`;
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text)) return null;
  return /^[^/]+\.[^/]{2,}/.test(text) ? `https://${text}` : null;
}

export function parseRichText(html: string): RichSegment[] {
  const segments: RichSegment[] = [];
  let bold = 0;
  let italic = 0;
  let link: string | null = null;
  const push = (text: string) => {
    if (!text) return;
    const last = segments.at(-1);
    if (last && last.bold === bold > 0 && last.italic === italic > 0 && last.link === link) last.text += text;
    else segments.push({ text, bold: bold > 0, italic: italic > 0, link });
  };
  const hasText = () => segments.length > 0;
  const endsWithBreak = () => segments.at(-1)?.text.endsWith("\n") ?? true;

  for (const token of html.match(/<\/?[a-z][^>]*>|[^<]+|</gi) ?? []) {
    const tag = /^<(\/?)([a-z][a-z0-9]*)([^>]*)>$/i.exec(token);
    if (!tag) {
      push(decode(token).replace(/[ \t\r\u00a0]+/g, " "));
      continue;
    }
    const closing = tag[1] === "/";
    switch (tag[2].toLowerCase()) {
      case "b":
      case "strong":
        bold = Math.max(0, bold + (closing ? -1 : 1));
        break;
      case "i":
      case "em":
        italic = Math.max(0, italic + (closing ? -1 : 1));
        break;
      case "a": {
        const href = /href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag[3]);
        link = closing || !href ? null : safeLink(decode(href[1] ?? href[2] ?? ""));
        break;
      }
      case "br":
        push("\n");
        break;
      case "div":
      case "p":
      case "li":
        if (hasText() && !endsWithBreak()) push("\n");
        break;
    }
  }
  // Editors leave a trailing break behind.
  while (segments.length > 0) {
    const last = segments[segments.length - 1];
    last.text = last.text.replace(/\n+$/, "");
    if (last.text) break;
    segments.pop();
  }
  return segments;
}

export function toRichHtml(segments: RichSegment[]): string {
  return segments
    .map(({ text, bold, italic, link }) => {
      let out = encode(text).replace(/\n/g, "<br>");
      if (italic) out = `<i>${out}</i>`;
      if (bold) out = `<b>${out}</b>`;
      if (link) out = `<a href="${encode(link)}">${out}</a>`;
      return out;
    })
    .join("");
}

/** The same text with only the supported formatting left in. */
export const cleanRichText = (html: string): string => toRichHtml(parseRichText(html));

export const richToPlain = (html: string): string =>
  parseRichText(html)
    .map((segment) => segment.text)
    .join("")
    .trim();

/** One list of segments for each line of text, without empty lines. */
export function richLines(html: string): RichSegment[][] {
  const lines: RichSegment[][] = [[]];
  for (const segment of parseRichText(html)) {
    segment.text.split("\n").forEach((text, i) => {
      if (i > 0) lines.push([]);
      if (text) lines[lines.length - 1].push({ ...segment, text });
    });
  }
  return lines.filter((line) => line.some((segment) => segment.text.trim()));
}

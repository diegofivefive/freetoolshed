import { Marked, type Token, type Tokens } from "marked";

/** GitHub-style anchor: "What's new?" becomes "whats-new". */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

function plainText(tokens: Token[]): string {
  return tokens
    .map((token) => (token.type === "html" ? "" : "tokens" in token && token.tokens ? plainText(token.tokens) : "text" in token ? String(token.text) : ""))
    .join("");
}

/** A parser whose headings get anchors. Each document needs its own, so repeated headings are numbered. */
function createParser(idPrefix: string) {
  const used = new Map<string, number>();
  const parser = new Marked({ gfm: true });
  parser.use({
    renderer: {
      heading({ tokens, depth }: Tokens.Heading) {
        const slug = slugify(plainText(tokens));
        const count = used.get(slug) ?? 0;
        used.set(slug, count + 1);
        const id = `${idPrefix}${slug}${count ? `-${count}` : ""}`;
        return `<h${depth}${slug ? ` id="${id}"` : ""}>${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
    },
  });
  return parser;
}

/**
 * Unsanitized HTML for the preview: pass it through DOMPurify before showing it.
 * An empty <span data-offset> before each block says where it starts in the
 * source, which is what keeps the two panes scrolling together.
 */
export function renderPreview(source: string, idPrefix = "md-"): string {
  const parser = createParser(idPrefix);
  const parts: string[] = [];
  let offset = 0;
  for (const token of parser.lexer(source)) {
    if (token.type !== "space" && token.type !== "def") {
      const html = parser.parser([token]);
      if (html) parts.push(`<span data-offset="${offset}"></span>${html}`);
    }
    offset += token.raw.length;
  }
  return parts.join("");
}

/** Unsanitized HTML of the whole document. */
export function renderDocument(source: string): string {
  return createParser("").parse(source, { async: false });
}

/** The first heading as plain text, for titles and file names. */
export function documentTitle(source: string): string | null {
  const heading = createParser("")
    .lexer(source)
    .find((token): token is Tokens.Heading => token.type === "heading");
  return heading ? plainText(heading.tokens).trim() || null : null;
}

/** A safe file name without an extension. */
export function toFilename(name: string): string {
  const safe = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 80);
  return safe || "document";
}

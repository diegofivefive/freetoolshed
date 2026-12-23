/**
 * The PDF templates use the fonts built into every PDF reader (Helvetica, Times,
 * Courier). Those fonts only cover Western European characters, so other text
 * has to be simplified before printing, and the visitor told about it.
 */

const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

const REPLACEMENTS: Record<string, string> = {
  "\t": " ",
  "\r": "",
  "\u00ad": "",
  "\u200b": "",
  "\u200d": "",
  "\ufe0f": "",
  "\ufeff": "",
  "\u2010": "-",
  "\u2011": "-",
  "\u2012": "–",
  "\u2015": "—",
  "\u2212": "-",
  "\u2032": "'",
  "\u2033": '"',
  "\u25cf": "•",
  "\u25aa": "•",
  "\u2043": "•",
  "\u2192": "->",
  "\u2190": "<-",
  "\u2264": "<=",
  "\u2265": ">=",
  "\u20b9": "Rs. ",
  "\u20a9": "KRW ",
};

/** Letters that lose their accent but stay readable. */
const SIMPLIFIED: Record<string, string> = {
  ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i", ħ: "h", Ħ: "H", ŧ: "t", Ŧ: "T", ŋ: "n", Ŋ: "N", ẞ: "SS",
};

function isPrintable(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (
    char === "\n" ||
    (code >= 0x20 && code <= 0x7e) ||
    (code >= 0xa1 && code <= 0xff) ||
    WIN_ANSI_EXTRA.has(char)
  );
}

type Kind = "same" | "simplified" | "missing";

function convert(char: string): { text: string; kind: Kind } {
  if (char in REPLACEMENTS) return { text: REPLACEMENTS[char], kind: "same" };
  if (isPrintable(char)) return { text: char, kind: "same" };
  if (/\s/.test(char)) return { text: " ", kind: "same" };
  if (char in SIMPLIFIED) return { text: SIMPLIFIED[char], kind: "simplified" };
  const base = char.normalize("NFKD").replace(/\p{M}/gu, "");
  if (base && base !== char && [...base].every(isPrintable)) return { text: base, kind: "simplified" };
  return { text: "?", kind: "missing" };
}

export function toPdfText(text: string): string {
  let out = "";
  for (const char of text.normalize("NFC")) out += convert(char).text;
  return out;
}

const isFileData = (value: string) => value.startsWith("data:");

/** Copy of a document with every string made printable. Images are left alone. */
export function toPdfData<T>(value: T): T {
  if (typeof value === "string") return (isFileData(value) ? value : toPdfText(value)) as T;
  if (Array.isArray(value)) return value.map((entry) => toPdfData(entry)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, toPdfData(entry)]),
    ) as T;
  }
  return value;
}

/** Characters in a document that the PDF can't show as typed. */
export function findTextIssues(value: unknown): { missing: string[]; simplified: string[] } {
  const missing = new Set<string>();
  const simplified = new Set<string>();
  const walk = (entry: unknown) => {
    if (typeof entry === "string") {
      if (isFileData(entry)) return;
      for (const char of entry.normalize("NFC")) {
        const { kind } = convert(char);
        if (kind === "missing") missing.add(char);
        else if (kind === "simplified") simplified.add(char);
      }
    } else if (entry && typeof entry === "object") {
      Object.values(entry).forEach(walk);
    }
  };
  walk(value);
  return { missing: [...missing], simplified: [...simplified] };
}

/** Safe, readable file name part: "Acme & Co." becomes "Acme-Co". */
export function fileNamePart(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

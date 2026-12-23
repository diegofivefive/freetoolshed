/** Lowercase inside a title unless first or last (a common newspaper-style list). */
const SMALL_WORDS = new Set(
  "a an and as at but by for from in into nor of on onto or over per so the to up via vs with yet".split(" "),
);

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;

const capitalize = (word: string) => {
  const [first = "", ...rest] = word;
  return first.toLocaleUpperCase() + rest.join("").toLocaleLowerCase();
};

function titleCase(text: string): string {
  return text.replace(/[^\n]+/g, (line) => {
    const total = line.match(WORD)?.length ?? 0;
    let index = 0;
    return line.replace(WORD, (word, offset: number) => {
      index++;
      const afterBreak = /[:.!?]\s*["'“‘(]*$/.test(line.slice(0, offset));
      const small = SMALL_WORDS.has(word.toLowerCase());
      return small && index > 1 && index < total && !afterBreak ? word.toLowerCase() : capitalize(word);
    });
  });
}

function sentenceCase(text: string): string {
  return text
    .toLocaleLowerCase()
    .replace(/(^|[.!?]["'”’)]*\s+|\n\s*)(["'“‘(¿¡]*)(\p{L})/gu, (_, before: string, open: string, letter: string) =>
      before + open + letter.toLocaleUpperCase(),
    )
    .replace(/\bi\b(?=$|[\s,.!?;:]|['’](?:m|ll|ve|d)\b)/g, "I");
}

/** "getHTTPResponse code" becomes ["get", "HTTP", "Response", "code"]. */
function identifierWords(line: string): string[] {
  return (
    line
      .replace(/['’]/g, "")
      .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2")
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
      .match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  );
}

const identifier = (join: (words: string[]) => string) => (text: string) =>
  text
    .split("\n")
    .map((line) => join(identifierWords(line)))
    .join("\n");

const lowerAll = (words: string[]) => words.map((word) => word.toLocaleLowerCase());

export const CASES = [
  { id: "sentence", label: "Sentence case", apply: sentenceCase },
  { id: "title", label: "Title Case", apply: titleCase },
  { id: "each", label: "Capitalize Each Word", apply: (t: string) => t.replace(WORD, capitalize) },
  { id: "upper", label: "UPPERCASE", apply: (t: string) => t.toLocaleUpperCase() },
  { id: "lower", label: "lowercase", apply: (t: string) => t.toLocaleLowerCase() },
  {
    id: "camel",
    label: "camelCase",
    apply: identifier((w) => lowerAll(w).map((word, i) => (i ? capitalize(word) : word)).join("")),
  },
  { id: "pascal", label: "PascalCase", apply: identifier((w) => w.map(capitalize).join("")) },
  { id: "snake", label: "snake_case", apply: identifier((w) => lowerAll(w).join("_")) },
  { id: "kebab", label: "kebab-case", apply: identifier((w) => lowerAll(w).join("-")) },
  {
    id: "constant",
    label: "CONSTANT_CASE",
    apply: identifier((w) => w.map((word) => word.toLocaleUpperCase()).join("_")),
  },
] as const;

const byLine = (change: (lines: string[]) => string[]) => (text: string) => {
  // Keep a final line break where it is instead of sorting it to the top.
  const tail = text.endsWith("\n") ? "\n" : "";
  return change((tail ? text.slice(0, -1) : text).split("\n")).join("\n") + tail;
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export const CLEANUPS = [
  {
    id: "spaces",
    label: "Remove extra spaces",
    apply: byLine((lines) => lines.map((line) => line.replace(/[^\S\n]+/gu, " ").trim())),
  },
  {
    id: "unwrap",
    label: "Join broken lines",
    hint: "Keeps blank lines between paragraphs",
    apply: (text: string) =>
      text
        .split(/\n[^\S\n]*\n\s*/)
        .map((paragraph) =>
          paragraph
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .join(" "),
        )
        .join("\n\n"),
  },
  {
    id: "oneline",
    label: "Put everything on one line",
    apply: (text: string) => text.replace(/\s*\n\s*/g, " ").trim(),
  },
  { id: "blank", label: "Remove empty lines", apply: byLine((lines) => lines.filter((line) => line.trim())) },
  { id: "duplicates", label: "Remove duplicate lines", apply: byLine((lines) => [...new Set(lines)]) },
  { id: "sort", label: "Sort lines A to Z", apply: byLine((lines) => [...lines].sort(collator.compare)) },
  {
    id: "sortDown",
    label: "Sort lines Z to A",
    apply: byLine((lines) => [...lines].sort((a, b) => collator.compare(b, a))),
  },
  { id: "reverse", label: "Reverse line order", apply: byLine((lines) => [...lines].reverse()) },
  {
    id: "quotes",
    label: "Straighten curly quotes",
    apply: (text: string) => text.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'"),
  },
] as const;

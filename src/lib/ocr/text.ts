import type { OcrPage, OcrResult, OcrWord } from "./types";

const CJK = "\\u3040-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef\\u3000-\\u303f";
const CJK_GAP = new RegExp(`(?<=[${CJK}]) +(?=[${CJK}])`, "g");

/** Tesseract puts spaces between Chinese and Japanese characters. */
export function tidyLine(line: string): string {
  return line.trim().replace(CJK_GAP, "");
}

/** Join the lines of a paragraph, putting words split by a hyphen back together. */
export function joinLines(lines: string[]): string {
  let text = "";
  for (const line of lines) {
    if (!text) text = line;
    else if (/\p{L}[-\u00ad]$/u.test(text)) {
      // "docu-" + "ment" is one word; "Anglo-" + "Saxon" keeps its hyphen.
      text = /^\p{Ll}/u.test(line) ? text.slice(0, -1) + line : text + line;
    } else if (new RegExp(`[${CJK}]$`).test(text) && new RegExp(`^[${CJK}]`).test(line)) text += line;
    else text += ` ${line}`;
  }
  return text;
}

export function resultText(result: OcrResult, keepLines: boolean): string {
  return result.paragraphs.map((lines) => (keepLines ? lines.join("\n") : joinLines(lines))).join("\n\n");
}

/** What the visitor sees for a page: their own version, or the result. */
export function pageText(page: Pick<OcrPage, "edited" | "result">, keepLines: boolean): string {
  return page.edited ?? (page.result ? resultText(page.result, keepLines) : "");
}

export function joinPages(texts: string[]): string {
  return texts
    .map((text) => text.trim())
    .filter(Boolean)
    .join("\n\n\n");
}

export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/**
 * Where the given word sits in the text, so that clicking it in the picture can
 * select it. Words before it are matched in order; null when it was edited away.
 */
export function locateWord(text: string, words: OcrWord[], index: number): [number, number] | null {
  let from = 0;
  for (let i = 0; i <= index; i++) {
    const at = text.indexOf(words[i].text, from);
    if (at < 0 || (i < index && at - from > 200)) {
      if (i === index) return null;
      continue;
    }
    if (i === index) return [at, at + words[i].text.length];
    from = at + words[i].text.length;
  }
  return null;
}

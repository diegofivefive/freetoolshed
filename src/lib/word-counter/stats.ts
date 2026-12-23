export const READING_WPM = 238;
export const SPEAKING_WPM = 150;

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
}

// Scripts written without spaces between words need the browser's dictionary.
const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const HAS_WORD = /[\p{L}\p{N}]/u;
// Dashes and ellipses can join two words without a space. Hyphens, slashes and apostrophes don't split.
const BREAKS = /[\u2013\u2014\u2026]+/u;

const segmenters = new Map<string, Intl.Segmenter>();
function segmenter(granularity: "grapheme" | "word" | "sentence"): Intl.Segmenter {
  let found = segmenters.get(granularity);
  if (!found) {
    found = new Intl.Segmenter(undefined, { granularity });
    segmenters.set(granularity, found);
  }
  return found;
}

/** Every word in the text, without the punctuation around it. */
export function listWords(text: string): string[] {
  const words: string[] = [];
  for (const chunk of text.split(/\s+/u)) {
    if (!chunk) continue;
    // A dash between digits is a range, as in 10–20.
    const parts = /\d\u2013\d/u.test(chunk) ? [chunk] : chunk.split(BREAKS);
    for (const part of parts) {
      if (!HAS_WORD.test(part)) continue;
      if (UNSPACED.test(part)) {
        for (const segment of segmenter("word").segment(part)) {
          if (segment.isWordLike) words.push(segment.segment);
        }
      } else {
        words.push(part.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));
      }
    }
  }
  return words;
}

/** What a reader would call one character, so an emoji or accented letter counts once. */
export function countCharacters(text: string): number {
  if (/^[\x00-\x7f]*$/.test(text)) return text.length;
  let count = 0;
  for (const segment of segmenter("grapheme").segment(text)) if (segment) count++;
  return count;
}

const ABBREVIATION = /(?:^|[\s(])(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|No|Fig|approx|e\.g|i\.e|[A-Z])\.\s*$/;

export function countSentences(text: string): number {
  let count = 0;
  let carried = false;
  for (const { segment } of segmenter("sentence").segment(text)) {
    if (!HAS_WORD.test(segment)) continue;
    if (!carried) count++;
    carried = ABBREVIATION.test(segment) && !/\n\s*$/.test(segment);
  }
  return count;
}

export function getStats(text: string, words: string[] = listWords(text)): TextStats {
  const lines = text === "" ? [] : text.split("\n");
  return {
    words: words.length,
    characters: countCharacters(text),
    charactersNoSpaces: countCharacters(text.replace(/\s+/gu, "")),
    sentences: countSentences(text),
    paragraphs: lines.filter((line) => line.trim()).length,
    lines: lines.length,
  };
}

/** "45 sec", "3 min 20 sec" or "1 hr 5 min" */
export function formatDuration(words: number, wordsPerMinute: number): string {
  const seconds = Math.round((words / wordsPerMinute) * 60);
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return seconds % 60 ? `${minutes} min ${seconds % 60} sec` : `${minutes} min`;
  const rounded = Math.round(seconds / 60);
  return `${Math.floor(rounded / 60)} hr ${rounded % 60} min`;
}

const STOP_WORDS = new Set(
  `a about after all also am an and any are as at be because been before being between both but by can
  could did do does doing don't down during each few for from further had has have having he her here hers
  him his how i i'm if in into is isn't it it's its just me more most my no nor not now of off on once only
  or other our out over own same she should so some such than that that's the their them then there these
  they this those through to too under until up very was we were what when where which while who whom why
  will with would you your`.split(/\s+/),
);

export interface Keyword {
  text: string;
  count: number;
  /** Share of all words, 0 to 1. */
  share: number;
}

/** Most used words, or phrases of `size` words. */
export function getKeywords(
  words: string[],
  { size = 1, skipCommon = true, limit = 10 }: { size?: number; skipCommon?: boolean; limit?: number } = {},
): Keyword[] {
  const lower = words.map((word) => word.toLocaleLowerCase().replace(/’/g, "'"));
  const counts = new Map<string, number>();
  for (let i = 0; i + size <= lower.length; i++) {
    const group = lower.slice(i, i + size);
    // A phrase may contain "of" or "the" but shouldn't begin or end with it.
    if (skipCommon && (STOP_WORDS.has(group[0]) || STOP_WORDS.has(group[size - 1]))) continue;
    const key = group.join(" ");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => size === 1 || count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([text, count]) => ({ text, count, share: (count * size) / words.length }));
}

/** Length the way X counts it: links are 23, emoji and most Asian characters are 2. */
export function countForX(text: string): number {
  let length = 0;
  const withoutLinks = text.replace(/https?:\/\/[^\s]+/gi, () => {
    length += 23;
    return "";
  });
  for (const { segment } of segmenter("grapheme").segment(withoutLinks.normalize("NFC"))) {
    if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(segment) && !/^[©®™]$/u.test(segment)) {
      length += 2;
      continue;
    }
    for (const char of segment) {
      const code = char.codePointAt(0) ?? 0;
      const light =
        code <= 4351 ||
        (code >= 8192 && code <= 8205) ||
        (code >= 8208 && code <= 8223) ||
        (code >= 8242 && code <= 8247);
      length += light ? 1 : 2;
    }
  }
  return length;
}

export type LimitUnit = "characters" | "words" | "x";
export type LimitId = "none" | "x" | "title" | "description" | "instagram" | "linkedin" | "essay" | "custom";

export const LIMITS: { value: LimitId; label: string; max: number; unit: LimitUnit }[] = [
  { value: "none", label: "No limit", max: 0, unit: "characters" },
  { value: "x", label: "X post (280)", max: 280, unit: "x" },
  { value: "title", label: "Page title (60 characters)", max: 60, unit: "characters" },
  { value: "description", label: "Search description (160 characters)", max: 160, unit: "characters" },
  { value: "instagram", label: "Instagram caption (2,200)", max: 2200, unit: "characters" },
  { value: "linkedin", label: "LinkedIn post (3,000)", max: 3000, unit: "characters" },
  { value: "essay", label: "Application essay (650 words)", max: 650, unit: "words" },
  { value: "custom", label: "Your own limit", max: 0, unit: "characters" },
];

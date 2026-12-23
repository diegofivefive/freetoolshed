import type { CategoryId, UnitDefinition } from "./types";
import { ALL_UNITS } from "./categories";

export type ParsedInput =
  | {
      ok: true;
      /** The number, in `from` units when the text named a unit. */
      value: number;
      from?: UnitDefinition;
      to?: UnitDefinition;
      /** More than one amount was added up, as in "5 ft 3 in". */
      compound: boolean;
    }
  | { ok: false; empty: boolean; message: string };

interface AliasEntry {
  text: string;
  lower: string;
  unit: UnitDefinition;
}

const ALIASES: AliasEntry[] = ALL_UNITS.flatMap((unit) =>
  [...new Set([unit.symbol, unit.name, ...unit.aliases])].map((text) => ({
    text,
    lower: text.toLowerCase(),
    unit,
  })),
);

const FRACTIONS: Record<string, string> = {
  "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5",
  "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8",
};

/** In "5 ft 3" and "7 lb 8" the bare last number is the next unit down. */
const NEXT_UNIT_DOWN: Record<string, string> = {
  foot: "inch",
  pound: "ounce",
  stone: "pound",
  hour: "minute",
  minute: "second",
  degree: "arcminute",
  arcminute: "arcsecond",
};

const NUMBER =
  /^([+-]?)\s*(?:(\d+)\s+(\d+)\s*\/\s*(\d+)|(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)|((?:\d[\d,]*(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?))/i;

function readNumber(text: string): { value: number; length: number } | null {
  const match = NUMBER.exec(text);
  if (!match) return null;
  const [all, sign, whole, top, bottom, left, right, decimal] = match;
  let value: number;
  if (whole !== undefined) value = Number(whole) + Number(top) / Number(bottom);
  else if (left !== undefined) value = Number(left) / Number(right);
  else value = readDecimal(decimal);
  if (!Number.isFinite(value)) return null;
  return { value: sign === "-" ? -value : value, length: all.length };
}

/** "1,234.5" uses commas for thousands; "1,5" uses one as the decimal mark. */
function readDecimal(text: string): number {
  if (!text.includes(",")) return Number(text);
  if (/^\d{1,3}(,\d{3})+(\.\d*)?(e[+-]?\d+)?$/i.test(text)) return Number(text.replace(/,/g, ""));
  if (/^\d+,\d+(e[+-]?\d+)?$/i.test(text)) return Number(text.replace(",", "."));
  return NaN;
}

/** The longest unit name at the start of `text`. Exact case wins, then the preferred category. */
function readUnit(
  text: string,
  prefer?: CategoryId,
  only?: CategoryId,
): { unit: UnitDefinition; length: number } | null {
  const lower = text.toLowerCase();
  let best: { entry: AliasEntry; score: number } | null = null;
  for (const entry of ALIASES) {
    if (only && entry.unit.category !== only) continue;
    if (!lower.startsWith(entry.lower)) continue;
    const next = text[entry.text.length];
    const endsInLetter = /\p{L}$/u.test(entry.text);
    if (next !== undefined && endsInLetter && /[\p{L}²³/·]/u.test(next)) continue;
    // "5ft3in" is feet and inches, not cubic feet.
    if (next !== undefined && /\d$/.test(entry.text) && /\p{L}/u.test(next)) continue;
    const score =
      entry.text.length * 4 +
      (text.startsWith(entry.text) ? 2 : 0) +
      (entry.unit.category === prefer ? 1 : 0);
    if (!best || score > best.score) best = { entry, score };
  }
  return best ? { unit: best.entry.unit, length: best.entry.text.length } : null;
}

const CONNECTOR = /^(?:to|in|into|as|=|->|→|=>)(?=\s|$)\s*/i;

function amountToBase(value: number, unit: UnitDefinition): number {
  return "factor" in unit ? value * unit.factor : NaN;
}

const HINT = "Type a number, such as 12.5, 1/2, 1e3 or 5 ft 3 in.";

/**
 * Read what the visitor typed: a number, a number with a unit, several amounts
 * added together, or a whole question such as "5 miles to km".
 */
export function parseInput(raw: string, prefer?: CategoryId): ParsedInput {
  let rest = raw
    .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (char) => ` ${FRACTIONS[char]}`)
    .replace(/[−–]/g, "-")
    .replace(/\s*×\s*10\s*\^?\s*/g, "e")
    .replace(/\u00A0/g, " ")
    .trim();
  if (!rest) return { ok: false, empty: true, message: HINT };

  const parts: { value: number; unit?: UnitDefinition }[] = [];
  let to: UnitDefinition | undefined;

  while (rest) {
    const category = parts[0]?.unit?.category;
    if (parts.length > 0 && parts[parts.length - 1].unit) {
      const connector = CONNECTOR.exec(rest);
      if (connector) {
        const target = rest.slice(connector[0].length);
        if (!target) break;
        const found = readUnit(target, category, category);
        if (found && !target.slice(found.length).trim()) {
          to = found.unit;
          break;
        }
        return { ok: false, empty: false, message: `"${target}" isn't a unit that matches ${parts[0].unit?.name.toLowerCase()}.` };
      }
    }

    const number = readNumber(rest);
    if (!number) return { ok: false, empty: false, message: HINT };
    rest = rest.slice(number.length).trimStart();

    const found = rest ? readUnit(rest, category ?? prefer, category) : null;
    if (found) {
      parts.push({ value: number.value, unit: found.unit });
      rest = rest.slice(found.length).replace(/^[\s,.]+(?=\D|\d|$)/, "").replace(/^and\s+/i, "");
      continue;
    }
    if (rest) {
      return { ok: false, empty: false, message: `Couldn't read "${rest}" as a unit.` };
    }
    const previous = parts[parts.length - 1]?.unit;
    if (!previous) return { ok: true, value: number.value, compound: false };
    const smaller = ALL_UNITS.find((unit) => unit.id === NEXT_UNIT_DOWN[previous.id]);
    if (!smaller) return { ok: false, empty: false, message: `Add a unit after ${number.value}.` };
    parts.push({ value: number.value, unit: smaller });
  }

  const from = parts[0].unit;
  if (parts.length === 1 || !from) return { ok: true, value: parts[0].value, from, to, compound: false };

  // "-5 ft 3 in" means minus (5 ft 3 in).
  const sign = parts[0].value < 0 || Object.is(parts[0].value, -0) ? -1 : 1;
  const total = parts.reduce(
    (sum, part, i) => sum + (part.unit ? amountToBase(i === 0 ? Math.abs(part.value) : part.value, part.unit) : 0),
    0,
  );
  const size = "factor" in from ? from.factor : NaN;
  const value = (sign * total) / size;
  if (!Number.isFinite(value)) {
    return { ok: false, empty: false, message: `Amounts in ${from.name.toLowerCase()} can't be added together.` };
  }
  return { ok: true, value, from, to, compound: true };
}

/** Does a unit match a search box query? Every word has to appear somewhere. */
export function matchesUnit(unit: UnitDefinition, query: string): boolean {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const haystack = [unit.name, unit.symbol, unit.id, ...unit.aliases].join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

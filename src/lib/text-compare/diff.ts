import { createTwoFilesPatch, diffArrays, diffWordsWithSpace } from "diff";

export interface CompareOptions {
  ignoreCase: boolean;
  /** Treat any run of spaces and tabs as one, and ignore them at the ends of lines. */
  ignoreSpace: boolean;
}

export interface CompareInput extends CompareOptions {
  left: string;
  right: string;
}

/** A piece of a line; `changed` pieces exist on this side only. */
export interface Part {
  text: string;
  changed: boolean;
}

export interface Side {
  /** Line number, from 1. */
  line: number;
  parts: Part[];
}

export interface Row {
  kind: "same" | "changed" | "removed" | "added";
  left?: Side;
  right?: Side;
}

export interface CompareResult {
  rows: Row[];
  added: number;
  removed: number;
  changed: number;
  same: number;
  /** True when the texts were too different to line up fully in time. */
  rough: boolean;
}

/** Lines longer than this are marked as a whole. */
const MAX_WORD_DIFF = 5000;
const LINE_TIMEOUT = 5000;

export function splitLines(text: string): string[] {
  if (text === "") return [];
  const lines = text.split(/\r\n|\n|\r/);
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function lineKey(line: string, { ignoreCase, ignoreSpace }: CompareOptions): string {
  let key = line;
  if (ignoreSpace) key = key.replace(/\s+/g, " ").trim();
  if (ignoreCase) key = key.toLowerCase();
  return key;
}

const words = (line: string) => line.toLowerCase().match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

/** Share of words two lines have in common, 0 to 1. */
function similarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return a.length === b.length ? 1 : 0;
  const counts = new Map<string, number>();
  for (const word of a) counts.set(word, (counts.get(word) ?? 0) + 1);
  let shared = 0;
  for (const word of b) {
    const left = counts.get(word) ?? 0;
    if (left > 0) {
      shared++;
      counts.set(word, left - 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}

/**
 * Decide which removed line became which added line, keeping their order.
 * Returns pairs of indexes; unpaired lines are plain removals and additions.
 */
function pairLines(removed: string[], added: string[]): [number, number][] {
  const n = removed.length;
  const m = added.length;
  if (n === 0 || m === 0) return [];
  if (n * m > 10_000) {
    // Large blocks: pair by position.
    return Array.from({ length: Math.min(n, m) }, (_, i): [number, number] => [i, i]).filter(
      ([i, j]) => similarity(words(removed[i]), words(added[j])) >= 0.4,
    );
  }
  const a = removed.map(words);
  const b = added.map(words);
  const score = a.map((left) =>
    b.map((right) => {
      const value = similarity(left, right);
      return value >= 0.4 ? value : 0;
    }),
  );
  const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const pair = score[i][j] > 0 ? score[i][j] + best[i + 1][j + 1] : 0;
      best[i][j] = Math.max(pair, best[i + 1][j], best[i][j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (score[i][j] > 0 && best[i][j] === score[i][j] + best[i + 1][j + 1]) pairs.push([i++, j++]);
    else if (best[i][j] === best[i + 1][j]) i++;
    else j++;
  }
  return pairs;
}

const whole = (text: string, changed: boolean): Part[] => (text ? [{ text, changed }] : []);

/** Mark the words that differ between two versions of a line. */
export function diffLine(left: string, right: string, options: CompareOptions): { left: Part[]; right: Part[] } {
  if (left.length > MAX_WORD_DIFF || right.length > MAX_WORD_DIFF) {
    return { left: whole(left, true), right: whole(right, true) };
  }
  const result = { left: [] as Part[], right: [] as Part[] };
  const push = (list: Part[], text: string, changed: boolean) => {
    // Spacing alone isn't a difference when the visitor asked to ignore it.
    const marked = changed && !(options.ignoreSpace && text.trim() === "");
    const last = list[list.length - 1];
    if (last && last.changed === marked) last.text += text;
    else if (text) list.push({ text, changed: marked });
  };
  // Compared without case, unchanged text comes back as the right side wrote it,
  // so read each side's own characters by position.
  let l = 0;
  let r = 0;
  for (const change of diffWordsWithSpace(left, right, { ignoreCase: options.ignoreCase })) {
    const size = change.value.length;
    if (change.removed) {
      push(result.left, left.slice(l, (l += size)), true);
    } else if (change.added) {
      push(result.right, right.slice(r, (r += size)), true);
    } else {
      push(result.left, left.slice(l, (l += size)), false);
      push(result.right, right.slice(r, (r += size)), false);
    }
  }
  // A few letters change length with their case, so never drop what is left.
  push(result.left, left.slice(l), false);
  push(result.right, right.slice(r), false);
  return result;
}

export function compareTexts({ left, right, ...options }: CompareInput, timeout = LINE_TIMEOUT): CompareResult {
  const a = splitLines(left);
  const b = splitLines(right);
  const aKeys = a.map((line) => lineKey(line, options));
  const bKeys = b.map((line) => lineKey(line, options));

  // Most edits are small: matching ends don't need the full algorithm.
  let head = 0;
  while (head < a.length && head < b.length && aKeys[head] === bKeys[head]) head++;
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    aKeys[a.length - 1 - tail] === bKeys[b.length - 1 - tail]
  )
    tail++;

  const result: CompareResult = { rows: [], added: 0, removed: 0, changed: 0, same: 0, rough: false };
  let i = 0;
  let j = 0;
  const keep = (count: number) => {
    for (let k = 0; k < count; k++, i++, j++) {
      result.rows.push({
        kind: "same",
        left: { line: i + 1, parts: whole(a[i], false) },
        right: { line: j + 1, parts: whole(b[j], false) },
      });
    }
    result.same += count;
  };
  const removeLines = (until: number) => {
    for (; i < until; i++, result.removed++) {
      result.rows.push({ kind: "removed", left: { line: i + 1, parts: whole(a[i], true) } });
    }
  };
  const addLines = (until: number) => {
    for (; j < until; j++, result.added++) {
      result.rows.push({ kind: "added", right: { line: j + 1, parts: whole(b[j], true) } });
    }
  };
  const replace = (removedCount: number, addedCount: number) => {
    const fromI = i;
    const fromJ = j;
    const pairs = pairLines(a.slice(i, i + removedCount), b.slice(j, j + addedCount));
    for (const [x, y] of pairs) {
      removeLines(fromI + x);
      addLines(fromJ + y);
      const parts = diffLine(a[i], b[j], options);
      result.rows.push({
        kind: "changed",
        left: { line: i + 1, parts: parts.left },
        right: { line: j + 1, parts: parts.right },
      });
      result.changed++;
      i++;
      j++;
    }
    removeLines(fromI + removedCount);
    addLines(fromJ + addedCount);
  };

  keep(head);
  const middleA = aKeys.slice(head, a.length - tail);
  const middleB = bKeys.slice(head, b.length - tail);
  if (middleA.length > 0 || middleB.length > 0) {
    const changes = diffArrays(middleA, middleB, { timeout });
    if (!changes) {
      result.rough = true;
      replace(middleA.length, middleB.length);
    } else {
      for (let c = 0; c < changes.length; c++) {
        const change = changes[c];
        if (!change.added && !change.removed) {
          keep(change.count);
          continue;
        }
        const next = changes[c + 1];
        const paired = next && next.added !== change.added && (next.added || next.removed);
        const removedCount = change.removed ? change.count : paired ? next.count : 0;
        const addedCount = change.added ? change.count : paired ? next.count : 0;
        replace(removedCount, addedCount);
        if (paired) c++;
      }
    }
  }
  keep(tail);
  return result;
}

/** A unified diff that git apply and patch understand, or null when it takes too long. */
export function makePatch(left: string, right: string, leftName: string, rightName: string): string | null {
  const patch = createTwoFilesPatch(leftName, rightName, left, right, undefined, undefined, {
    context: 3,
    timeout: 8000,
  });
  // Drop the "=====" line, which only the library writes.
  return patch === undefined ? null : patch.replace(/^=+\n/, "");
}

export type Section = { hidden: false; rows: Row[] } | { hidden: true; rows: Row[]; id: number };

/** Fold long unchanged stretches, leaving `context` lines around each change. */
export function foldRows(rows: Row[], context = 3): Section[] {
  const sections: Section[] = [];
  let start = 0;
  while (start < rows.length) {
    const same = rows[start].kind === "same";
    let end = start;
    while (end < rows.length && (rows[end].kind === "same") === same) end++;
    if (!same) {
      sections.push({ hidden: false, rows: rows.slice(start, end) });
    } else {
      const from = start === 0 ? start : start + context;
      const to = end === rows.length ? end : end - context;
      // Folding one or two lines saves nothing.
      if (to - from < 3) {
        sections.push({ hidden: false, rows: rows.slice(start, end) });
      } else {
        if (from > start) sections.push({ hidden: false, rows: rows.slice(start, from) });
        sections.push({ hidden: true, rows: rows.slice(from, to), id: from });
        if (to < end) sections.push({ hidden: false, rows: rows.slice(to, end) });
      }
    }
    start = end;
  }
  return sections;
}

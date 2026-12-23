/** Page range text ("1-3, 7") and page grouping. Page numbers are 1-based. */

export type RangeResult =
  | { ok: true; groups: number[][] }
  | { ok: false; error: string };

/**
 * Parse "1-3, 7, 10-" into groups, one per comma-separated part. Accepts
 * en dashes, open ends ("5-" and "-3"), "last" and descending ranges ("5-1").
 */
export function parsePageRanges(text: string, pageCount: number): RangeResult {
  const parts = text
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .split(/[,;\n]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return { ok: false, error: "Enter at least one page, for example 1-3, 7." };

  const groups: number[][] = [];
  for (const part of parts) {
    const match = /^(\d+|last)?\s*(-)?\s*(\d+|last)?$/.exec(part);
    if (!match || (!match[1] && !match[3]) || (!match[2] && match[3])) {
      return { ok: false, error: `"${part}" isn't a page or range. Use numbers like 1-3, 7.` };
    }
    const value = (token: string | undefined, fallback: number) =>
      token === undefined ? fallback : token === "last" ? pageCount : Number(token);
    const start = value(match[1], 1);
    const end = match[2] ? value(match[3], pageCount) : start;
    for (const page of [start, end]) {
      if (page < 1) return { ok: false, error: "Page numbers start at 1." };
      if (page > pageCount) {
        return {
          ok: false,
          error: `Page ${page} doesn't exist. This file has ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`,
        };
      }
    }
    const step = start <= end ? 1 : -1;
    const group: number[] = [];
    for (let page = start; page !== end + step; page += step) group.push(page);
    groups.push(group);
  }
  return { ok: true, groups };
}

/** [1,2,3,7] becomes "1-3, 7". Keeps the order given. */
export function formatPages(pages: number[], separator = ", "): string {
  const parts: string[] = [];
  let i = 0;
  while (i < pages.length) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    parts.push(j === i ? `${pages[i]}` : `${pages[i]}-${pages[j]}`);
    i = j + 1;
  }
  return parts.join(separator);
}

export function formatGroups(groups: number[][]): string {
  return groups.map((group) => formatPages(group)).join(", ");
}

export function allPages(pageCount: number): number[] {
  return Array.from({ length: pageCount }, (_, i) => i + 1);
}

export function groupsOf(pageCount: number, size: number): number[][] {
  const step = Math.max(1, Math.floor(size) || 1);
  const groups: number[][] = [];
  for (let start = 1; start <= pageCount; start += step) {
    groups.push(allPages(Math.min(step, pageCount - start + 1)).map((n) => n + start - 1));
  }
  return groups;
}

/**
 * Start a new file at `page`, or join it back if one already starts there.
 * The result always covers the whole document in order.
 */
export function toggleCut(groups: number[][], page: number, pageCount: number): number[][] {
  const starts = new Set<number>([1]);
  for (const group of groups) {
    if (group.length === 0) continue;
    const low = Math.min(...group);
    const high = Math.max(...group);
    starts.add(low);
    if (high < pageCount) starts.add(high + 1);
  }
  if (page > 1) {
    if (starts.has(page)) starts.delete(page);
    else starts.add(page);
  }
  const sorted = [...starts].sort((a, b) => a - b);
  return sorted.map((start, i) => {
    const end = i + 1 < sorted.length ? sorted[i + 1] - 1 : pageCount;
    return allPages(end - start + 1).map((n) => n + start - 1);
  });
}

export interface RegexInput {
  pattern: string;
  flags: string;
  text: string;
  /** null when the visitor isn't replacing. */
  replacement: string | null;
}

export interface GroupResult {
  /** Number, or name for a named group. */
  name: string;
  /** null when the group took no part in the match. */
  value: string | null;
  start: number;
}

export interface MatchResult {
  start: number;
  end: number;
  value: string;
  groups: GroupResult[];
}

export interface RegexOutput {
  matches: MatchResult[];
  /** True when there were more matches than the list holds. */
  more: boolean;
  replaced: string | null;
  milliseconds: number;
}

export const MAX_MATCHES = 5000;

export function runRegex({ pattern, flags, text, replacement }: RegexInput): RegexOutput {
  const started = performance.now();
  // "d" reports where each group matched.
  const regex = new RegExp(pattern, flags.includes("d") ? flags : `${flags}d`);
  const repeats = regex.global;
  const names = new Map<number, string>();
  const matches: MatchResult[] = [];
  let more = false;

  for (;;) {
    const match = regex.exec(text);
    if (!match) break;
    if (matches.length >= MAX_MATCHES) {
      more = true;
      break;
    }
    if (matches.length === 0) for (const [index, name] of groupNames(pattern)) names.set(index, name);
    const indices = match.indices;
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      value: match[0],
      groups: match.slice(1).map((value: string | undefined, i) => ({
        name: names.get(i + 1) ?? String(i + 1),
        value: value ?? null,
        start: indices?.[i + 1]?.[0] ?? -1,
      })),
    });
    if (!repeats) break;
    // An empty match would repeat forever; step past it, whole characters at a time in unicode mode.
    if (match[0] === "") {
      const wide = regex.unicode || regex.unicodeSets;
      regex.lastIndex += wide && (text.codePointAt(regex.lastIndex) ?? 0) > 0xffff ? 2 : 1;
    }
  }

  let replaced: string | null = null;
  if (replacement !== null) {
    regex.lastIndex = 0;
    replaced = text.replace(regex, replacement);
  }
  return { matches, more, replaced, milliseconds: performance.now() - started };
}

/** Number and name of each named group, read from the pattern. */
export function groupNames(pattern: string): [number, string][] {
  const names: [number, string][] = [];
  let index = 0;
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (char === "\\") i++;
    else if (char === "[") inClass = true;
    else if (char === "]") inClass = false;
    else if (char === "(" && !inClass) {
      const named = /^\(\?<([^=!>][^>]*)>/.exec(pattern.slice(i));
      if (named) names.push([++index, named[1]]);
      else if (pattern[i + 1] !== "?") index++;
    }
  }
  return names;
}

/** The browser's complaint without the pattern repeated in it, or null when the pattern is fine. */
export function regexError(pattern: string, flags: string): string | null {
  try {
    new RegExp(pattern, flags);
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid pattern";
    const reason = message.replace(/^Invalid regular expression:?\s*/i, "").replace(/^\/[\s\S]*\/[a-z]*:\s*/, "");
    return `${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`.replace(/\.\.$/, ".");
  }
}

/** Split "/ab+c/gi" into its parts. Returns null for anything else. */
export function parseLiteral(text: string): { pattern: string; flags: string } | null {
  const match = /^\/((?:[^\\/\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+)\/([dgimsuvy]*)[;,]?$/.exec(text.trim());
  if (!match || new Set(match[2]).size !== match[2].length) return null;
  return { pattern: match[1], flags: match[2] };
}

export function toLiteral(pattern: string, flags: string): string {
  return new RegExp(pattern || "(?:)", flags).toString();
}

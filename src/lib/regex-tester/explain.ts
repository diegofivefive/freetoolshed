export interface Explanation {
  /** The piece of the pattern. */
  token: string;
  text: string;
  /** How many groups it is inside. */
  depth: number;
}

const CLASSES: Record<string, string> = {
  d: "a digit (0-9)",
  D: "any character except a digit",
  w: "a letter (a-z), digit or underscore",
  W: "any character except a-z letters, digits and underscore",
  s: "a space, tab or line break",
  S: "any character except spaces, tabs and line breaks",
};

const CONTROLS: Record<string, string> = {
  n: "a line break",
  r: "a carriage return",
  t: "a tab",
  v: "a vertical tab",
  f: "a form feed",
  "0": "a null character",
};

function visible(char: string): string {
  if (char === " ") return "a space";
  if (char === "\t") return "a tab";
  if (char === "\n") return "a line break";
  return `"${char}"`;
}

/** Describe an escape at `at`; `length` is how much of the pattern it uses. */
function readEscape(pattern: string, at: number, inClass: boolean, unicode: boolean, hasNames: boolean) {
  const rest = pattern.slice(at);
  const next = pattern[at + 1];
  const result = (length: number, text: string, isAssertion = false) => ({ length, text, isAssertion });

  if (next === undefined) return result(1, "a backslash with nothing after it");
  if (next in CLASSES) return result(2, CLASSES[next]);
  if (next === "b") {
    return inClass
      ? result(2, "a backspace")
      : result(2, "The edge of a word: a word character on one side only", true);
  }
  if (next === "B" && !inClass) return result(2, "Not at the edge of a word", true);
  const property = unicode ? /^\\([pP])\{([^}]+)\}/.exec(rest) : null;
  if (property) {
    const name = property[2].replace(/^(?:Script|sc|Script_Extensions|scx)=/, "script ");
    const known: Record<string, string> = {
      L: "letter in any language",
      Letter: "letter in any language",
      Lu: "capital letter in any language",
      Ll: "lowercase letter in any language",
      N: "number in any script",
      Nd: "digit in any script",
      P: "punctuation mark",
      S: "symbol",
      Emoji: "emoji (this includes digits)",
      Emoji_Presentation: "emoji",
      Extended_Pictographic: "emoji or pictograph",
    };
    const what = known[name] ?? `character with the Unicode property ${name}`;
    return result(property[0].length, property[1] === "p" ? `a ${what}`.replace("a emoji", "an emoji") : `any character except a ${what}`);
  }
  const code =
    /^\\x([0-9a-fA-F]{2})/.exec(rest) ??
    /^\\u([0-9a-fA-F]{4})/.exec(rest) ??
    (unicode ? /^\\u\{([0-9a-fA-F]+)\}/.exec(rest) : null);
  if (code) {
    const value = parseInt(code[1], 16);
    const char = value > 32 && value <= 0x10ffff && !(value >= 0x7f && value < 0xa0) ? ` (${String.fromCodePoint(value)})` : "";
    return result(code[0].length, `the character U+${code[1].toUpperCase().padStart(4, "0")}${char}`);
  }
  const control = /^\\c([A-Za-z])/.exec(rest);
  if (control) return result(3, `the control character Ctrl+${control[1].toUpperCase()}`);
  if (next in CONTROLS) return result(2, CONTROLS[next]);
  if (!inClass) {
    const named = hasNames || unicode ? /^\\k<([^>]+)>/.exec(rest) : null;
    if (named) return result(named[0].length, `the same text that group "${named[1]}" matched`);
    const numbered = /^\\([1-9]\d*)/.exec(rest);
    if (numbered) return result(numbered[0].length, `the same text that group ${numbered[1]} matched`);
  }
  const char = String.fromCodePoint(pattern.codePointAt(at + 1) ?? 0);
  return result(1 + char.length, visible(char));
}

/** Where the class that opens at `at` ends. Classes can nest in "v" mode. */
function classEnd(pattern: string, at: number, sets: boolean): number {
  let depth = 0;
  for (let i = at; i < pattern.length; i++) {
    if (pattern[i] === "\\") i++;
    else if (pattern[i] === "[" && (sets || i === at)) depth++;
    else if (pattern[i] === "]" && --depth === 0) return i + 1;
  }
  return pattern.length;
}

function describeClass(token: string, unicode: boolean, sets: boolean): string {
  const negated = token[1] === "^";
  const body = token.slice(negated ? 2 : 1, -1);
  if (sets && /&&|--|\[/.test(body)) {
    return `One character from a set built with set operations${negated ? ", inverted" : ""}`;
  }
  if (!body) return negated ? "Any character at all, including line breaks" : "Nothing: an empty set never matches";
  const items: string[] = [];
  const single = (at: number) => {
    if (body[at] === "\\") {
      const escape = readEscape(body, at, true, unicode, false);
      return { length: escape.length, text: escape.text, raw: body.slice(at, at + escape.length) };
    }
    const char = unicode ? String.fromCodePoint(body.codePointAt(at) ?? 0) : body[at];
    return { length: char.length, text: visible(char), raw: char };
  };
  for (let i = 0; i < body.length; ) {
    const first = single(i);
    i += first.length;
    if (body[i] === "-" && i + 1 < body.length) {
      const last = single(i + 1);
      i += 1 + last.length;
      const common: Record<string, string> = { "a-z": "a lowercase letter a-z", "A-Z": "a capital A-Z", "0-9": "a digit 0-9" };
      const range = `${first.raw}-${last.raw}`;
      items.push(common[range] ?? `anything from ${first.raw} to ${last.raw}`);
    } else {
      items.push(first.text);
    }
  }
  const unique = [...new Set(items)];
  const list =
    unique.length === 1 ? unique[0] : `${unique.slice(0, -1).join(", ")} or ${unique[unique.length - 1]}`;
  return negated ? `Any one character except ${list}` : `One character: ${list}`;
}

function describeQuantifier(quantifier: string): string {
  const core = quantifier.length > 1 && quantifier.endsWith("?") ? quantifier.slice(0, -1) : quantifier;
  const lazy = core !== quantifier;
  const range = /^\{(\d+)(,?)(\d*)\}$/.exec(core);
  let text: string;
  if (core === "*") text = "zero or more times";
  else if (core === "+") text = "one or more times";
  else if (core === "?") text = "zero or one time, so it is optional";
  else if (range && !range[2]) text = `exactly ${range[1]} ${range[1] === "1" ? "time" : "times"}`;
  else if (range && !range[3]) text = `${range[1]} or more times`;
  else if (range) text = `${range[1]} to ${range[3]} times`;
  else text = "";
  return `${text}${lazy ? ", as few as possible" : ""}`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Explain a valid pattern piece by piece. */
export function explainRegex(pattern: string, flags: string): Explanation[] {
  const sets = flags.includes("v");
  const unicode = sets || flags.includes("u");
  const hasNames = /\(\?<[^=!]/.test(pattern);
  const result: Explanation[] = [];
  const closers: string[] = [];
  let group = 0;
  let at = 0;

  const readQuantifier = (): string => /^(?:[*+?]|\{\d+(?:,\d*)?\})\??/.exec(pattern.slice(at))?.[0] ?? "";
  const add = (token: string, text: string) => {
    const quantifier = readQuantifier();
    at += quantifier.length;
    result.push({
      token: token + quantifier,
      text: capital(quantifier ? `${text}, ${describeQuantifier(quantifier)}` : text),
      depth: closers.length,
    });
  };

  while (at < pattern.length) {
    const char = pattern[at];
    if (char === "(") {
      const rest = pattern.slice(at);
      const named = /^\(\?<([^=!>][^>]*)>/.exec(rest);
      const modifiers = /^\(\?([ims]*)(?:-([ims]+))?:/.exec(rest);
      const looks: [string, string, string][] = [
        ["(?=", "Only if this follows (it isn't part of the match)", "end of the look ahead"],
        ["(?!", "Only if this does not follow", "end of the look ahead"],
        ["(?<=", "Only if this comes just before (it isn't part of the match)", "end of the look behind"],
        ["(?<!", "Only if this does not come just before", "end of the look behind"],
      ];
      const look = looks.find(([open]) => rest.startsWith(open));
      let open = "(";
      let text: string;
      let close: string;
      if (named) {
        group++;
        open = named[0];
        text = `Start of group ${group}, named "${named[1]}"`;
        close = `end of group "${named[1]}"`;
      } else if (look) {
        [open, text, close] = look;
      } else if (modifiers) {
        open = modifiers[0];
        const changes = [
          modifiers[1] && `with ${modifiers[1].split("").join(", ")} on`,
          modifiers[2] && `with ${modifiers[2].split("").join(", ")} off`,
        ].filter(Boolean);
        text = `Start of a group that isn't captured${changes.length ? `, ${changes.join(" and ")}` : ""}`;
        close = "end of the group";
      } else {
        group++;
        text = `Start of group ${group}, which is captured`;
        close = `end of group ${group}`;
      }
      at += open.length;
      result.push({ token: open, text, depth: closers.length });
      closers.push(close);
      continue;
    }
    if (char === ")") {
      const close = closers.pop() ?? "end of a group";
      at++;
      const quantifier = readQuantifier();
      at += quantifier.length;
      result.push({
        token: `)${quantifier}`,
        text: capital(quantifier ? `${close}; the whole group matches ${describeQuantifier(quantifier)}` : close),
        depth: closers.length,
      });
      continue;
    }
    if (char === "|") {
      at++;
      result.push({ token: "|", text: "Or: match what is before this, or else what comes after", depth: closers.length });
      continue;
    }
    if (char === "^" || char === "$") {
      at++;
      const lines = flags.includes("m");
      const place = char === "^" ? "start" : "end";
      result.push({ token: char, text: `The ${place} of ${lines ? "a line" : "the text"}`, depth: closers.length });
      continue;
    }
    if (char === ".") {
      at++;
      add(".", flags.includes("s") ? "any character, including line breaks" : "any character except a line break");
      continue;
    }
    if (char === "[") {
      const end = classEnd(pattern, at, sets);
      const token = pattern.slice(at, end);
      at = end;
      add(token, describeClass(token, unicode, sets));
      continue;
    }
    if (char === "\\") {
      const escape = readEscape(pattern, at, false, unicode, hasNames);
      const token = pattern.slice(at, at + escape.length);
      const plain = /^"(.+)"$/.test(escape.text);
      // Escaped punctuation joins the plain text around it, handled below.
      if (!plain) {
        at += escape.length;
        if (escape.isAssertion) result.push({ token, text: escape.text, depth: closers.length });
        else add(token, escape.text);
        continue;
      }
    }

    // A run of plain characters. The last one stands alone if something repeats it.
    let token = "";
    let text = "";
    while (at < pattern.length && !"()|^$.[".includes(pattern[at])) {
      let piece: string;
      let literal: string;
      if (pattern[at] === "\\") {
        const escape = readEscape(pattern, at, false, unicode, hasNames);
        const plain = /^"(.+)"$/.exec(escape.text);
        if (!plain || escape.isAssertion) break;
        piece = pattern.slice(at, at + escape.length);
        literal = plain[1];
      } else {
        piece = unicode ? String.fromCodePoint(pattern.codePointAt(at) ?? 0) : pattern[at];
        literal = piece;
      }
      const after = pattern.slice(at + piece.length);
      const repeated = /^(?:[*+?]|\{\d+(?:,\d*)?\})/.test(after);
      if (repeated && token) break;
      at += piece.length;
      token += piece;
      text += literal;
      if (repeated) break;
    }
    if (!token) {
      // Not reachable for a valid pattern, but never loop forever.
      token = pattern[at++];
      text = token;
    }
    add(token, text.length === 1 ? visible(text) : `the text "${text}"`);
  }
  return result;
}

/** A change to the text: replace start..end with `text`, then select from `select[0]` to `select[1]`. */
export interface Edit {
  start: number;
  end: number;
  text: string;
  select: [number, number];
}

export interface Selection {
  value: string;
  start: number;
  end: number;
}

export type Command =
  | "bold"
  | "italic"
  | "strike"
  | "code"
  | "link"
  | "image"
  | "h1"
  | "h2"
  | "h3"
  | "quote"
  | "bullets"
  | "numbers"
  | "tasks"
  | "codeblock"
  | "table"
  | "rule";

const INLINE: Partial<Record<Command, [mark: string, sample: string]>> = {
  bold: ["**", "bold text"],
  italic: ["_", "italic text"],
  strike: ["~~", "struck text"],
  code: ["`", "code"],
};

const LINE: Partial<Record<Command, { own: RegExp; prefix: (index: number) => string }>> = {
  h1: { own: /^# /, prefix: () => "# " },
  h2: { own: /^## /, prefix: () => "## " },
  h3: { own: /^### /, prefix: () => "### " },
  quote: { own: /^> ?/, prefix: () => "> " },
  bullets: { own: /^[-*+] (?!\[[ xX]\] )/, prefix: () => "- " },
  numbers: { own: /^\d+[.)] /, prefix: (i) => `${i + 1}. ` },
  tasks: { own: /^[-*+] \[[ xX]\] /, prefix: () => "- [ ] " },
};

/** Any heading or list marker, which a new one replaces. */
const ANY_MARKER = /^(?:#{1,6} |[-*+] \[[ xX]\] |[-*+] |\d+[.)] )/;

const TABLE = "| Column 1 | Column 2 |\n| --- | --- |\n| Cell | Cell |\n| Cell | Cell |";

function wrapInline({ value, start, end }: Selection, mark: string, sample: string): Edit {
  // Leave spaces at the ends outside the marks, where Markdown needs them.
  const selected = value.slice(start, end);
  const from = start + (selected.length - selected.trimStart().length);
  const to = Math.max(from, end - (selected.length - selected.trimEnd().length));
  const text = value.slice(from, to);
  const size = mark.length;

  if (value.slice(from - size, from) === mark && value.slice(to, to + size) === mark) {
    return { start: from - size, end: to + size, text, select: [from - size, to - size] };
  }
  if (text.length >= size * 2 && text.startsWith(mark) && text.endsWith(mark)) {
    const inner = text.slice(size, -size);
    return { start: from, end: to, text: inner, select: [from, from + inner.length] };
  }
  const inner = text || sample;
  return {
    start: from,
    end: to,
    text: mark + inner + mark,
    select: [from + size, from + size + inner.length],
  };
}

function toggleLines({ value, start, end }: Selection, command: Command): Edit | null {
  const rule = LINE[command];
  if (!rule) return null;
  const from = value.lastIndexOf("\n", start - 1) + 1;
  // A selection that stops at the start of a line doesn't include that line.
  const last = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const next = value.indexOf("\n", last);
  const to = next === -1 ? value.length : next;
  const lines = value.slice(from, to).split("\n");
  const filled = lines.filter((line) => line.trim());
  const remove = filled.length > 0 && filled.every((line) => rule.own.test(line.trimStart()));
  let index = 0;
  const text = lines
    .map((line) => {
      if (!line.trim() && lines.length > 1) return line;
      const indent = line.slice(0, line.length - line.trimStart().length);
      const body = line.slice(indent.length);
      if (remove) return indent + body.replace(rule.own, "");
      const bare = command === "quote" ? body : body.replace(ANY_MARKER, "");
      return indent + rule.prefix(index++) + bare;
    })
    .join("\n");
  const single = start === end;
  return {
    start: from,
    end: to,
    text,
    select: single ? [from + text.length, from + text.length] : [from, from + text.length],
  };
}

function insertBlock({ value, start, end }: Selection, block: string, select: [number, number]): Edit {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const tail = after === "" ? "\n" : after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const at = start + lead.length;
  return { start, end, text: lead + block + tail, select: [at + select[0], at + select[1]] };
}

export function applyCommand(command: Command, selection: Selection): Edit {
  const { value, start, end } = selection;
  const selected = value.slice(start, end);
  const inline = INLINE[command];
  if (inline) return wrapInline(selection, inline[0], inline[1]);
  const lines = toggleLines(selection, command);
  if (lines) return lines;

  switch (command) {
    case "link": {
      if (/^https?:\/\/\S+$/.test(selected)) {
        return { start, end, text: `[link text](${selected})`, select: [start + 1, start + 10] };
      }
      const label = selected || "link text";
      const url = start + label.length + 3;
      return { start, end, text: `[${label}](https://)`, select: [url, url + 8] };
    }
    case "image": {
      const label = selected || "description";
      const url = start + label.length + 4;
      return { start, end, text: `![${label}](https://)`, select: [url, url + 8] };
    }
    case "codeblock": {
      const code = selected || "code";
      return insertBlock(selection, `\`\`\`\n${code}\n\`\`\``, [4, 4 + code.length]);
    }
    case "table":
      return insertBlock(selection, TABLE, [2, 10]);
    default:
      return insertBlock({ value, start: end, end }, "---", [3, 3]);
  }
}

/** What Enter does inside a list or quote: carry the marker on, or end the list on an empty item. */
export function continueList({ value, start, end }: Selection): Edit | null {
  if (start !== end) return null;
  const from = value.lastIndexOf("\n", start - 1) + 1;
  const line = value.slice(from, start);
  const match = /^(\s*)(?:([-*+])( \[[ xX]\])?|(\d+)([.)])|(>))( +|$)/.exec(line);
  if (!match) return null;
  const [whole, indent, bullet, task, digits, dot, quote] = match;
  if (line.length === whole.length) {
    // "-" alone may be the start of something else, such as a rule.
    if (!match[7]) return null;
    return { start: from, end: start, text: "", select: [from, from] };
  }
  const marker = quote ? "> " : bullet ? `${bullet} ${task ? "[ ] " : ""}` : `${Number(digits) + 1}${dot} `;
  const text = `\n${indent}${marker}`;
  return { start, end, text, select: [start + text.length, start + text.length] };
}

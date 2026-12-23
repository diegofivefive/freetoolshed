import { buildOutline, lineText, type OutlineBlock } from "./outline";
import type { ResumeData } from "./types";

function blockText(block: OutlineBlock): string {
  switch (block.kind) {
    case "text":
      return block.paragraphs.map(lineText).join("\n");
    case "list":
      return block.items.map(({ name, level }) => (level ? `${name} (${level})` : name)).join(", ");
    case "entries":
      return block.entries
        .map((entry) =>
          [
            entry.title,
            entry.detail,
            entry.aside,
            entry.link?.text ?? "",
            ...entry.paragraphs.map(lineText),
            ...entry.bullets.map((bullet) => `- ${lineText(bullet)}`),
          ]
            .filter(Boolean)
            .join("\n"),
        )
        .join("\n\n");
  }
}

/** For pasting into application forms. */
export function resumeToText(data: ResumeData): string {
  const { name, title, contacts, blocks } = buildOutline(data);
  const header = [name, title, ...contacts.map((contact) => contact.text)].filter(Boolean).join("\n");
  return [header, ...blocks.map((block) => `${block.label.toUpperCase()}\n${blockText(block)}`)].filter(Boolean).join("\n\n") + "\n";
}

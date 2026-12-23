import { getSectionLabel, LANGUAGE_LEVELS, SKILL_LEVELS } from "./constants";
import { formatDateRange, formatResumeDate } from "./format";
import { richLines, safeLink, type RichSegment } from "./rich-text";
import type { ResumeData, ResumeSection, SectionType } from "./types";

/**
 * The filled-in parts of a resume in printing order. PDF, Word, plain text and the
 * keyword check all read this, so they always hold the same content.
 */

export interface Contact {
  text: string;
  url: string | null;
}

export interface OutlineEntry {
  /** Bold first line. */
  title: string;
  /** Dates, on the right. */
  aside: string;
  /** Second line, e.g. employer and place. */
  detail: string;
  /** Printed address. */
  link: Contact | null;
  paragraphs: RichSegment[][];
  bullets: RichSegment[][];
}

interface BlockBase {
  id: string;
  type: SectionType;
  label: string;
}

export type OutlineBlock =
  | (BlockBase & { kind: "text"; paragraphs: RichSegment[][] })
  | (BlockBase & { kind: "list"; items: { name: string; level: string }[] })
  | (BlockBase & { kind: "entries"; entries: OutlineEntry[] });

export interface ResumeOutline {
  name: string;
  title: string;
  contacts: Contact[];
  blocks: OutlineBlock[];
}

const join = (parts: string[], separator: string): string =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(separator);

const webLink = (value: string): Contact | null => {
  const url = value.trim();
  return url ? { text: url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""), url: safeLink(url) } : null;
};

const entry = (parts: Partial<OutlineEntry>): OutlineEntry => {
  const full = { title: "", aside: "", detail: "", link: null, paragraphs: [], bullets: [], ...parts };
  // Without a title the second line moves up.
  return full.title ? full : { ...full, title: full.detail, detail: "" };
};

const levelOf = (levels: readonly { value: string; label: string }[], value: string) =>
  levels.find((level) => level.value === value)?.label ?? "";

function toBlock(section: ResumeSection, { dateFormat, showSkillLevels }: ResumeData["settings"]): OutlineBlock | null {
  const base = { id: section.id, type: section.type, label: getSectionLabel(section) };
  const day = (value: string) => formatResumeDate(value, dateFormat);
  const entries = (list: OutlineEntry[]): OutlineBlock | null => {
    const filled = list.filter((e) => e.title || e.link || e.paragraphs.length > 0 || e.bullets.length > 0);
    return filled.length > 0 ? { ...base, kind: "entries", entries: filled } : null;
  };
  const names = (list: { name: string; level: string }[]): OutlineBlock | null => {
    const filled = list.map((item) => ({ ...item, name: item.name.trim() })).filter((item) => item.name);
    return filled.length > 0 ? { ...base, kind: "list", items: filled } : null;
  };

  switch (section.type) {
    case "summary": {
      const paragraphs = richLines(section.content);
      return paragraphs.length > 0 ? { ...base, kind: "text", paragraphs } : null;
    }
    case "skills":
      return names(
        section.items.map(({ name, proficiency }) => ({
          name,
          level: showSkillLevels ? levelOf(SKILL_LEVELS, proficiency).toLowerCase() : "",
        })),
      );
    case "languages":
      return names(
        section.items.map(({ name, proficiency }) => ({ name, level: levelOf(LANGUAGE_LEVELS, proficiency).toLowerCase() })),
      );
    case "experience":
      return entries(
        section.items.map((item) =>
          entry({
            title: item.title.trim(),
            aside: formatDateRange(item.startDate, item.endDate, item.isCurrentRole, dateFormat),
            detail: join([item.company, item.location], " | "),
            bullets: item.bullets.flatMap((bullet) => {
              const lines = richLines(bullet);
              // A break inside a bullet reads as a space.
              return lines.length > 0 ? [lines.flatMap((line, i) => (i > 0 ? [{ ...line[0], text: " " }, ...line] : line))] : [];
            }),
          }),
        ),
      );
    case "education":
      return entries(
        section.items.map((item) =>
          entry({
            title: join([item.degree, item.field], " in "),
            aside: formatDateRange(item.startDate, item.endDate, false, dateFormat),
            detail: join([item.school, item.gpa && `GPA: ${item.gpa}`], " | "),
            paragraphs: richLines(item.description),
          }),
        ),
      );
    case "certifications":
      return entries(
        section.items.map((item) =>
          entry({ title: item.name.trim(), aside: day(item.date), detail: item.issuer.trim(), link: webLink(item.url) }),
        ),
      );
    case "projects":
      return entries(
        section.items.map((item) =>
          entry({
            title: item.name.trim(),
            detail: join(item.technologies, ", "),
            link: webLink(item.url),
            paragraphs: richLines(item.description),
          }),
        ),
      );
    case "volunteer":
      return entries(
        section.items.map((item) =>
          entry({
            title: item.role.trim(),
            aside: formatDateRange(item.startDate, item.endDate, false, dateFormat),
            detail: item.organization.trim(),
            paragraphs: richLines(item.description),
          }),
        ),
      );
    case "awards":
      return entries(
        section.items.map((item) =>
          entry({ title: item.title.trim(), aside: day(item.date), detail: item.issuer.trim(), paragraphs: richLines(item.description) }),
        ),
      );
    case "publications":
      return entries(
        section.items.map((item) =>
          entry({ title: item.title.trim(), aside: day(item.date), detail: item.publisher.trim(), link: webLink(item.url) }),
        ),
      );
    case "references":
      return entries(
        section.items.map((item) =>
          entry({
            title: item.name.trim(),
            detail: join([item.title, item.company], ", "),
            paragraphs: [join([item.email, item.phone], " | ")]
              .filter(Boolean)
              .map((text) => [{ text, bold: false, italic: false, link: null }]),
          }),
        ),
      );
    case "custom":
      return entries(
        section.items.map((item) =>
          entry({
            title: item.title.trim(),
            aside: day(item.date),
            detail: item.subtitle.trim(),
            paragraphs: richLines(item.description),
          }),
        ),
      );
  }
}

export function buildOutline({ personalInfo, sections, settings }: ResumeData): ResumeOutline {
  const { name, title, email, phone, location, website, linkedin } = personalInfo;
  const contacts = [
    email.trim() ? { text: email.trim(), url: safeLink(email) } : null,
    phone.trim() ? { text: phone.trim(), url: null } : null,
    location.trim() ? { text: location.trim(), url: null } : null,
    webLink(website),
    webLink(linkedin),
  ].filter((contact): contact is Contact => contact !== null);
  return {
    name: name.trim(),
    title: title.trim(),
    contacts,
    blocks: sections
      .filter((section) => section.visible)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((section) => toBlock(section, settings))
      .filter((block): block is OutlineBlock => block !== null),
  };
}

export const lineText = (line: RichSegment[]): string => line.map((segment) => segment.text).join("").replace(/ +/g, " ").trim();

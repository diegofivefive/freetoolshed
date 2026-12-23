import {
  asBoolean,
  asColor,
  asImage,
  asNumber,
  asOneOf,
  asRecord,
  asString,
  newId,
  type Raw,
} from "@/lib/document/coerce";
import { readJson, writeJson } from "@/lib/document/local-store";
import { isPaperSize } from "@/lib/document/paper";
import {
  createDefaultResumeData,
  createDefaultSettings,
  createItem,
  DATE_FORMAT_OPTIONS,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  LANGUAGE_LEVELS,
  LINE_SPACING_OPTIONS,
  MARGIN_OPTIONS,
  SECTION_SPACING_OPTIONS,
  SECTION_TYPES,
  SKILL_LEVELS,
  TEMPLATE_OPTIONS,
} from "./constants";
import { cleanRichText } from "./rich-text";
import type {
  ListSectionType,
  ResumeData,
  ResumeDefaults,
  ResumeExportEnvelope,
  ResumeItem,
  ResumeSection,
  ResumeSettings,
  SavedResume,
  SectionType,
} from "./types";

const DRAFT_KEY = "freetoolshed-resume-draft";
const HISTORY_KEY = "freetoolshed-resume-history";
const DEFAULTS_KEY = "freetoolshed-resume-defaults";

// ── Migration ─────────────────────────────────────────────────

const RICH_FIELDS = new Set(["description", "bullets"]);
const values = <T extends string>(options: readonly { value: T }[]): T[] => options.map((option) => option.value);

/** Read an item field by field, using an empty one of the same type as the pattern. */
function migrateItem(type: ListSectionType, value: unknown): ResumeItem {
  const raw = asRecord(value);
  const empty = createItem(type);
  const fields = Object.entries(empty).map(([key, blank]) => {
    const found = raw[key];
    if (key === "id") return [key, asString(found) || blank];
    if (key === "proficiency") {
      return [key, asOneOf<string>(found, type === "skills" ? values(SKILL_LEVELS) : values(LANGUAGE_LEVELS), blank as string)];
    }
    if (typeof blank === "boolean") return [key, asBoolean(found, blank)];
    const read = (entry: unknown) => (RICH_FIELDS.has(key) ? cleanRichText(asString(entry)) : asString(entry));
    if (Array.isArray(blank)) return [key, Array.isArray(found) ? found.map(read) : blank];
    return [key, read(found)];
  });
  return Object.fromEntries(fields) as ResumeItem;
}

function migrateSection(value: unknown, index: number): ResumeSection | null {
  const raw = asRecord(value);
  if (!SECTION_TYPES.includes(raw.type as SectionType)) return null;
  const type = raw.type as SectionType;
  const base = {
    id: asString(raw.id) || newId(),
    visible: asBoolean(raw.visible, true),
    sortOrder: asNumber(raw.sortOrder, index),
  };
  if (type === "summary") return { ...base, type, content: cleanRichText(asString(raw.content)) };
  const items = Array.isArray(raw.items) ? raw.items.map((item) => migrateItem(type, item)) : [];
  return { ...base, type, items, ...(type === "custom" && { title: asString(raw.title) }) } as ResumeSection;
}

function migrateSettings(value: unknown): ResumeSettings {
  const raw = asRecord(value);
  const base = createDefaultSettings();
  return {
    // What a resume looked like before these were stored.
    template: asOneOf(raw.template, values(TEMPLATE_OPTIONS), "modern"),
    accentColor: asColor(raw.accentColor, "#3b82f6"),
    showSkillLevels: asBoolean(raw.showSkillLevels, true),
    fontFamily: asOneOf(raw.fontFamily, values(FONT_OPTIONS), base.fontFamily),
    dateFormat: asOneOf(raw.dateFormat, values(DATE_FORMAT_OPTIONS), base.dateFormat),
    fontSize: asOneOf(raw.fontSize, values(FONT_SIZE_OPTIONS), base.fontSize),
    marginSize: asOneOf(raw.marginSize, values(MARGIN_OPTIONS), base.marginSize),
    sectionSpacing: asOneOf(raw.sectionSpacing, values(SECTION_SPACING_OPTIONS), base.sectionSpacing),
    lineSpacing: asOneOf(raw.lineSpacing, values(LINE_SPACING_OPTIONS), base.lineSpacing),
    paperSize: isPaperSize(raw.paperSize) ? raw.paperSize : base.paperSize,
  };
}

/** Bring any saved resume up to the current shape. */
export function migrateResumeData(input: unknown): ResumeData {
  const raw = asRecord(input);
  const info = asRecord(raw.personalInfo);
  const sections = Array.isArray(raw.sections)
    ? raw.sections
        .map(migrateSection)
        .filter((section): section is ResumeSection => section !== null)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((section, sortOrder) => ({ ...section, sortOrder }))
    : createDefaultResumeData().sections;
  return {
    personalInfo: {
      name: asString(info.name),
      title: asString(info.title),
      email: asString(info.email),
      phone: asString(info.phone),
      location: asString(info.location),
      website: asString(info.website),
      linkedin: asString(info.linkedin),
      photoUrl: asImage(info.photoUrl),
    },
    sections,
    settings: migrateSettings(raw.settings),
  };
}

// ── Draft ─────────────────────────────────────────────────────

/** False when the browser refused, e.g. because storage is full. */
export const saveDraft = (data: ResumeData): boolean => writeJson(DRAFT_KEY, data);

export function loadDraft(): ResumeData | null {
  const raw = readJson(DRAFT_KEY);
  return raw ? migrateResumeData(raw) : null;
}

// ── History ───────────────────────────────────────────────────

function migrateSaved(entry: unknown): SavedResume {
  const raw = asRecord(entry);
  const now = new Date().toISOString();
  return {
    id: asString(raw.id) || newId(),
    name: asString(raw.name),
    data: migrateResumeData(raw.data),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now),
  };
}

export function loadHistory(): SavedResume[] {
  const raw = readJson(HISTORY_KEY);
  return Array.isArray(raw) ? raw.map(migrateSaved) : [];
}

/** The same name is updated in place. Null when storage is full. */
export function saveToHistory(data: ResumeData, name: string): { saved: SavedResume; updated: boolean } | null {
  const history = loadHistory();
  const now = new Date().toISOString();
  const existing = history.find((entry) => entry.name === name);
  const saved: SavedResume = {
    id: existing?.id ?? newId(),
    name,
    data,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  return writeJson(HISTORY_KEY, [saved, ...history.filter((entry) => entry !== existing)])
    ? { saved, updated: Boolean(existing) }
    : null;
}

export function deleteFromHistory(id: string): void {
  writeJson(HISTORY_KEY, loadHistory().filter((entry) => entry.id !== id));
}

export function mergeIntoHistory(resumes: SavedResume[]): { added: number; skipped: number } | null {
  const history = loadHistory();
  const known = new Set(history.map((entry) => entry.id));
  const fresh = resumes.filter((entry) => !known.has(entry.id));
  if (fresh.length > 0 && !writeJson(HISTORY_KEY, [...fresh, ...history])) return null;
  return { added: fresh.length, skipped: resumes.length - fresh.length };
}

// ── Design defaults for new resumes ───────────────────────────

export const saveDefaults = ({ settings }: ResumeData): boolean =>
  writeJson(DEFAULTS_KEY, { settings } satisfies ResumeDefaults);

export function createNewResume(): ResumeData {
  const fresh = createDefaultResumeData();
  const raw = readJson(DEFAULTS_KEY);
  return raw ? { ...fresh, settings: migrateSettings(asRecord(raw).settings) } : fresh;
}

// ── JSON export and import ────────────────────────────────────

export function exportJson(resumes: SavedResume[]): string {
  const envelope: ResumeExportEnvelope = {
    tool: "freetoolshed-resume-builder",
    version: 1,
    exportedAt: new Date().toISOString(),
    resumes,
  };
  return JSON.stringify(envelope, null, 2);
}

export function wrapCurrent(data: ResumeData, name: string): SavedResume {
  const now = new Date().toISOString();
  return { id: newId(), name, data, createdAt: now, updatedAt: now };
}

export type ImportResult = { success: true; resumes: SavedResume[] } | { success: false; error: string };

export function parseImportedJson(json: string): ImportResult {
  let parsed: Raw;
  try {
    parsed = asRecord(JSON.parse(json));
  } catch {
    return { success: false, error: "That file isn't valid JSON. Choose a backup exported from this tool." };
  }
  if (parsed.tool !== "freetoolshed-resume-builder" || !Array.isArray(parsed.resumes)) {
    return { success: false, error: "That file isn't a resume backup. Choose a file exported from this tool." };
  }
  const resumes = parsed.resumes.filter((entry) => asRecord(asRecord(entry).data).personalInfo).map(migrateSaved);
  return resumes.length > 0 ? { success: true, resumes } : { success: false, error: "That backup has no resumes in it." };
}

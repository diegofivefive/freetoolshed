import { newId } from "@/lib/document/coerce";
import { defaultPaperSize } from "@/lib/document/paper";
import type {
  LanguageProficiency,
  ListSectionType,
  ResumeData,
  ResumeDateFormat,
  ResumeFontFamily,
  ResumeFontSize,
  ResumeItem,
  ResumeLineSpacing,
  ResumeMarginSize,
  ResumeSection,
  ResumeSectionSpacing,
  ResumeSettings,
  ResumeTemplateName,
  SectionType,
  SkillProficiency,
} from "./types";

export { ACCENT_PRESETS } from "@/lib/invoice/constants";

// ── Sections ─────────────────────────────────────────────────

/** Headings printed on the resume. Hiring software looks for these usual names. */
export const SECTION_LABELS: Record<SectionType, string> = {
  summary: "Professional Summary",
  experience: "Work Experience",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  languages: "Languages",
  projects: "Projects",
  volunteer: "Volunteer Experience",
  awards: "Awards & Honors",
  publications: "Publications",
  references: "References",
  custom: "Custom Section",
};

export const SECTION_TYPES = Object.keys(SECTION_LABELS) as SectionType[];

export const getSectionLabel = (section: ResumeSection): string =>
  section.type === "custom" ? section.title.trim() || SECTION_LABELS.custom : SECTION_LABELS[section.type];

// ── Options ──────────────────────────────────────────────────

export const SKILL_LEVELS: { label: string; value: SkillProficiency }[] = [
  { label: "Beginner", value: "beginner" },
  { label: "Intermediate", value: "intermediate" },
  { label: "Advanced", value: "advanced" },
  { label: "Expert", value: "expert" },
];

export const LANGUAGE_LEVELS: { label: string; value: LanguageProficiency }[] = [
  { label: "Basic", value: "basic" },
  { label: "Conversational", value: "conversational" },
  { label: "Professional", value: "professional" },
  { label: "Native / fluent", value: "native" },
];

export const TEMPLATE_OPTIONS: { value: ResumeTemplateName; label: string; description: string }[] = [
  { value: "professional", label: "Professional", description: "One column, contact on the right" },
  { value: "classic", label: "Classic", description: "One column, centered name" },
  { value: "minimal", label: "Minimal", description: "One column, no color" },
  { value: "compact", label: "Compact", description: "One column, small type" },
  { value: "bold", label: "Bold", description: "One column, large name" },
  { value: "elegant", label: "Elegant", description: "One column, centered headings" },
  { value: "executive", label: "Executive", description: "One column, color banner" },
  { value: "timeline", label: "Timeline", description: "One column, dots and line" },
  { value: "technical", label: "Technical", description: "Headings in the margin" },
  { value: "modern", label: "Modern", description: "Color sidebar on the left" },
  { value: "creative", label: "Creative", description: "Color sidebar on the right" },
  { value: "columns", label: "Columns", description: "Two equal columns" },
];

/** Text in two columns can be read in the wrong order by hiring software. */
export const TWO_COLUMN_TEMPLATES: ReadonlySet<ResumeTemplateName> = new Set(["modern", "creative", "columns"]);

/** Only the sidebar templates have a place for a photo. */
export const PHOTO_TEMPLATES: ReadonlySet<ResumeTemplateName> = new Set(["modern", "creative"]);

export const FONT_OPTIONS: { label: string; value: ResumeFontFamily }[] = [
  { label: "Helvetica (sans serif)", value: "helvetica" },
  { label: "Times (serif)", value: "times" },
  { label: "Courier (monospace)", value: "courier" },
];

export const FONT_SIZE_OPTIONS: { label: string; value: ResumeFontSize; bodyPt: number; headingPt: number }[] = [
  { label: "Small", value: "compact", bodyPt: 9, headingPt: 12 },
  { label: "Medium", value: "standard", bodyPt: 10, headingPt: 14 },
  { label: "Large", value: "spacious", bodyPt: 11, headingPt: 16 },
];

export const DATE_FORMAT_OPTIONS: { label: string; value: ResumeDateFormat }[] = [
  { label: "Jan 2024", value: "Month YYYY" },
  { label: "01/2024", value: "MM/YYYY" },
  { label: "2024", value: "YYYY" },
];

export const MARGIN_OPTIONS: { label: string; value: ResumeMarginSize; scale: number }[] = [
  { label: "Narrow", value: "narrow", scale: 0.65 },
  { label: "Normal", value: "normal", scale: 1 },
  { label: "Wide", value: "wide", scale: 1.35 },
];

export const SECTION_SPACING_OPTIONS: { label: string; value: ResumeSectionSpacing; scale: number }[] = [
  { label: "Tight", value: "compact", scale: 0.5 },
  { label: "Normal", value: "normal", scale: 1 },
  { label: "Relaxed", value: "relaxed", scale: 1.6 },
];

export const LINE_SPACING_OPTIONS: { label: string; value: ResumeLineSpacing; scale: number }[] = [
  { label: "Tight", value: "tight", scale: 0.87 },
  { label: "Normal", value: "normal", scale: 1 },
  { label: "Relaxed", value: "relaxed", scale: 1.2 },
];

// ── New resumes ──────────────────────────────────────────────

export const createDefaultSettings = (locale?: string): ResumeSettings => ({
  template: "professional",
  accentColor: "#27587c",
  fontFamily: "helvetica",
  dateFormat: "Month YYYY",
  fontSize: "standard",
  marginSize: "normal",
  sectionSpacing: "normal",
  lineSpacing: "normal",
  paperSize: defaultPaperSize(undefined, locale),
  showSkillLevels: false,
});

export function createItem(type: ListSectionType, id = newId()): ResumeItem {
  switch (type) {
    case "experience":
      return { id, company: "", title: "", startDate: "", endDate: "", isCurrentRole: false, location: "", bullets: [""] };
    case "education":
      return { id, school: "", degree: "", field: "", startDate: "", endDate: "", gpa: "", description: "" };
    case "skills":
      return { id, name: "", proficiency: "intermediate" };
    case "certifications":
      return { id, name: "", issuer: "", date: "", url: "" };
    case "languages":
      return { id, name: "", proficiency: "conversational" };
    case "projects":
      return { id, name: "", url: "", description: "", technologies: [] };
    case "volunteer":
      return { id, organization: "", role: "", startDate: "", endDate: "", description: "" };
    case "awards":
      return { id, title: "", issuer: "", date: "", description: "" };
    case "publications":
      return { id, title: "", publisher: "", date: "", url: "" };
    case "references":
      return { id, name: "", title: "", company: "", email: "", phone: "" };
    case "custom":
      return { id, title: "", subtitle: "", date: "", description: "" };
  }
}

export function createSection(type: SectionType, title = ""): ResumeSection {
  const base = { id: newId(), visible: true, sortOrder: 0 };
  if (type === "summary") return { ...base, type, content: "" };
  const items = [createItem(type)];
  return { ...base, type, items, ...(type === "custom" && { title }) } as ResumeSection;
}

export function createDefaultResumeData(locale?: string): ResumeData {
  return {
    personalInfo: { name: "", title: "", email: "", phone: "", location: "", website: "", linkedin: "", photoUrl: null },
    sections: (["summary", "experience", "education", "skills"] as const).map((type, sortOrder) => ({
      ...createSection(type),
      sortOrder,
    })),
    settings: createDefaultSettings(locale),
  };
}

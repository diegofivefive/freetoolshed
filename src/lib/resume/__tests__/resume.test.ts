import { strFromU8, unzipSync } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkAtsMatch, checkReadability, extractKeywords } from "../ats-checker";
import { createDefaultResumeData, createItem, createSection, TEMPLATE_OPTIONS } from "../constants";
import { resumeToDocx } from "../export-docx";
import { resumeToText } from "../export-text";
import { formatDateRange, formatResumeDate } from "../format";
import { buildOutline } from "../outline";
import { isFilled, resumeReducer } from "../reducer";
import { renderResumePdf, resumeFileName } from "../render";
import { cleanRichText, parseRichText, richLines, richToPlain, safeLink } from "../rich-text";
import { SAMPLE_RESUME } from "../sample";
import { validateResume } from "../schema";
import {
  createNewResume,
  exportJson,
  loadDraft,
  loadHistory,
  mergeIntoHistory,
  migrateResumeData,
  parseImportedJson,
  saveDefaults,
  saveDraft,
  saveToHistory,
} from "../storage";
import type { CustomSection, ExperienceSection, ResumeAction, ResumeData, ResumeItem } from "../types";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});

const run = (state: ResumeData, ...actions: ResumeAction[]) => actions.reduce(resumeReducer, state);

/** As saved by the first version of the tool. */
const LEGACY = {
  personalInfo: { name: "Ana Reyes", title: "Engineer", email: "ana@example.com", phone: "", location: "", website: "", linkedin: "", photoUrl: null },
  sections: [
    { id: "b", type: "custom", visible: true, sortOrder: 5, title: "Hobbies", items: [{ id: "c1", title: "Chess", subtitle: "", date: "2020-05", description: "<b>Club</b> lead" }] },
    { id: "a", type: "experience", visible: true, sortOrder: 1, items: [{ id: "e1", company: "Acme", title: "Dev", startDate: "2020-01", endDate: "", isCurrentRole: true, location: "", bullets: ["Built <i>things</i>"] }] },
    { id: "s", type: "skills", visible: false, sortOrder: 2, items: [{ id: "k1", name: "C++", proficiency: "expert" }] },
  ],
  settings: { template: "elegant", accentColor: "#f43f5e", fontFamily: "times", dateFormat: "YYYY", fontSize: "compact" },
};

describe("saved resumes", () => {
  it("keeps everything in an old draft, including custom titles", () => {
    store.set("freetoolshed-resume-draft", JSON.stringify(LEGACY));
    const data = loadDraft()!;
    expect(data.sections.map((section) => section.id)).toEqual(["a", "s", "b"]);
    expect((data.sections[2] as CustomSection).title).toBe("Hobbies");
    expect(data.sections[1].visible).toBe(false);
    expect(data.settings).toMatchObject({ template: "elegant", accentColor: "#f43f5e", fontFamily: "times", marginSize: "normal", showSkillLevels: true });
    expect(["letter", "a4"]).toContain(data.settings.paperSize);
  });

  it("falls back to the old look when settings are missing, and is stable", () => {
    const data = migrateResumeData({ ...LEGACY, settings: undefined });
    expect(data.settings).toMatchObject({ template: "modern", accentColor: "#3b82f6" });
    expect(migrateResumeData(data)).toEqual(data);
  });

  it("survives junk and drops unsafe markup and remote photos", () => {
    const data = migrateResumeData({
      personalInfo: { name: 5, photoUrl: "https://example.com/a.png" },
      sections: [null, { type: "nope" }, { type: "summary", content: '<img src=x onerror="alert(1)">Hi <a href="javascript:alert(1)">x</a>' }],
    });
    expect(data.personalInfo).toMatchObject({ name: "5", photoUrl: null });
    expect(data.sections).toHaveLength(1);
    expect(data.sections[0]).toMatchObject({ content: "Hi x" });
  });

  it("round-trips through draft, history and backup", () => {
    const data = migrateResumeData(LEGACY);
    saveDraft(data);
    expect(loadDraft()).toEqual(data);
    expect(saveToHistory(data, "One")?.updated).toBe(false);
    expect(saveToHistory(data, "One")?.updated).toBe(true);
    expect(loadHistory()).toHaveLength(1);
    const result = parseImportedJson(exportJson(loadHistory()));
    if (!result.success) throw new Error(result.error);
    expect(result.resumes[0].data).toEqual(data);
    expect(mergeIntoHistory(result.resumes)).toEqual({ added: 0, skipped: 1 });
    expect(parseImportedJson("{").success).toBe(false);
    expect(parseImportedJson('{"tool":"other"}').success).toBe(false);
  });

  it("starts new resumes in cobalt, or with the saved design", () => {
    expect(createNewResume().settings).toMatchObject({ accentColor: "#2348dc", showSkillLevels: false });
    saveDefaults(migrateResumeData(LEGACY));
    expect(createNewResume().settings.template).toBe("elegant");
    expect(createNewResume().personalInfo.name).toBe("");
  });
});

describe("editing", () => {
  it("moves, adds and removes sections and items", () => {
    let data = createDefaultResumeData("en-US");
    expect(data.settings.paperSize).toBe("letter");
    data = run(data, { type: "MOVE_SECTION", from: 3, to: 0 });
    expect(data.sections.map((section) => [section.type, section.sortOrder])).toEqual([["skills", 0], ["summary", 1], ["experience", 2], ["education", 3]]);
    const id = data.sections[2].id;
    const items = ["x", "y"].map((name) => createItem("experience", name));
    data = run(
      data,
      { type: "ADD_ITEMS", sectionId: id, items },
      { type: "UPDATE_ITEM", sectionId: id, itemId: "y", data: { title: "Cook" } },
      { type: "MOVE_ITEM", sectionId: id, from: 2, to: 0 },
      { type: "REMOVE_ITEM", sectionId: id, itemId: "x" },
    );
    expect((data.sections[2] as ExperienceSection).items.map((item) => item.title)).toEqual(["Cook", ""]);
    const custom = createSection("custom", "Hobbies");
    data = run(data, { type: "ADD_SECTION", section: custom }, { type: "TOGGLE_SECTION", sectionId: custom.id });
    expect(data.sections[4]).toMatchObject({ visible: false, sortOrder: 4, title: "Hobbies" });
    expect(run(data, { type: "REMOVE_SECTION", sectionId: custom.id }).sections).toHaveLength(4);
  });

  it("knows what has been filled in", () => {
    expect(createDefaultResumeData().sections.some(isFilled)).toBe(false);
    expect(SAMPLE_RESUME.sections.every(isFilled)).toBe(true);
  });

  it("asks for a name", () => {
    expect(validateResume(createDefaultResumeData())).toEqual([{ fieldId: "resume-name", message: "Add your name" }]);
    expect(validateResume(SAMPLE_RESUME)).toEqual([]);
  });
});

describe("text", () => {
  it("formats dates", () => {
    expect(formatResumeDate("2024-03", "Month YYYY")).toBe("Mar 2024");
    expect(formatResumeDate("2024-03", "MM/YYYY")).toBe("03/2024");
    expect(formatResumeDate("2024", "MM/YYYY")).toBe("2024");
    expect(formatResumeDate("-03", "YYYY")).toBe("");
    expect(formatResumeDate("Spring 2020", "YYYY")).toBe("Spring 2020");
    expect(formatDateRange("2020-01", "", true, "YYYY")).toBe("2020 – Present");
    expect(formatDateRange("2020-01", "2020-06", false, "YYYY")).toBe("2020");
  });

  it("reads and cleans rich text", () => {
    expect(parseRichText("a <b>b <i>c</i></b>")).toEqual([
      { text: "a ", bold: false, italic: false, link: null },
      { text: "b ", bold: true, italic: false, link: null },
      { text: "c", bold: true, italic: true, link: null },
    ]);
    expect(richLines("one<div>two</div><br>three")).toHaveLength(3);
    expect(richToPlain("Fish &amp; chips &lt;3")).toBe("Fish & chips <3");
    const once = cleanRichText('<span style="x">A &amp; <strong>B</strong></span><script>x</script>');
    expect(cleanRichText(once)).toBe(once);
    expect(once).not.toMatch(/span|script/);
  });

  it("only links to web and mail addresses", () => {
    expect(safeLink("example.com/a")).toBe("https://example.com/a");
    expect(safeLink("a@example.com")).toBe("mailto:a@example.com");
    expect(safeLink("javascript:alert(1)")).toBeNull();
    expect(safeLink("data:text/html,x")).toBeNull();
    expect(safeLink("hello")).toBeNull();
  });

  it("prints certification dates and addresses, and skips empty parts", () => {
    const data = createDefaultResumeData();
    const section = createSection("certifications");
    if (section.type !== "certifications") throw new Error();
    section.items = [{ id: "c", name: "CPA", issuer: "AICPA", date: "2021-04", url: "https://www.example.com/" }];
    data.sections.push(section);
    const { blocks } = buildOutline(data);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ entries: [{ title: "CPA", aside: "Apr 2021", link: { text: "example.com", url: "https://www.example.com/" } }] });
  });
});

describe("job ad match", () => {
  const withSkills = (...names: string[]): ResumeData => {
    const data = createDefaultResumeData();
    const section = data.sections[3];
    if (section.type !== "skills") throw new Error();
    section.items = names.map((name, i) => ({ id: String(i), name, proficiency: "expert" }));
    return data;
  };

  it("handles C++, C#, .NET, Node.js and slashes", () => {
    const ad = "We need C++, C#, .NET, Node.js and CI/CD.";
    expect(extractKeywords(ad).map((entry) => entry.keyword).sort()).toEqual([".net", "c#", "c++", "ci cd", "node.js"]);
    expect(checkAtsMatch(withSkills("C++", "C#", ".NET", "Node.js", "CI/CD"), ad).score).toBe(100);
    expect(checkAtsMatch(withSkills("C"), ad).score).toBe(0);
  });

  it("matches plurals and hyphens, and reads custom sections", () => {
    const data = withSkills("Front-end", "Budget");
    const custom = createSection("custom", "Extra");
    if (custom.type !== "custom") throw new Error();
    custom.items = [{ ...(createItem("custom") as (typeof custom.items)[number]), title: "Forklifts" }];
    data.sections.push(custom);
    expect(checkAtsMatch(data, "Front end budgets forklift welding")).toMatchObject({ score: 75, missing: [{ keyword: "welding" }] });
  });

  it("copes with an ad that has no keywords", () => {
    expect(checkAtsMatch(SAMPLE_RESUME, "and the 5+").score).toBe(0);
  });

  it("flags two-column templates", () => {
    expect(checkReadability(SAMPLE_RESUME).every((check) => check.ok)).toBe(true);
    const modern = { ...SAMPLE_RESUME, settings: { ...SAMPLE_RESUME.settings, template: "modern" as const } };
    expect(checkReadability(modern).filter((check) => !check.ok)).toHaveLength(1);
  });
});

describe("exports", () => {
  const long: ResumeData = {
    ...SAMPLE_RESUME,
    sections: SAMPLE_RESUME.sections.map((section) =>
      section.type === "experience"
        ? {
            ...section,
            items: Array.from({ length: 14 }, (_, i): ResumeItem => ({ ...section.items[0], id: String(i), bullets: ["Long line of work. ".repeat(20)] })) as ExperienceSection["items"],
          }
        : section,
    ),
  };

  it.each(TEMPLATE_OPTIONS.map((option) => option.value))("renders %s on both papers", async (template) => {
    for (const paperSize of ["letter", "a4"] as const) {
      const settings = { ...SAMPLE_RESUME.settings, template, paperSize };
      const doc = await renderResumePdf({ ...SAMPLE_RESUME, settings });
      expect(doc.getNumberOfPages()).toBe(1);
      expect(Math.round(doc.internal.pageSize.getWidth())).toBe(paperSize === "letter" ? 216 : 210);
      expect((await renderResumePdf({ ...long, settings })).getNumberOfPages()).toBeGreaterThan(1);
      expect((await renderResumePdf({ ...createDefaultResumeData(), settings })).getNumberOfPages()).toBe(1);
    }
  });

  it("names files after the person", () => {
    expect(resumeFileName(SAMPLE_RESUME)).toBe("Jordan-Avery-Resume.pdf");
    expect(resumeFileName(createDefaultResumeData(), "txt")).toBe("Resume.txt");
  });

  it("writes plain text", () => {
    const text = resumeToText(SAMPLE_RESUME);
    expect(text).toContain("WORK EXPERIENCE\nOperations Manager\nHarbor Foods | Portland, ME\nMar 2021 – Present\n- Lead 24 people");
    expect(text).toContain("SKILLS\nRoute planning, Inventory control");
  });

  it("writes a Word file with the same content", async () => {
    const blob = await resumeToDocx(migrateResumeData(LEGACY));
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const xml = strFromU8(files["word/document.xml"]);
    for (const part of ["Ana Reyes", "Work Experience", "Acme", "things", "Hobbies", "Chess"]) expect(xml).toContain(part);
    expect(xml).not.toContain("C++");
    expect(xml).toContain('w:pStyle w:val="Heading1"');
  });
});

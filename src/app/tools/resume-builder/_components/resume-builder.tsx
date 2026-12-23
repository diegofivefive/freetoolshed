"use client";

import { useMemo, useReducer, useState } from "react";
import { FileOutput, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Segmented } from "@/components/ui/segmented";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Notice } from "@/components/shared/workspace";
import { DocumentShell } from "@/components/shared/document/document-shell";
import {
  ColorField,
  FormSection,
  SelectField,
  SwitchField,
  TextField,
} from "@/components/shared/document/fields";
import { HistorySheet } from "@/components/shared/document/history-sheet";
import { ImageField } from "@/components/shared/document/image-field";
import { TemplatePicker } from "@/components/shared/document/template-picker";
import { useAutosave } from "@/components/shared/document/use-autosave";
import { downloadBlob, downloadText } from "@/lib/download";
import { todayISO } from "@/lib/document/dates";
import { PAPER_OPTIONS } from "@/lib/document/paper";
import { checkAtsMatch } from "@/lib/resume/ats-checker";
import {
  ACCENT_PRESETS,
  DATE_FORMAT_OPTIONS,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  LINE_SPACING_OPTIONS,
  MARGIN_OPTIONS,
  PHOTO_TEMPLATES,
  SECTION_SPACING_OPTIONS,
  TEMPLATE_OPTIONS,
} from "@/lib/resume/constants";
import { resumeToText } from "@/lib/resume/export-text";
import { isFilled, resumeReducer } from "@/lib/resume/reducer";
import { renderResumePdf, resumeFileName } from "@/lib/resume/render";
import { SAMPLE_RESUME } from "@/lib/resume/sample";
import { validateResume } from "@/lib/resume/schema";
import {
  createNewResume,
  deleteFromHistory,
  exportJson,
  loadDraft,
  loadHistory,
  mergeIntoHistory,
  migrateResumeData,
  parseImportedJson,
  saveDefaults,
  saveDraft,
  saveToHistory,
  wrapCurrent,
} from "@/lib/resume/storage";
import type { PersonalInfo, ResumeData, ResumeSettings, ResumeTemplateName } from "@/lib/resume/types";
import { AtsSheet } from "./ats-sheet";
import { GUIDE_SECTIONS } from "./content";
import { SectionEditor } from "./section-editor";
import { SectionOrder } from "./section-order";

const renderSample = (template: ResumeTemplateName) =>
  renderResumePdf({ ...SAMPLE_RESUME, settings: { ...SAMPLE_RESUME.settings, template } });

const suggestName = ({ personalInfo }: ResumeData) =>
  [personalInfo.name.trim(), personalInfo.title.trim()].filter(Boolean).join(", ") || "My resume";

export function ResumeBuilder() {
  const [data, dispatch] = useReducer(resumeReducer, null, () => loadDraft() ?? createNewResume());
  const [history, setHistory] = useState(loadHistory);
  /** Null follows the name and title on the resume. */
  const [copyName, setCopyName] = useState<string | null>(null);
  const [tab, setTab] = useState<"content" | "design">("content");
  const [atsOpen, setAtsOpen] = useState(false);
  const [jobAd, setJobAd] = useState("");
  const [exportFailed, setExportFailed] = useState(false);
  const [defaultsSaved, setDefaultsSaved] = useState<"yes" | "failed" | null>(null);
  const saveState = useAutosave(data, saveDraft);

  const problems = useMemo(() => validateResume(data), [data]);
  const match = useMemo(() => (jobAd.trim() ? checkAtsMatch(data, jobAd) : null), [data, jobAd]);
  const inHistory = useMemo(() => {
    const current = JSON.stringify(migrateResumeData(data));
    return history.some((entry) => JSON.stringify(entry.data) === current);
  }, [data, history]);

  const { personalInfo, sections, settings } = data;
  const setInfo = (payload: Partial<PersonalInfo>) => dispatch({ type: "SET_PERSONAL_INFO", payload });
  const set = (payload: Partial<ResumeSettings>) => dispatch({ type: "SET_SETTINGS", payload });

  const started = Object.values(personalInfo).some((value) => value?.trim()) || sections.some(isFilled);
  const hasWork = started && !inHistory;
  const name = copyName ?? suggestName(data);
  const keywordCount = match ? match.matched.length + match.missing.length : 0;

  const load = (next: ResumeData, nextName: string | null) => {
    setCopyName(nextName);
    dispatch({ type: "LOAD", payload: next });
  };

  return (
    <>
      <DocumentShell
        noun="resume"
        data={data}
        render={renderResumePdf}
        fileName={resumeFileName(data)}
        problems={problems}
        saveState={saveState}
        hasWork={hasWork}
        newDescription="This clears everything you typed. Save it in History first to keep a copy."
        onNew={() => {
          setTab("content");
          load(createNewResume(), null);
        }}
        onFocusField={() => setTab("content")}
        history={
          <HistorySheet
            noun="resume"
            confirmLoad={hasWork}
            entries={history.map((entry) => ({
              id: entry.id,
              title: entry.name || suggestName(entry.data),
              detail: suggestName(entry.data),
              updatedAt: entry.updatedAt,
            }))}
            onOpenChange={(open) => {
              if (open) setHistory(loadHistory());
            }}
            onSave={() => {
              const label = name.trim() || suggestName(data);
              const result = saveToHistory(data, label);
              if (!result) return { tone: "error", text: "Browser storage is full. Export a backup, then delete some old resumes." };
              setCopyName(label);
              setHistory(loadHistory());
              return { tone: "success", text: result.updated ? `Updated "${label}".` : `Saved as "${label}".` };
            }}
            onLoad={(id) => {
              const entry = history.find((item) => item.id === id);
              if (entry) load(entry.data, entry.name || null);
            }}
            onDuplicate={(id) => {
              const entry = history.find((item) => item.id === id);
              if (entry) load(entry.data, `${entry.name || suggestName(entry.data)} (copy)`);
            }}
            onDelete={(id) => {
              deleteFromHistory(id);
              setHistory(loadHistory());
            }}
            onExport={() =>
              downloadText(
                exportJson(history.length > 0 ? history : [wrapCurrent(data, name)]),
                `resumes-backup-${todayISO()}.json`,
                "application/json",
              )
            }
            onImport={(json) => {
              const result = parseImportedJson(json);
              if (!result.success) return { tone: "error", text: result.error };
              const merged = mergeIntoHistory(result.resumes);
              if (!merged) return { tone: "error", text: "Browser storage is full. Delete some old resumes and import again." };
              setHistory(loadHistory());
              return { tone: "success", text: `Imported ${merged.added}.${merged.skipped ? ` ${merged.skipped} already here.` : ""}` };
            }}
            extraActions={
              <TextField
                id="copy-name"
                label="Save under this name"
                hint="The same name updates that copy."
                autoComplete="off"
                fieldClassName="order-first w-full"
                value={name}
                onChange={setCopyName}
              />
            }
          />
        }
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => setAtsOpen(true)}>
              <ScanSearch />
              ATS check
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button type="button" variant="outline" />}>
                <FileOutput />
                Other formats
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-auto min-w-48">
                <DropdownMenuItem
                  onClick={async () => {
                    setExportFailed(false);
                    try {
                      const { resumeToDocx } = await import("@/lib/resume/export-docx");
                      downloadBlob(await resumeToDocx(data), resumeFileName(data, "docx"));
                    } catch {
                      setExportFailed(true);
                    }
                  }}
                >
                  Word document (.docx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => downloadText(resumeToText(data), resumeFileName(data, "txt"))}>
                  Plain text (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => downloadText(exportJson([wrapCurrent(data, name)]), resumeFileName(data, "json"), "application/json")}
                >
                  Editable backup (.json)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
        previewHeader={
          <>
            {exportFailed && <Notice tone="error">The Word file could not be made. Reload the page and try again. Your resume is saved.</Notice>}
            {match && keywordCount > 0 && (
              <button
                type="button"
                onClick={() => setAtsOpen(true)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-left text-sm outline-none hover:border-brand/50 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-medium">
                  {match.matched.length} of {keywordCount} job ad keywords found.
                </span>{" "}
                <span className="text-muted-foreground">Show what is missing</span>
              </button>
            )}
          </>
        }
      >
        <div className="border-b border-border p-4 sm:px-5">
          <Segmented
            label="Part of the resume"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: "content", label: "Content" },
              { value: "design", label: "Design" },
            ]}
          />
        </div>

        <div hidden={tab !== "content"}>
          <FormSection
            title="Your details"
            actions={
              !started && (
                <Button type="button" variant="outline" size="sm" onClick={() => load({ ...SAMPLE_RESUME, settings }, null)}>
                  Fill in an example
                </Button>
              )
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField id="resume-name" label="Full name" autoComplete="name" value={personalInfo.name} onChange={(value) => setInfo({ name: value })} />
              <TextField id="resume-title" label="Job title" autoComplete="organization-title" value={personalInfo.title} onChange={(title) => setInfo({ title })} />
              <TextField id="resume-email" label="Email" type="email" autoComplete="email" value={personalInfo.email} onChange={(email) => setInfo({ email })} />
              <TextField id="resume-phone" label="Phone" type="tel" autoComplete="tel" value={personalInfo.phone} onChange={(phone) => setInfo({ phone })} />
              <TextField id="resume-location" label="City and state" autoComplete="off" value={personalInfo.location} onChange={(location) => setInfo({ location })} />
              <TextField id="resume-linkedin" label="LinkedIn" autoComplete="off" placeholder="linkedin.com/in/you" value={personalInfo.linkedin} onChange={(linkedin) => setInfo({ linkedin })} />
              <TextField id="resume-website" label="Website" autoComplete="url" fieldClassName="sm:col-span-2" value={personalInfo.website} onChange={(website) => setInfo({ website })} />
            </div>
          </FormSection>
          <SectionOrder sections={sections} dispatch={dispatch} />
          {sections.map((section) => (
            <SectionEditor key={section.id} section={section} dispatch={dispatch} showSkillLevels={settings.showSkillLevels} />
          ))}
        </div>

        <div hidden={tab !== "design"}>
          <FormSection title="Template" hint="One-column templates are the safest choice for online applications.">
            <TemplatePicker
              cacheKey="resume"
              options={TEMPLATE_OPTIONS}
              value={settings.template}
              onChange={(template) => set({ template })}
              renderSample={renderSample}
              className="grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"
            />
          </FormSection>
          <FormSection title="Style">
            <ColorField label="Accent color" presets={ACCENT_PRESETS} value={settings.accentColor} onChange={(accentColor) => set({ accentColor })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField id="resume-font" label="Font" options={FONT_OPTIONS} value={settings.fontFamily} onChange={(fontFamily) => set({ fontFamily })} />
              <SelectField id="resume-size" label="Text size" options={FONT_SIZE_OPTIONS} value={settings.fontSize} onChange={(fontSize) => set({ fontSize })} />
              <SelectField id="resume-margins" label="Margins" options={MARGIN_OPTIONS} value={settings.marginSize} onChange={(marginSize) => set({ marginSize })} />
              <SelectField id="resume-section-gap" label="Space between sections" options={SECTION_SPACING_OPTIONS} value={settings.sectionSpacing} onChange={(sectionSpacing) => set({ sectionSpacing })} />
              <SelectField id="resume-line-gap" label="Line spacing" options={LINE_SPACING_OPTIONS} value={settings.lineSpacing} onChange={(lineSpacing) => set({ lineSpacing })} />
              <SelectField id="resume-dates" label="Dates" options={DATE_FORMAT_OPTIONS} value={settings.dateFormat} onChange={(dateFormat) => set({ dateFormat })} />
              <SelectField id="resume-paper" label="Paper size" options={PAPER_OPTIONS} value={settings.paperSize} onChange={(paperSize) => set({ paperSize })} />
            </div>
            <SwitchField label="Show a level after each skill" checked={settings.showSkillLevels} onChange={(showSkillLevels) => set({ showSkillLevels })} />
          </FormSection>
          <FormSection title="Photo">
            <ImageField
              label="Photo (optional)"
              hint={
                personalInfo.photoUrl && !PHOTO_TEMPLATES.has(settings.template)
                  ? "This template has no place for a photo. Pick Modern or Creative to print it."
                  : "Printed by the Modern and Creative templates only."
              }
              maxSide={480}
              value={personalInfo.photoUrl}
              onChange={(photoUrl) => setInfo({ photoUrl })}
            />
          </FormSection>
          <FormSection title="Next time">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" onClick={() => setDefaultsSaved(saveDefaults(data) ? "yes" : "failed")}>
                Save as my defaults
              </Button>
              <p role="status" className="min-w-0 flex-1 text-xs text-muted-foreground">
                {defaultsSaved === "yes"
                  ? "Saved. New resumes start with this design."
                  : defaultsSaved === "failed"
                    ? "Could not save. Browser storage is full or turned off."
                    : "Starts every new resume with this template and style."}
              </p>
            </div>
          </FormSection>
        </div>
      </DocumentShell>
      <AtsSheet open={atsOpen} onOpenChange={setAtsOpen} data={data} jobAd={jobAd} onJobAdChange={setJobAd} result={match} />
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}

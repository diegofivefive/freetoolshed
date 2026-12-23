"use client";

import { useState, type ClipboardEvent, type Dispatch } from "react";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FormSection, SelectInput, SwitchField, TextField, TextInput } from "@/components/shared/document/fields";
import { MoveButtons, ReorderHandle, updateThenFocus } from "@/components/shared/document/reorder";
import { createItem, getSectionLabel, LANGUAGE_LEVELS, SKILL_LEVELS } from "@/lib/resume/constants";
import { isItemFilled } from "@/lib/resume/reducer";
import type {
  LanguagesSection,
  ListSection,
  ListSectionType,
  ResumeAction,
  ResumeItem,
  ResumeSection,
  SkillsSection,
} from "@/lib/resume/types";
import { cn } from "@/lib/utils";
import { MonthField } from "./month-field";
import { RichTextInput } from "./rich-text-input";

type EntryType = Exclude<ListSectionType, "skills" | "languages">;

interface FieldSpec {
  key: string;
  label: string;
  kind?: "text" | "month" | "rich" | "bullets" | "tags";
  placeholder?: string;
  wide?: boolean;
}

/** What to ask for in each kind of section. The first field names the entry. */
const FIELDS: Record<EntryType, { noun: string; fields: FieldSpec[] }> = {
  experience: {
    noun: "job",
    fields: [
      { key: "title", label: "Job title" },
      { key: "company", label: "Company" },
      { key: "startDate", label: "Start", kind: "month" },
      { key: "endDate", label: "End", kind: "month" },
      { key: "location", label: "Location", wide: true },
      { key: "bullets", label: "What you did", kind: "bullets", wide: true },
    ],
  },
  education: {
    noun: "school",
    fields: [
      { key: "degree", label: "Degree", placeholder: "BS" },
      { key: "field", label: "Field of study" },
      { key: "school", label: "School", wide: true },
      { key: "startDate", label: "Start", kind: "month" },
      { key: "endDate", label: "End", kind: "month" },
      { key: "gpa", label: "GPA (optional)" },
      { key: "description", label: "Details (optional)", kind: "rich", wide: true, placeholder: "Honors, coursework, thesis" },
    ],
  },
  certifications: {
    noun: "certification",
    fields: [
      { key: "name", label: "Certification" },
      { key: "issuer", label: "Issued by" },
      { key: "date", label: "Date", kind: "month" },
      { key: "url", label: "Web address (optional)" },
    ],
  },
  projects: {
    noun: "project",
    fields: [
      { key: "name", label: "Project" },
      { key: "url", label: "Web address (optional)" },
      { key: "technologies", label: "Tools used, separated by commas", kind: "tags", wide: true },
      { key: "description", label: "Description", kind: "rich", wide: true },
    ],
  },
  volunteer: {
    noun: "role",
    fields: [
      { key: "role", label: "Role" },
      { key: "organization", label: "Organization" },
      { key: "startDate", label: "Start", kind: "month" },
      { key: "endDate", label: "End", kind: "month" },
      { key: "description", label: "Description", kind: "rich", wide: true },
    ],
  },
  awards: {
    noun: "award",
    fields: [
      { key: "title", label: "Award" },
      { key: "issuer", label: "Given by" },
      { key: "date", label: "Date", kind: "month" },
      { key: "description", label: "Details (optional)", kind: "rich", wide: true },
    ],
  },
  publications: {
    noun: "publication",
    fields: [
      { key: "title", label: "Title", wide: true },
      { key: "publisher", label: "Publisher" },
      { key: "date", label: "Date", kind: "month" },
      { key: "url", label: "Web address (optional)", wide: true },
    ],
  },
  references: {
    noun: "reference",
    fields: [
      { key: "name", label: "Name", wide: true },
      { key: "title", label: "Job title" },
      { key: "company", label: "Company" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
  },
  custom: {
    noun: "entry",
    fields: [
      { key: "title", label: "Title" },
      { key: "subtitle", label: "Second line (optional)" },
      { key: "date", label: "Date (optional)", placeholder: "2024 or Spring 2024" },
      { key: "description", label: "Description", kind: "rich", wide: true },
    ],
  },
};

const fieldId = (itemId: string, key: string) => `item-${itemId}-${key}`;
const firstFieldId = (type: ListSectionType, item: ResumeItem) =>
  fieldId(item.id, type === "skills" || type === "languages" ? "name" : FIELDS[type].fields[0].key);

/** id of the control to focus when jumping to a section. */
export function sectionStartId(section: ResumeSection): string {
  if (section.type === "summary") return `section-${section.id}-text`;
  if (section.type === "custom") return `section-${section.id}-title`;
  return `section-${section.id}-add`;
}

interface EditorProps<S extends ResumeSection> {
  section: S;
  dispatch: Dispatch<ResumeAction>;
}

export function SectionEditor({ section, dispatch, showSkillLevels }: EditorProps<ResumeSection> & { showSkillLevels: boolean }) {
  const label = getSectionLabel(section);
  return (
    <FormSection title={label} hint={section.visible ? undefined : "Hidden, so it is not on the resume."}>
      {section.type === "custom" && (
        <TextField
          id={sectionStartId(section)}
          label="Section heading"
          placeholder="Interests"
          value={section.title}
          onChange={(title) => dispatch({ type: "RENAME_SECTION", sectionId: section.id, title })}
        />
      )}
      {section.type === "summary" ? (
        <RichTextInput
          id={sectionStartId(section)}
          label={label}
          multiline
          placeholder="Two or three sentences: what you do, how long you have done it, and one result you are proud of."
          value={section.content}
          onChange={(content) => dispatch({ type: "SET_SUMMARY", sectionId: section.id, content })}
        />
      ) : section.type === "skills" || section.type === "languages" ? (
        <NameRows section={section} dispatch={dispatch} showLevels={section.type === "languages" || showSkillLevels} />
      ) : (
        <EntryCards section={section} type={section.type} dispatch={dispatch} />
      )}
    </FormSection>
  );
}

/** Skills and languages: one line each. */
function NameRows({ section, dispatch, showLevels }: EditorProps<SkillsSection | LanguagesSection> & { showLevels: boolean }) {
  const noun = section.type === "skills" ? "skill" : "language";
  const options: readonly { value: string; label: string }[] = section.type === "skills" ? SKILL_LEVELS : LANGUAGE_LEVELS;
  const { items } = section;

  const add = (afterId?: string) => {
    const item = createItem(section.type);
    updateThenFocus(() => dispatch({ type: "ADD_ITEMS", sectionId: section.id, items: [item], afterId }), fieldId(item.id, "name"));
  };
  const remove = (index: number) => {
    const neighbor = items[index - 1] ?? items[index + 1];
    updateThenFocus(
      () => dispatch({ type: "REMOVE_ITEM", sectionId: section.id, itemId: items[index].id }),
      neighbor ? fieldId(neighbor.id, "name") : `section-${section.id}-add`,
    );
  };
  // Pasting "Excel, Word, SQL" gives three rows.
  const paste = (event: ClipboardEvent, index: number) => {
    const names = event.clipboardData
      .getData("text/plain")
      .split(/[,;\n\u2022]+/)
      .map((name) => name.trim())
      .filter(Boolean);
    if (names.length < 2) return;
    event.preventDefault();
    const [first, ...rest] = items[index].name.trim() ? ["", ...names] : names;
    const added = rest.map((name) => ({ ...createItem(section.type), name }) as ResumeItem);
    updateThenFocus(
      () => {
        if (first) dispatch({ type: "UPDATE_ITEM", sectionId: section.id, itemId: items[index].id, data: { name: first } });
        dispatch({ type: "ADD_ITEMS", sectionId: section.id, items: added, afterId: items[index].id });
      },
      fieldId(added[added.length - 1].id, "name"),
    );
  };

  return (
    <div className="space-y-3">
      {section.type === "skills" && (
        <p className="text-sm text-muted-foreground">Press Enter for the next one, or paste a list separated by commas.</p>
      )}
      <ol className="space-y-1.5">
        {items.map((item, index) => (
          <li
            key={item.id}
            data-reorder-item
            className="flex items-center gap-1.5 rounded-lg data-[dragging]:bg-muted data-[dragging]:ring-1 data-[dragging]:ring-brand"
          >
            <ReorderHandle
              id={fieldId(item.id, "move")}
              index={index}
              count={items.length}
              label={`${noun} ${index + 1}`}
              onMove={(from, to) => dispatch({ type: "MOVE_ITEM", sectionId: section.id, from, to })}
            />
            <div className="min-w-0 flex-1">
              <TextInput
                id={fieldId(item.id, "name")}
                aria-label={`${noun === "skill" ? "Skill" : "Language"} ${index + 1}`}
                value={item.name}
                onPaste={(event) => paste(event, index)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === "Enter") {
                    event.preventDefault();
                    add(item.id);
                  } else if (event.key === "Backspace" && item.name === "" && items.length > 1) {
                    event.preventDefault();
                    remove(index);
                  }
                }}
                onChange={(name) => dispatch({ type: "UPDATE_ITEM", sectionId: section.id, itemId: item.id, data: { name } })}
              />
            </div>
            {showLevels && (
              <SelectInput
                id={fieldId(item.id, "level")}
                aria-label={`Level of ${item.name || `${noun} ${index + 1}`}`}
                className="w-32 shrink-0 sm:w-40"
                options={options}
                value={item.proficiency as string}
                onChange={(proficiency) => dispatch({ type: "UPDATE_ITEM", sectionId: section.id, itemId: item.id, data: { proficiency } })}
              />
            )}
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${item.name || `${noun} ${index + 1}`}`} onClick={() => remove(index)}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ol>
      <Button id={`section-${section.id}-add`} type="button" variant="outline" onClick={() => add()}>
        <Plus />
        Add {noun}
      </Button>
    </div>
  );
}

function EntryCards({ section, type, dispatch }: EditorProps<ListSection> & { type: EntryType }) {
  const { noun } = FIELDS[type];
  const items = section.items as ResumeItem[];
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {items.map((item, index) => (
          <EntryCard
            key={item.id}
            item={item}
            type={type}
            index={index}
            count={items.length}
            onMove={(from, to) => dispatch({ type: "MOVE_ITEM", sectionId: section.id, from, to })}
            onChange={(data) => dispatch({ type: "UPDATE_ITEM", sectionId: section.id, itemId: item.id, data })}
            onRemove={() =>
              updateThenFocus(
                () => dispatch({ type: "REMOVE_ITEM", sectionId: section.id, itemId: item.id }),
                `section-${section.id}-add`,
              )
            }
          />
        ))}
      </ol>
      <Button
        id={`section-${section.id}-add`}
        type="button"
        variant="outline"
        onClick={() => {
          const item = createItem(type);
          updateThenFocus(() => dispatch({ type: "ADD_ITEMS", sectionId: section.id, items: [item] }), firstFieldId(type, item));
        }}
      >
        <Plus />
        Add {noun}
      </Button>
    </div>
  );
}

function EntryCard({
  item,
  type,
  index,
  count,
  onMove,
  onChange,
  onRemove,
}: {
  item: ResumeItem;
  type: EntryType;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onChange: (data: Record<string, unknown>) => void;
  onRemove: () => void;
}) {
  const { noun, fields } = FIELDS[type];
  // A long resume opens with only the first entry of each section unfolded.
  const [open, setOpen] = useState(index === 0 || !isItemFilled(item));
  const values = Object.fromEntries(Object.entries(item)) as Record<string, unknown>;
  const text = (key: string) => (typeof values[key] === "string" ? values[key] : "");
  const list = (key: string) => (Array.isArray(values[key]) ? (values[key] as string[]) : []);
  const fallback = `${noun[0].toUpperCase()}${noun.slice(1)} ${index + 1}`;
  const name = text(fields[0].key).trim() || text(fields[1].key).trim() || fallback;
  const reorder = { index, count, label: name, onMove };
  const bodyId = fieldId(item.id, "body");

  return (
    <li
      data-reorder-item
      className="rounded-lg border border-border bg-background data-[dragging]:border-brand data-[dragging]:shadow-md"
    >
      <div className="flex items-center gap-1 py-1 pr-1 pl-1.5">
        <ReorderHandle id={fieldId(item.id, "move")} {...reorder} />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-1 text-left text-sm font-medium outline-none hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="truncate">{name}</span>
          <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        <MoveButtons id={fieldId(item.id, "move")} {...reorder} />
        <ConfirmButton
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${name}`}
          title={`Delete ${name}?`}
          description={`This ${noun} and everything typed in it is removed.`}
          confirmLabel="Delete"
          when={isItemFilled(item)}
          onConfirm={onRemove}
        >
          <Trash2 />
        </ConfirmButton>
      </div>
      <div id={bodyId} hidden={!open} className={cn("gap-3 border-t border-border p-3 sm:grid-cols-2", open && "grid")}>
        {fields.map(({ key, label, kind = "text", placeholder, wide }) => {
          const id = fieldId(item.id, key);
          const className = cn("min-w-0", wide && "sm:col-span-2");
          if (kind === "month") {
            const current = key === "endDate" && values.isCurrentRole === true;
            return (
              <div key={key} className={cn(className, "space-y-2")}>
                <MonthField id={id} label={label} value={text(key)} disabled={current} onChange={(value) => onChange({ [key]: value })} />
                {key === "endDate" && "isCurrentRole" in values && (
                  <SwitchField label="I work here now" checked={current} onChange={(isCurrentRole) => onChange({ isCurrentRole })} />
                )}
              </div>
            );
          }
          if (kind === "rich") {
            return (
              <div key={key} className={cn(className, "space-y-1.5")}>
                <p className="text-sm leading-none font-medium">{label}</p>
                <RichTextInput id={id} label={label} multiline placeholder={placeholder} value={text(key)} onChange={(value) => onChange({ [key]: value })} />
              </div>
            );
          }
          if (kind === "bullets") {
            return (
              <div key={key} className={cn(className, "space-y-1.5")}>
                <p className="text-sm leading-none font-medium">{label}</p>
                <Bullets id={id} bullets={list(key)} onChange={(bullets) => onChange({ [key]: bullets })} />
              </div>
            );
          }
          if (kind === "tags") {
            return <TagsField key={key} id={id} label={label} className={className} value={list(key)} onChange={(value) => onChange({ [key]: value })} />;
          }
          return (
            <TextField
              key={key}
              id={id}
              label={label}
              placeholder={placeholder}
              autoComplete="off"
              fieldClassName={className}
              value={text(key)}
              onChange={(value) => onChange({ [key]: value })}
            />
          );
        })}
      </div>
    </li>
  );
}

function Bullets({ id, bullets, onChange }: { id: string; bullets: string[]; onChange: (bullets: string[]) => void }) {
  const rows = bullets.length > 0 ? bullets : [""];
  const bulletId = (index: number) => `${id}-${index}`;
  const addAfter = (index: number) => updateThenFocus(() => onChange(rows.toSpliced(index + 1, 0, "")), bulletId(index + 1));
  const remove = (index: number) => {
    updateThenFocus(() => onChange(rows.toSpliced(index, 1)), bulletId(Math.max(0, index - 1)));
    // Carry on typing at the end of the bullet above.
    window.getSelection()?.modify("move", "forward", "documentboundary");
  };

  return (
    <div className="space-y-2">
      <ul className="space-y-1.5">
        {rows.map((bullet, index) => (
          <li key={index} className="flex items-start gap-1 max-sm:flex-wrap">
            <span aria-hidden="true" className="w-3 shrink-0 pt-1.5 text-muted-foreground">
              •
            </span>
            <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-1rem)]">
              <RichTextInput
                id={bulletId(index)}
                label={`Bullet ${index + 1}`}
                placeholder={index === 0 ? "Start with a verb, add a number" : undefined}
                value={bullet}
                onChange={(value) => onChange(rows.with(index, value))}
                onEnter={() => addAfter(index)}
                onEmptyBackspace={rows.length > 1 ? () => remove(index) : undefined}
              />
            </div>
            <div className="flex shrink-0 max-sm:ml-auto">
              <MoveButtons
                id={`${id}-move-${index}`}
                index={index}
                count={rows.length}
                label={`bullet ${index + 1}`}
                onMove={(from, to) => onChange(rows.toSpliced(from, 1).toSpliced(to, 0, rows[from]))}
              />
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete bullet ${index + 1}`} disabled={rows.length < 2} onClick={() => remove(index)}>
                <X />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" size="sm" onClick={() => addAfter(rows.length - 1)}>
        <Plus />
        Add bullet
      </Button>
    </div>
  );
}

/** A list typed as "Excel, SQL". The text stays as typed until the field is left. */
function TagsField({
  id,
  label,
  className,
  value,
  onChange,
}: {
  id: string;
  label: string;
  className: string;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextField
      id={id}
      label={label}
      fieldClassName={className}
      autoComplete="off"
      value={draft ?? value.join(", ")}
      onBlur={() => setDraft(null)}
      onChange={(text) => {
        setDraft(text);
        onChange(
          text
            .split(",")
            .map((entry) => entry.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}

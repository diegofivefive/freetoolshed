"use client";

import type { Dispatch } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FormSection } from "@/components/shared/document/fields";
import { MoveButtons, ReorderHandle, updateThenFocus } from "@/components/shared/document/reorder";
import { createSection, getSectionLabel, SECTION_LABELS, SECTION_TYPES } from "@/lib/resume/constants";
import { isFilled } from "@/lib/resume/reducer";
import type { ResumeAction, ResumeSection, SectionType } from "@/lib/resume/types";
import { sectionStartId } from "./section-editor";

/** What is on the resume and in which order. */
export function SectionOrder({ sections, dispatch }: { sections: ResumeSection[]; dispatch: Dispatch<ResumeAction> }) {
  const present = new Set<SectionType>(sections.map((section) => section.type));
  const missing = SECTION_TYPES.filter((type) => type === "custom" || !present.has(type));

  const add = (type: SectionType) => {
    const section = createSection(type);
    updateThenFocus(() => dispatch({ type: "ADD_SECTION", section }), sectionStartId(section));
  };

  return (
    <FormSection title="Sections" hint="Drag to change the order on the resume. Hidden sections keep their text. Empty ones are left out.">
      <ol className="space-y-1.5" aria-label="Section order">
        {sections.map((section, index) => {
          const label = getSectionLabel(section);
          const reorder = {
            index,
            count: sections.length,
            label,
            onMove: (from: number, to: number) => dispatch({ type: "MOVE_SECTION", from, to }),
          };
          return (
            <li
              key={section.id}
              data-reorder-item
              className="flex items-center gap-1 rounded-lg border border-border bg-background py-1 pr-1 pl-1.5 data-[dragging]:border-brand data-[dragging]:shadow-md"
            >
              <ReorderHandle id={`order-${section.id}`} {...reorder} />
              <button
                type="button"
                title="Go to this section"
                onClick={() => {
                  const start = document.getElementById(sectionStartId(section));
                  start?.scrollIntoView({ block: "center" });
                  start?.focus({ preventScroll: true });
                }}
                className="min-w-0 flex-1 truncate rounded-md px-1 py-1 text-left text-sm font-medium outline-none hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className={section.visible ? undefined : "text-muted-foreground line-through"}>{label}</span>
                {!section.visible && <span className="text-xs font-normal text-muted-foreground"> (hidden)</span>}
              </button>
              <MoveButtons id={`order-${section.id}`} {...reorder} />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${section.visible ? "Hide" : "Show"} ${label}`}
                title={section.visible ? "Hide on the resume" : "Show on the resume"}
                onClick={() => dispatch({ type: "TOGGLE_SECTION", sectionId: section.id })}
              >
                {section.visible ? <Eye /> : <EyeOff />}
              </Button>
              <ConfirmButton
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${label}`}
                title={`Remove ${label}?`}
                description="Everything in this section is deleted. To keep the text but not print it, hide the section instead."
                confirmLabel="Remove section"
                when={isFilled(section)}
                onConfirm={() => dispatch({ type: "REMOVE_SECTION", sectionId: section.id })}
              >
                <Trash2 />
              </ConfirmButton>
            </li>
          );
        })}
      </ol>
      <div role="group" aria-label="Add a section" className="flex flex-wrap gap-1.5">
        {missing.map((type) => (
          <Button key={type} type="button" variant="outline" size="sm" onClick={() => add(type)}>
            <Plus />
            {type === "custom" ? "Your own section" : SECTION_LABELS[type]}
          </Button>
        ))}
      </div>
    </FormSection>
  );
}

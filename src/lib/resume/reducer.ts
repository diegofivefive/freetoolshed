import { moveItem } from "@/lib/invoice/reducer";
import type { ListSection, ResumeAction, ResumeData, ResumeItem, ResumeSection } from "./types";

const renumber = (sections: ResumeSection[]): ResumeSection[] =>
  sections.map((section, sortOrder) => ({ ...section, sortOrder }));

const mapSection = (state: ResumeData, id: string, change: (section: ResumeSection) => ResumeSection): ResumeData => ({
  ...state,
  sections: state.sections.map((section) => (section.id === id ? change(section) : section)),
});

/** Items always go back into the section they came from, so their type still matches. */
const mapItems = (state: ResumeData, id: string, change: (items: ResumeItem[]) => ResumeItem[]): ResumeData =>
  mapSection(state, id, (section) =>
    section.type === "summary" ? section : ({ ...section, items: change(section.items) } as ListSection),
  );

export function resumeReducer(state: ResumeData, action: ResumeAction): ResumeData {
  switch (action.type) {
    case "SET_PERSONAL_INFO":
      return { ...state, personalInfo: { ...state.personalInfo, ...action.payload } };
    case "SET_SETTINGS":
      return { ...state, settings: { ...state.settings, ...action.payload } };
    case "SET_SUMMARY":
      return mapSection(state, action.sectionId, (section) =>
        section.type === "summary" ? { ...section, content: action.content } : section,
      );
    case "ADD_SECTION":
      return { ...state, sections: renumber([...state.sections, action.section]) };
    case "RENAME_SECTION":
      return mapSection(state, action.sectionId, (section) =>
        section.type === "custom" ? { ...section, title: action.title } : section,
      );
    case "REMOVE_SECTION":
      return { ...state, sections: renumber(state.sections.filter((section) => section.id !== action.sectionId)) };
    case "TOGGLE_SECTION":
      return mapSection(state, action.sectionId, (section) => ({ ...section, visible: !section.visible }));
    case "MOVE_SECTION":
      return { ...state, sections: renumber(moveItem(state.sections, action.from, action.to)) };
    case "ADD_ITEMS":
      return mapItems(state, action.sectionId, (items) => {
        const index = items.findIndex((item) => item.id === action.afterId);
        return items.toSpliced(index === -1 ? items.length : index + 1, 0, ...action.items);
      });
    case "REMOVE_ITEM":
      return mapItems(state, action.sectionId, (items) => items.filter((item) => item.id !== action.itemId));
    case "UPDATE_ITEM":
      return mapItems(state, action.sectionId, (items) =>
        items.map((item) => (item.id === action.itemId ? { ...item, ...action.data } : item)),
      );
    case "MOVE_ITEM":
      return mapItems(state, action.sectionId, (items) => moveItem(items, action.from, action.to));
    case "LOAD":
      return action.payload;
  }
}

/** Whether removing it would lose something typed. */
export const isFilled = (section: ResumeSection): boolean =>
  section.type === "summary"
    ? section.content.trim() !== ""
    : section.items.some(isItemFilled) || (section.type === "custom" && section.title.trim() !== "");

export const isItemFilled = (item: ResumeItem): boolean =>
  Object.entries(item).some(([key, value]) => {
    if (key === "id" || key === "proficiency") return false;
    if (Array.isArray(value)) return value.some((entry) => entry.trim());
    return typeof value === "string" && value.trim() !== "";
  });

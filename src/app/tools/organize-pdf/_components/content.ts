import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Organize PDF pages for free";
export const INTRO = "Reorder, rotate, delete and duplicate pages, then add page numbers or a watermark. Nothing is uploaded.";
export const SUMMARY =
  "Organize PDF lays out every page so you can put a document right: drag pages into order, turn the sideways ones, delete blanks and copy the ones you need twice. You can bring in pages from other PDFs, and add page numbers or a text watermark with a live preview.";

export const FEATURES = [
  { title: "Work on many pages at once", body: "Select with click and shift-click, then rotate, move, copy or delete them together." },
  { title: "Undo everything", body: "Every page change can be undone and redone." },
  { title: "Page numbers", body: "Six positions, four formats, any start number, and you can skip the cover." },
  { title: "Text watermark", body: "Diagonal or horizontal, in any language, with size, color and strength." },
];

export const HOW_TO_TITLE = "How to organize a PDF";
export const STEPS: HowToStep[] = [
  { title: "Open a PDF", desc: "Drop the file on the page. Use Add PDF to bring in pages from another one." },
  { title: "Arrange the pages", desc: "Drag pages into place, or select some and use the buttons above the grid." },
  { title: "Add numbers or a watermark", desc: "Turn them on in the side column. The page pictures show the result." },
  { title: "Download", desc: "Press Download PDF. The file on your device isn't changed." },
];

export const LIMITS = [
  "PDFs that need a password, or that are locked against changes, can't be edited here.",
  "Filled form fields stay visible but become plain content. Bookmarks aren't carried over.",
  "The watermark is part of each page's content. It discourages copying, but someone with a PDF editor can remove it.",
  "Watermarks in scripts such as Arabic, Chinese or Cyrillic are placed as a picture, so they can't be searched.",
];

export const FAQS: FaqItem[] = [
  { q: "Are my files uploaded anywhere?", a: "No. All the work happens in your browser and the PDF never leaves your device." },
  {
    q: "How do I rotate just one page?",
    a: "Use the rotate button on that page's picture. To turn several, select them and use Rotate left or Rotate right above the grid.",
  },
  {
    q: "How do I leave the cover without a page number?",
    a: "Turn on page numbers and set Pages to skip to 1. Numbering then begins on the second page with your start number.",
  },
  {
    q: "Can I add pages from another PDF?",
    a: "Yes. Press Add PDF. The new pages go after the last selected page, or at the end when nothing is selected.",
  },
  {
    q: "Can I undo a deleted page?",
    a: "Yes. Press Undo, or Ctrl+Z (Cmd+Z on a Mac), as many times as you need.",
  },
  {
    q: "Does rotating or reordering change the quality?",
    a: "No. Pages are copied as they are. Only the rotation setting and the order change.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Selecting pages",
    content: "Click a page to select it. Hold Shift and click another to select everything between.",
    steps: ["Ctrl+A or Cmd+A selects all pages", "Delete removes the selected pages", "Escape clears the selection"],
  },
  {
    title: "Moving pages",
    content: "Drag a page to its new place. If it is selected, the whole selection moves with it. On a phone, select pages and use the Move buttons, or drag by the page number.",
  },
  {
    title: "Page numbers",
    content: "Choose where numbers go and how they look. Skip leaves the first pages without a number.",
  },
  {
    title: "Watermark",
    content: "Type the text and adjust its size and strength. It appears on every page, over the content.",
  },
];

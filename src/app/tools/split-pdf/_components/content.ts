import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Split a PDF for free";
export const INTRO = "Cut a PDF into parts or pull out just the pages you need. Nothing is uploaded.";
export const SUMMARY =
  "Split PDF shows every page of your document and lets you decide where to cut. Split by ranges, every few pages or into single pages, or pick pages and save them as one new file. Several files come as one ZIP.";

export const FEATURES = [
  { title: "Click where to cut", body: "In ranges mode, click a page to start a new file there. Colors show which page goes where." },
  { title: "Pick only some pages", body: "Click or shift-click pages, then save them together or one by one." },
  { title: "Equal parts", body: "Split a long scan every 2, 5 or any other number of pages." },
  { title: "No quality loss", body: "Pages are copied, so text stays searchable and images keep their detail." },
];

export const HOW_TO_TITLE = "How to split a PDF";
export const STEPS: HowToStep[] = [
  { title: "Open a PDF", desc: "Drop the file on the page. Every page appears as a small picture." },
  { title: "Choose how to split", desc: "Ranges, every N pages, picked pages, or one file per page." },
  { title: "Check the parts", desc: "The label under each page shows which file it goes into." },
  { title: "Download", desc: "One part downloads as a PDF. Several parts download as a ZIP." },
];

export const LIMITS = [
  "PDFs that need a password, or that are locked against changes, can't be split here.",
  "Filled form fields stay visible in the parts, but as plain content. The form itself isn't carried over.",
  "Parts can add up to more than the original, because fonts and images shared by several pages are needed in each part.",
  "Bookmarks aren't carried over. Links work when their target page is in the same part.",
];

export const FAQS: FaqItem[] = [
  { q: "Are my files uploaded anywhere?", a: "No. The PDF is read and split in your browser and never leaves your device." },
  {
    q: "How do I extract one page from a PDF?",
    a: "Choose Pick pages, click the page and press Download PDF.",
  },
  {
    q: "What can I type as a range?",
    a: "Numbers and ranges separated by commas, such as 1-3, 7. You can also write 5- for page 5 to the end, or the word last for the final page.",
  },
  {
    q: "Can a page go into more than one file?",
    a: "Yes. In ranges mode, type overlapping ranges such as 1-4, 4-8 and page 4 will be in both files.",
  },
  {
    q: "Does splitting lower the quality?",
    a: "No. Pages are copied with their text, fonts and images unchanged.",
  },
  {
    q: "How large a PDF can I split?",
    a: "Up to 300 MB. Very large files depend on how much memory your device has. Page pictures are drawn only as you scroll to them.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Ranges",
    content: "Type ranges separated by commas, or click pages to cut. Each range is one file.",
    steps: ["1-3, 4-10 gives two files", "Click page 5 to start a new file there", "Click it again to join the files"],
  },
  {
    title: "Every N pages",
    content: "Good for stacks of scans where each document has the same length. Set 2 for double-sided sheets, for example.",
  },
  {
    title: "Pick pages",
    content: "Click pages to pick them. Hold Shift and click another to pick everything between. Typed pages keep the order you type.",
  },
  {
    title: "Downloads",
    content: "File names start with the name on the right and end with the page numbers. More than one file is packed in a ZIP.",
  },
];

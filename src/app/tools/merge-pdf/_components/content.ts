import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Merge PDF files for free";
export const INTRO =
  "Put several PDFs into one, in the order you want, with only the pages you need. Nothing is uploaded.";
export const SUMMARY =
  "Merge PDF joins two or more PDFs into a single file. You see the first page of each one, drag them into order, and can take just some pages from any file. Pages are copied as they are, so text stays sharp and searchable, and different page sizes can sit side by side.";

export const FEATURES = [
  { title: "Pick pages per file", body: "Type a range such as 1-3, 7 to take only part of a document." },
  { title: "Order that's easy to change", body: "Drag a file, or use the arrow buttons." },
  { title: "Bookmarks for each part", body: "The merged file can open with one bookmark per original." },
  { title: "No quality loss", body: "Pages are copied, not re-drawn, so nothing gets blurry." },
];

export const HOW_TO_TITLE = "How to merge PDF files";
export const STEPS: HowToStep[] = [
  { title: "Add your PDFs", desc: "Drop the files on the page or click to choose them. You can add more later." },
  { title: "Set the order", desc: "Drag files by their handle or use the arrows. The top file comes first." },
  { title: "Choose pages", desc: "Leave the pages box empty for the whole file, or type a range like 1-3, 7." },
  { title: "Merge and download", desc: "Name the file and press Merge and download." },
];

export const LIMITS = [
  "PDFs that need a password, or that are locked against changes, can't be merged. Save an unlocked copy first.",
  "Filled form fields stay visible in the merged file, but they become plain content that can't be edited as a form.",
  "Links between pages keep working when both pages are in the result. Bookmarks from the original files aren't carried over.",
  "A certificate-based digital signature is no longer valid once its pages are in a new file.",
];

export const FAQS: FaqItem[] = [
  {
    q: "Are my files uploaded anywhere?",
    a: "No. The merging happens in your browser and the PDFs never leave your device.",
  },
  {
    q: "How many files can I merge?",
    a: "There is no set number. Each file can be up to 300 MB, and the practical limit is your device's memory, since everything is held there while the new file is written.",
  },
  {
    q: "Can I merge only some pages of a file?",
    a: "Yes. Type the pages next to the file, for example 1-3, 7. You can also write 5- for page 5 to the end, or 3-1 to reverse the order.",
  },
  {
    q: "Can I combine Letter and A4 pages?",
    a: "Yes. Every page keeps its own size and rotation.",
  },
  {
    q: "Can I use the same file twice?",
    a: "Yes. Add it again and give each copy its own page range. That's handy for putting a cover page between sections.",
  },
  {
    q: "Why won't my PDF open?",
    a: "Usually it is protected by a password, locked against changes, or the download was cut short. The message next to the file says which one it is and what to do.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Getting started",
    content: "Add two or more PDFs. The first page of each shows next to its name so you can tell them apart.",
  },
  {
    title: "Putting files in order",
    content: "Files are joined from top to bottom. Drag a row to move it, or use the arrow buttons. Press Escape to cancel a drag.",
  },
  {
    title: "Using only some pages",
    content: "The pages box next to each file accepts numbers and ranges, separated by commas.",
    steps: ["1-3, 7 takes pages 1, 2, 3 and 7", "5- takes page 5 to the end", "3-1 takes the first three pages in reverse"],
  },
  {
    title: "Saving",
    content: "Give the file a name on the right and press Merge and download. Changing anything afterwards means merging again.",
  },
];

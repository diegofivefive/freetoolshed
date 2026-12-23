import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";
import { LANGUAGES, MAX_FILE_SIZE_MB, MAX_PDF_PAGES } from "@/lib/ocr/constants";

const LANGUAGE_COUNT = Object.keys(LANGUAGES).length;

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Get the text",
    content: "Reading starts as soon as you add a file.",
    steps: ["Choose the language of the text.", "Add pictures or a PDF, or paste a screenshot.", "Correct the text next to the picture.", "Copy or download it."],
  },
  {
    title: "Check the result",
    content: "Words the reader wasn't sure about are marked in the picture. Click any word there to find it in the text.",
  },
  {
    title: "Two languages",
    content: "Use “Also contains” when a page mixes two languages. Leave it off otherwise: it is slower and can cause mistakes.",
  },
  {
    title: "Sideways or faint pages",
    content: "Turn a page with the arrows above the picture. For uneven light or faint print, try more contrast or black and white, then press “Read again”.",
  },
  {
    title: "Save",
    content: "Text and Word files use your corrections. The searchable PDF keeps the original pages and adds invisible text exactly as it was read.",
  },
];

export const HOW_TO_STEPS: HowToStep[] = [
  { title: "Choose the language", desc: "The reader looks for the letters and words of that language." },
  { title: "Add your files", desc: "Drop pictures or a scanned PDF on the page, or paste a screenshot. Reading starts by itself." },
  { title: "Check the text", desc: "Compare the text with the picture beside it and correct marked words." },
  { title: "Copy or download", desc: "Copy the text, or save it as a text file, Word document or searchable PDF." },
];

export const LIMITS: string[] = [
  "It reads printed text. Handwriting mostly comes out wrong.",
  "Tables and columns become plain lines of text. Fonts, sizes and layout aren't kept in the Word file.",
  "TIFF files aren't accepted, because Chrome and Firefox can't open them. Save them as PNG or PDF first.",
  `Files can be up to ${MAX_FILE_SIZE_MB} MB, and the first ${MAX_PDF_PAGES} pages of each PDF are read, one at a time.`,
  "The first time you use a language, the reader and that language's data (a few megabytes) are downloaded from jsDelivr, a public file host. That needs an internet connection. Your files aren't sent.",
];

export const FAQS: FaqItem[] = [
  { q: "Is it free?", a: "Yes. There is no account, no ads and no daily limit." },
  {
    q: "Are my documents uploaded?",
    a: "No. Pages are read by your own browser. Only the reader itself and its language data are downloaded.",
  },
  {
    q: "How do I make a scanned PDF searchable?",
    a: "Add the PDF, wait until all pages are read, choose PDF and download. The pages look the same, and you can now search, select and copy the text.",
  },
  {
    q: "Which languages can it read?",
    a: `${LANGUAGE_COUNT}, including English, Spanish, French, German, Portuguese, Russian, Arabic, Hindi, Chinese, Japanese and Korean. You can combine two.`,
  },
  {
    q: "How accurate is it?",
    a: "Clean, straight scans of printed text usually need few corrections. Blurry photos, small print and decorative fonts need more. The confidence figure is the reader's own estimate, so always check names and numbers.",
  },
  {
    q: "How do I get a better result?",
    a: "Scan at 300 dots per inch, keep the page straight and evenly lit, crop away the background and choose the right language.",
  },
  {
    q: "How does it compare with Adobe Acrobat?",
    a: "Acrobat keeps the layout when it converts a scan to Word, and can edit the scan itself. This tool gives you the text or a searchable copy, without installing or paying for anything.",
  },
];

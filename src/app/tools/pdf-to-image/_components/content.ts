import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Convert PDF to images for free";
export const INTRO = "Save PDF pages as PNG or JPG at the resolution you need. Nothing is uploaded.";
export const SUMMARY =
  "PDF to Image draws the pages you pick and saves each one as a picture, from quick 72 dpi previews to 300 dpi for print. You see the exact pixel size before you start, and several pages arrive together in one ZIP.";

export const FEATURES = [
  { title: "PNG or JPG", body: "PNG for sharp text and line art, JPG with a quality slider for photos." },
  { title: "72 to 300 dpi", body: "The resolution is stored in the file, so it prints at the original page size." },
  { title: "Only the pages you want", body: "Click pages, shift-click a run of them, or type 1-3, 7." },
  { title: "Opens protected files", body: "If you know the password, type it and the pages can be saved." },
];

export const HOW_TO_TITLE = "How to turn a PDF into images";
export const STEPS: HowToStep[] = [
  { title: "Open a PDF", desc: "Drop the file on the page. If it is protected, type its password." },
  { title: "Pick pages", desc: "All pages are picked to begin with. Click to change that, or type page numbers." },
  { title: "Choose format and resolution", desc: "150 dpi suits screens and slides. Use 300 dpi for print." },
  { title: "Download", desc: "One page saves as an image. Several pages save as a ZIP." },
];

export const LIMITS = [
  "Very large pages, such as posters, are saved at a lower resolution than you asked for, because browsers limit the size of a picture. The tool tells you when that happens.",
  "Pages are drawn on white, so transparent areas in the PDF come out white.",
  "Many pages at 300 dpi need a lot of memory. If the browser struggles, save them in smaller groups.",
];

export const FAQS: FaqItem[] = [
  { q: "Are my files uploaded anywhere?", a: "No. Pages are drawn by your browser and the PDF never leaves your device." },
  {
    q: "Which resolution should I choose?",
    a: "72 or 96 dpi for thumbnails, 150 dpi for screens and slides, 300 dpi for print. A Letter page at 300 dpi is 2550 by 3300 pixels.",
  },
  {
    q: "PNG or JPG?",
    a: "PNG keeps text and lines perfectly sharp. JPG makes smaller files for pages that are mostly photos or scans.",
  },
  {
    q: "Can I convert a password-protected PDF?",
    a: "Yes, if you know the password. It is only used in your browser to open the file and isn't stored.",
  },
  {
    q: "Does this pull out the original photos inside a PDF?",
    a: "No. It saves whole pages as pictures. A photo on the page is drawn at the resolution you choose.",
  },
  {
    q: "How are the images named?",
    a: "After the PDF and the page, such as report-page-07.png, so they sort in page order.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Picking pages",
    content: "Click a page to add or remove it. Hold Shift and click another to pick everything between. The pages box accepts ranges such as 1-3, 7.",
  },
  {
    title: "Resolution",
    content: "Higher values give more pixels and bigger files. The size of the first picked page is shown under the slider.",
  },
  {
    title: "Protected files",
    content: "If the PDF asks for a password, type it and press Open. The saved images aren't protected.",
  },
];

import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Compress a PDF for free";
export const INTRO = "Make PDFs small enough to email or upload, and see exactly what you saved. Nothing is uploaded.";
export const SUMMARY =
  "Compress PDF looks for the three things that make PDFs big: oversized images, loosely packed data and leftovers nobody sees. The usual settings keep text sharp, selectable and searchable. If a file is already as small as it gets, the tool says so instead of handing you a bigger one.";

export const FEATURES = [
  { title: "Text stays text", body: "Balanced and Small only touch images, so you can still search, copy and print crisp type." },
  { title: "Images sized to fit", body: "Each picture is measured where it appears on the page and scaled down only if it has pixels to spare." },
  { title: "Several files at once", body: "Compress a batch with the same settings and download a ZIP." },
  { title: "Honest results", body: "You see the size before and after. No smaller file, no download." },
];

export const HOW_TO_TITLE = "How to compress a PDF";
export const STEPS: HowToStep[] = [
  { title: "Add one or more PDFs", desc: "Drop them on the page. The current size shows next to each file." },
  { title: "Pick a level", desc: "Balanced suits most files. Lossless changes nothing you can see." },
  { title: "Compress", desc: "Each file shows its new size and how much it shrank." },
  { title: "Download", desc: "Save files one by one, or all of them as a ZIP." },
];

export const LIMITS = [
  "How much you save depends on the file. Scans and photo-heavy PDFs shrink a lot. Text-only PDFs are often small already.",
  "Black-and-white fax images, JPEG 2000 and CMYK images are left as they are in every level except Flatten.",
  "Flatten turns pages into pictures. The text can't be selected or searched afterwards, and links and form fields stop working.",
  "Lossless, Balanced and Small remove hidden metadata streams, page thumbnails and unused data. The title and author fields stay.",
  "PDFs that need a password can't be compressed. A certificate-based signature becomes invalid, because the file changes.",
];

export const FAQS: FaqItem[] = [
  { q: "Are my files uploaded anywhere?", a: "No. Compression runs in your browser and the PDFs never leave your device." },
  {
    q: "Which level should I choose?",
    a: "Start with Balanced: images are limited to 150 dpi, which looks good on screen and prints well. Choose Small for a tight upload limit, and Lossless when images must not change at all.",
  },
  {
    q: "Why didn't my file get smaller?",
    a: "It was probably well compressed to begin with, or it is mostly text and fonts. The tool tells you when that happens and keeps your original.",
  },
  {
    q: "Will the text still be selectable?",
    a: "Yes with Lossless, Balanced and Small. Not with Flatten, which replaces each page with a picture.",
  },
  {
    q: "When does Flatten make sense?",
    a: "When a file has thousands of drawing details, such as maps or CAD exports, or images the other levels can't change. For plain text it often makes the file bigger.",
  },
  {
    q: "Can I set an exact size, like 2 MB?",
    a: "Not directly. Try Small first, then lower the image resolution and quality with the sliders until the result fits.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Levels",
    content: "Lossless repacks the file without visible change. Balanced and Small also shrink images. Flatten redraws every page as a picture.",
  },
  {
    title: "Image resolution",
    content: "Pictures with more detail than this, at the size they appear on the page, are scaled down. 150 dpi is fine for most printing, 100 dpi for reading on screen.",
  },
  {
    title: "Image quality",
    content: "Lower values save more and show more JPEG blur. Images that wouldn't get at least a tenth smaller are left alone.",
  },
  {
    title: "Trying again",
    content: "Change the level or sliders and compress again. It always starts from your original file, so quality doesn't drop twice.",
  },
];

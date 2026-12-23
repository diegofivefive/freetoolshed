import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Convert images to PDF for free";
export const INTRO = "Put photos, scans and screenshots into one PDF, in the order you want. Nothing is uploaded.";
export const SUMMARY =
  "Image to PDF makes one page per picture. Arrange the pages, turn the sideways ones and pick a page size, and the preview shows exactly how each picture will sit on its page. JPEG photos go in without being compressed again, so they keep their full quality.";

export const FEATURES = [
  { title: "Live page preview", body: "Paper size, orientation and margins show on every page as you change them." },
  { title: "Photos the right way up", body: "Rotation saved by phones and cameras is respected, and you can turn any picture yourself." },
  { title: "Full quality or small file", body: "Keep the originals, or shrink large photos for easy emailing." },
  { title: "Location data removed", body: "Camera details and GPS position in JPEG photos aren't copied into the PDF." },
];

export const HOW_TO_TITLE = "How to make a PDF from images";
export const STEPS: HowToStep[] = [
  { title: "Add images", desc: "Drop them on the page, choose them, or paste a screenshot." },
  { title: "Arrange", desc: "Drag pictures into order, sort them by name, and turn any that are sideways." },
  { title: "Set the page", desc: "Match the picture's shape, or use Letter or A4 with a margin." },
  { title: "Download", desc: "Name the file and press Download PDF." },
];

export const LIMITS = [
  "Works with JPG, PNG, WebP, GIF, BMP and AVIF. HEIC photos from iPhones open in Safari only. In other browsers, convert them to JPG first.",
  "Each image goes on its own page. Animated images use their first frame.",
  "The PDF holds pictures, so text in a scan can't be selected. The OCR Scanner on this site can make it searchable.",
  "Smaller file limits pictures to 2200 pixels on the long side and turns transparent areas white.",
];

export const FAQS: FaqItem[] = [
  { q: "Are my photos uploaded anywhere?", a: "No. The PDF is made in your browser and your pictures never leave your device." },
  {
    q: "Will my photos lose quality?",
    a: "Not with Keep original. JPEG and PNG pictures go in without further compression. Other formats are saved as high-quality JPEG, because PDF can't hold them directly.",
  },
  {
    q: "What does Match image do?",
    a: "The page takes the shape of the picture, with no white bars. Its long side is 11 inches at most, not counting the margin, so it opens at a sensible size.",
  },
  {
    q: "How many images can I add?",
    a: "There is no set number. Each can be up to 100 MB, and your device's memory is the practical limit.",
  },
  {
    q: "How do I get a smaller PDF?",
    a: "Choose Smaller file under Image quality. Photos from a phone usually shrink a great deal.",
  },
  {
    q: "Can I mix portrait and landscape pictures?",
    a: "Yes. With Auto orientation, each page turns to suit its picture.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Adding images",
    content: "Drop, choose or paste pictures. New ones go at the end. A picture that can't be read is named in a message and skipped.",
  },
  {
    title: "Ordering",
    content: "Drag a picture to move it. On a phone, drag by the page number, or use the arrow buttons. Sort by name puts page 2 before page 10.",
  },
  {
    title: "Page size",
    content: "Match image wraps the page around the picture. Letter and A4 center it on paper, as large as the margin allows.",
  },
  {
    title: "Image quality",
    content: "Keep original is best for printing and archiving. Smaller file is best for email.",
  },
];

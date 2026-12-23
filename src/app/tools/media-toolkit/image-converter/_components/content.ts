import type { Guide, MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Image Converter",
  slug: "media-toolkit/image-converter",
  paidAlternative: "Photoshop",
  description:
    "Convert images to JPG, PNG or WebP in batches, resize them on the way, and compare sizes before and after.",
  title: "Free image converter",
  intro:
    "Convert a batch of images to JPG, PNG or WebP, resize them in the same step, and download them as a ZIP.",
  summary:
    "Drop in images, choose a format and quality, and see how much space each one saves. Your browser does the work, so batches finish quickly and nothing is uploaded. Formats your browser can't save are not offered.",
  features: [
    { title: "Opens most formats", body: "JPG, PNG, WebP, AVIF, GIF, BMP, SVG and TIFF. HEIC opens in Safari." },
    { title: "Resize as you convert", body: "Limit the longest side, the width or the height, or scale by percentage." },
    { title: "Before and after", body: "Every row shows the old and new size, with a side-by-side view." },
    { title: "Paste a screenshot", body: "Copy an image and paste it on the page to convert it." },
  ],
  howToTitle: "How to convert images",
  steps: [
    { title: "Add images", desc: "Drop files, click to choose, or paste." },
    { title: "Choose a format", desc: "Set the quality, and a size if you want to resize." },
    { title: "Convert", desc: "Each image shows its new size when it is done." },
    { title: "Download", desc: "Save single images or the whole batch as a ZIP." },
  ],
  limits: [
    "Most browsers can open AVIF images but can't save them. AVIF appears in the list only if yours can.",
    "HEIC photos from iPhones open only in browsers that can decode them, which today means Safari.",
    "Camera details such as location and date are not kept in the converted file.",
    "Animated GIF and WebP files become a still image of the first frame.",
    "Images over 16,384 pixels on a side can't be saved.",
  ],
  faqs: [
    {
      q: "Which format makes the smallest file?",
      a: "For photos, WebP is usually smaller than JPG at the same quality. For screenshots and logos with few colors, PNG and WebP both do well.",
    },
    {
      q: "How do I convert HEIC to JPG?",
      a: "Open this page in Safari on a Mac, iPhone or iPad and add the HEIC files. Other browsers can't read them. The tool tells you if yours can't.",
    },
    {
      q: "What happens to transparency?",
      a: "PNG and WebP keep it. JPG can't, so transparent areas are filled with the background color you choose.",
    },
    {
      q: "Are my images uploaded?",
      a: "No. They are converted by your own browser. For TIFF files only, the page downloads a decoder of about 10 MB from unpkg.com. The images stay on your device.",
    },
  ],
};

export const GUIDE: Guide = [
  {
    title: "Convert images",
    content: "Add images, choose a format and start.",
    steps: ["Add or paste images", "Choose the format and quality", "Choose Convert", "Download each image or the ZIP"],
  },
  {
    title: "Quality",
    content: "Applies to JPG, WebP and AVIF. 85 is a good start. Use Compare to check fine detail before going lower.",
  },
  {
    title: "Resize",
    content: "The pixel choices only shrink. To enlarge, choose By percentage and a value above 100.",
  },
];

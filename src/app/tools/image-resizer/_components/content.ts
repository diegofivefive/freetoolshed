import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Add your images", desc: "Drop them in, choose files, or paste one from the clipboard." },
  { title: "Choose the size", desc: "Set a width or height in pixels, a percentage, or keep the size and only compress." },
  { title: "Pick a format", desc: "Keep the original format or save as JPEG, WebP or PNG. Set the quality or a file size limit." },
  { title: "Resize and download", desc: "Compare the sizes before and after, then download one image or all of them as a ZIP." },
];

export const LIMITS: string[] = [
  "Photo details such as the camera, date and location (EXIF) are not kept. Photos are saved the right way up.",
  "Animated GIFs and WebPs are saved as a still image of the first frame.",
  "HEIC photos from an iPhone open only in browsers that support them, such as Safari. RAW camera files are not supported.",
  "Making an image larger can't add detail that was never there.",
  "Colors are saved in sRGB, so very vivid wide-gamut photos may look slightly calmer.",
];

export const FAQS: FaqItem[] = [
  {
    q: "Are my images uploaded?",
    a: "No. They are opened, resized and saved by your own browser.",
  },
  {
    q: "How do I get an image under a certain size, such as 200 KB?",
    a: "Turn on Limit file size and type the number. The tool looks for the highest quality that fits. If even a low quality is too big, it makes the image smaller and tells you.",
  },
  {
    q: "Which format should I choose?",
    a: "JPEG for photos that have to open everywhere. WebP for websites, because it is usually smaller at the same quality. PNG for screenshots, logos and anything with transparency or sharp edges.",
  },
  {
    q: "Why did my file get bigger?",
    a: "Usually because the original was already compressed more strongly, or because a photo was saved as PNG. Lower the quality, or choose JPEG or WebP.",
  },
  {
    q: "How many images can I do at once?",
    a: "There is no set limit. They are processed one after another, so a large batch takes longer. Very large batches are limited by the memory of your device.",
  },
  {
    q: "Will I lose quality?",
    a: "Shrinking removes pixels, but at the new size the result looks sharp. Saving as JPEG or WebP also loses a little detail, which is hard to see at a quality of 80 or more. Your original files are never changed.",
  },
];

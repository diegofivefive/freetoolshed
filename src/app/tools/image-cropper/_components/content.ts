import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Open an image", desc: "Drop a picture in, choose a file, or paste one from the clipboard." },
  { title: "Choose the shape", desc: "Leave it free, pick a ratio, or turn on Circle. The width and height can also be typed in pixels." },
  { title: "Position it", desc: "Drag the box over the part you want. Straighten, rotate or flip the picture if it needs it." },
  { title: "Download", desc: "Choose JPEG, PNG or WebP and save. Set an output width if you need an exact pixel size." },
];

export const LIMITS: string[] = [
  "It handles one image at a time.",
  "Passport presets set the shape only. They don't check the size of the face, the background or other rules, so compare the result with the official requirements.",
  "Straightening has to recalculate the pixels, which softens the picture very slightly. Quarter turns and flips don't.",
  "Photo details such as the camera, date and location (EXIF) are not kept.",
  "Phones limit how large a saved image can be, so very big photos may need a smaller crop there.",
];

export const FAQS: FaqItem[] = [
  {
    q: "Does cropping lower the quality?",
    a: "The pixels inside the crop are taken straight from the original. PNG keeps them exactly. JPEG and WebP compress again when saving, which is hard to see at the default quality of 92.",
  },
  {
    q: "How do I crop to an exact size, such as 1080 × 1080?",
    a: "Pick the square shape, place the crop, and type 1080 as the output width. If you want a crop of exactly 1080 original pixels instead, type it in the Width box.",
  },
  {
    q: "How do I make a round picture?",
    a: "Turn on Circle and save as PNG or WebP, so that the corners are transparent. JPEG can't be transparent and gets white corners.",
  },
  {
    q: "Can I use it for a passport photo?",
    a: "You can get the right shape, for example 2 × 2 inches for the US or 35 × 45 mm for many other countries. Whether the photo is accepted depends on more than its shape, so check the official rules.",
  },
  {
    q: "Why does the crop get smaller when I straighten?",
    a: "A tilted picture has slanted edges. The crop shrinks just enough to stay on the picture, and grows back when you turn the angle back.",
  },
  {
    q: "Is my picture uploaded?",
    a: "No. Everything happens in your browser, and the picture never leaves your device.",
  },
];

import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Pick a color", desc: "Drag in the square, type a value, or click a pixel in an image." },
  { title: "Copy the format you need", desc: "HEX, RGB, HSL and OKLCH each have a copy button." },
  { title: "Build a palette", desc: "Click any shade or matching color to use it, or copy the whole set as CSS variables." },
  { title: "Check the contrast", desc: "Open Contrast, set the background, and use the suggested color if the pair fails." },
];

export const LIMITS: string[] = [
  "Works in sRGB, the range of ordinary screens. OKLCH colors outside it are brought to the nearest color with less chroma.",
  "Opacity is ignored. Contrast is worked out for solid colors.",
  "Images wider or taller than 1,600 pixels are scaled down for picking, so a single pixel can be an average of its neighbors.",
  "Picking from anywhere on the screen needs a browser with that feature, such as Chrome or Edge on a computer.",
  "Contrast is one part of accessibility. Passing it doesn't make a whole page conform to WCAG.",
];

export const FAQS: FaqItem[] = [
  {
    q: "What contrast ratio do I need?",
    a: "WCAG 2.2 level AA asks for at least 4.5:1 for normal text, and 3:1 for large text and for icons and controls. Level AAA asks for 7:1 and 4.5:1. Large means at least 24 px, or 18.66 px in bold.",
  },
  {
    q: "How does it find a color that passes?",
    a: "It keeps the hue and changes only the lightness, in small steps, until the pair reaches the ratio. That gives the closest match to the color you started with.",
  },
  {
    q: "What is OKLCH?",
    a: "A way to describe color by lightness, chroma and hue that follows how people see. Two colors with the same lightness value look about equally light, which isn't true in HSL. Current browsers support it in CSS.",
  },
  {
    q: "How do I get the color of something in a photo?",
    a: "Open From an image, add the photo and click the spot. The magnifier shows the exact pixel under the pointer.",
  },
  {
    q: "Why does a ratio of 4.499 fail?",
    a: "WCAG doesn't allow rounding up. The ratio shown here is rounded down, so it never looks better than it is.",
  },
  {
    q: "Are my images or colors sent anywhere?",
    a: "No. Images are read in your browser only. The current color and the ones you save are kept in this browser.",
  },
];

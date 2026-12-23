import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Find your question", desc: "Pick the sentence that matches what you want to know, or open Discount, Tip or Markup and margin." },
  { title: "Fill in the numbers", desc: "Type in the blanks. Commas, currency signs and percent signs are fine." },
  { title: "Read the answer", desc: "The result updates as you type, with the steps underneath. Copy it with one click." },
];

export const LIMITS: string[] = [
  "Answers are shown with up to 6 decimal places. Money is rounded to the cent.",
  "Tax rules differ from place to place. Tax is added here after the discounts, which is common but not universal.",
];

export const FAQS: FaqItem[] = [
  {
    q: "How do I work out a percentage of a number?",
    a: "Divide the percentage by 100 and multiply by the number. For 15% of 80: 15 ÷ 100 = 0.15, and 0.15 × 80 = 12.",
  },
  {
    q: "How do I work out a percentage change?",
    a: "Subtract the old number from the new one, divide by the old number, and multiply by 100. From 80 to 100 is 20 ÷ 80 × 100 = 25% up.",
  },
  {
    q: "Why does a 20% rise followed by a 20% fall not cancel out?",
    a: "The fall is taken from a bigger number. 100 goes up to 120, and 20% of 120 is 24, which leaves 96.",
  },
  {
    q: "What is the difference between markup and margin?",
    a: "Both compare profit with something. Markup compares it with the cost, and margin compares it with the price. Buying at 80 and selling at 100 is a 25% markup and a 20% margin.",
  },
  {
    q: "Do two discounts add up?",
    a: "No. The second is taken from the already reduced price. 20% off and then 10% off is 28% off in total, not 30%.",
  },
  {
    q: "How are uneven tip splits handled?",
    a: "Each share is rounded up to the next cent so that together they cover the bill. The cent or two left over is counted as part of the tip.",
  },
];

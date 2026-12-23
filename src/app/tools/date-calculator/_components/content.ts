import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Choose what you need", desc: "Days between, Add or subtract, Business days, or Age." },
  { title: "Set the dates", desc: "Type or pick them. The Today button fills in the current date from your device." },
  { title: "Adjust the details", desc: "Include the last day, change which days are the weekend, or list holidays, one per line." },
  { title: "Copy the result", desc: "The answer updates as you type and can be copied as text." },
];

export const LIMITS: string[] = [
  "No holidays are built in, because they differ by country, state and employer. Enter the ones that apply to you.",
  "Dates use the modern Gregorian calendar throughout, including for years before it was adopted.",
  "It works with whole days. Hours and minutes are not included.",
];

export const FAQS: FaqItem[] = [
  {
    q: "Is the last day included in the count?",
    a: "Not unless you tick the box. Monday to Friday is 4 days apart, but it covers 5 days if you count both ends, which is what you want for things like days of leave.",
  },
  {
    q: "What is one month after January 31?",
    a: "The last day of February, because there is no February 31. The calculator moves to the end of the month and tells you when it did.",
  },
  {
    q: "How are business days counted?",
    a: "Every day in the range is counted, then weekends and your listed holidays are taken out. A holiday that falls on a weekend is not taken out twice.",
  },
  {
    q: "Is the start date counted when I add business days?",
    a: "No. One business day after a Friday is the following Monday, if weekends are Saturday and Sunday.",
  },
  {
    q: "How is age worked out for someone born on February 29?",
    a: "In years without a February 29, the birthday is counted as March 1. Some places use February 28 for legal purposes, so check locally if it matters.",
  },
  {
    q: "Why do other calculators sometimes differ by a day?",
    a: "Usually because they include the last day, or because they store a date as a moment in time and a clock change shifts it. This one counts calendar days only.",
  },
];

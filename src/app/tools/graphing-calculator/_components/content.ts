import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const STEPS: HowToStep[] = [
  { title: "Type a function", desc: "Enter something like y = x^2 - 4 or 2sin(x). The curve appears as you type, and a problem is explained under the line." },
  { title: "Move and zoom", desc: "Drag the graph, and scroll or pinch to zoom. Fit sets the height so your curves fill the view." },
  { title: "Read the key points", desc: "Zeros, maximums, minimums and intersections in view are marked and listed. Point at a curve or use Trace for any other value." },
  { title: "Use the other tabs", desc: "Get a table of values, statistics with regression, matrix operations, or probability distributions." },
];

export const LIMITS: string[] = [
  "Everything is calculated numerically, so results are decimals. It doesn't solve equations algebraically or show derivatives and integrals as formulas.",
  "Key points are found for functions of x inside the current view. Very narrow peaks can be missed until you zoom in.",
  "Equations such as x^2 + y^2 = 25 are drawn on a fine grid, so sharp corners and self-crossings can look slightly rounded.",
  "It isn't a TI-84 emulator. The keypad follows its layout, but there are no programs, stored variables, Ans or finance apps.",
];

export const FAQS: FaqItem[] = [
  {
    q: "What kinds of equations can it graph?",
    a: "Functions of x, inequalities with y on the left, equations in x and y such as circles, polar curves in theta, parametric curves in t, vertical lines and single points. Piecewise functions work with the form y = x < 0 ? -x : x^2.",
  },
  {
    q: "How do I find zeros and intersections?",
    a: "They are marked as soon as you type. Key points in view are also listed beside the graph with their coordinates. Pan or zoom out to find ones outside the view.",
  },
  {
    q: "Is log base 10 or the natural log?",
    a: "log(x) is base 10 and ln(x) is the natural log, the same as on a TI-84. For another base, write log(x, 2).",
  },
  {
    q: "Can I use degrees?",
    a: "Yes. Switch between radians and degrees at the top. It changes every trigonometric function, and the angle in polar curves.",
  },
  {
    q: "How do sliders work?",
    a: "Any single letter that isn't x, y, t or e becomes a slider. Type y = a*sin(b*x) and sliders for a and b appear under the list. Put a * between letters, because ab would be read as one name.",
  },
  {
    q: "Can I use it in an exam?",
    a: "Usually not. Exams that allow a graphing calculator generally ask for an approved handheld or their own built-in one, so check the rules of your exam. It's fine for homework and study if your teacher allows it.",
  },
  {
    q: "Is my work saved?",
    a: "Functions, lists, matrices and the view are kept in this browser and are there when you come back. Nothing is sent to a server. Clearing your browser data removes them.",
  },
];

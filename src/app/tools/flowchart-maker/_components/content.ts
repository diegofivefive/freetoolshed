import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const SHORTCUTS: [string, string][] = [
  ["Double-click", "Write in a shape or on a line, or add a step"],
  ["Enter", "Write in the selected shape"],
  ["Shift+Enter", "New line while writing"],
  ["Shift+click", "Add to the selection"],
  ["Delete", "Delete"],
  ["Ctrl+Z", "Undo"],
  ["Ctrl+Shift+Z or Ctrl+Y", "Redo"],
  ["Ctrl+C, X, V", "Copy, cut, paste"],
  ["Ctrl+D", "Duplicate"],
  ["Ctrl+A", "Select everything"],
  ["Arrow keys", "Move by 1, or by 10 with Shift"],
  ["Alt while dragging", "Ignore the grid"],
  ["Shift while dragging", "Move straight, or keep proportions"],
  ["Space and drag", "Move the canvas"],
  ["Ctrl+scroll", "Zoom"],
  ["+ and −", "Zoom in and out"],
  ["0", "Show everything"],
  ["V and H", "Select, or move the canvas"],
  ["Ctrl+S", "Export"],
  ["Escape", "Cancel or deselect"],
];

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Build a chart quickly",
    content: "Point at a shape to see four dots around it.",
    steps: [
      "Click a dot to add the next step on that side.",
      "Drag a dot to another shape to connect them.",
      "Drag a dot to an empty spot to add a step there.",
    ],
  },
  {
    title: "Write",
    content: "Double-click a shape or a line and type. Press Enter when you are done, or Shift+Enter for a new line.",
  },
  {
    title: "Arrange",
    content:
      "Drag over several shapes to select them, then line them up or space them evenly in the panel. Shapes snap to each other and to the grid; hold Alt to place them freely.",
  },
  {
    title: "Lines",
    content:
      "Select a line to drag its ends to other shapes, bend it by the square handle, or change its path, arrows and style in the panel.",
  },
  {
    title: "Move around",
    content: "Click the canvas, then scroll to move and hold Ctrl (⌘ on a Mac) while scrolling to zoom. On a touch screen, drag with one finger and pinch to zoom.",
  },
  {
    title: "Your flowcharts",
    content: "Changes are saved in this browser as you go. Open shows all your flowcharts and the templates. Export as JSON to move one to another device.",
  },
];

export const HOW_TO_STEPS: HowToStep[] = [
  { title: "Pick a start", desc: "Choose a template or begin with an empty canvas." },
  { title: "Add and connect steps", desc: "Click the dots around a shape to add the next step, or drag them to connect shapes." },
  { title: "Write and arrange", desc: "Double-click to write. Change colors and line styles in the panel." },
  { title: "Export", desc: "Save a PNG, SVG or PDF, or a JSON file you can edit again." },
];

export const LIMITS: string[] = [
  "One person edits at a time. There is no shared editing or commenting.",
  "It doesn't open files from Visio, Lucidchart or draw.io, only its own JSON files.",
  "Flowcharts are stored in this browser only. Clearing the site data deletes them, so export the ones you need.",
  "Text in PDF files is real text for western European languages. A chart with other scripts or emoji is placed in the PDF as a picture.",
  "Each chart is a single page. Large charts are scaled down to fit A4 or Letter; choose “Fit to chart” to avoid that.",
];

export const FAQS: FaqItem[] = [
  { q: "Is it free?", a: "Yes. There is no account, no ads, no watermark and no limit on shapes or charts." },
  {
    q: "What do the flowchart shapes mean?",
    a: "A rounded bar is the start or end, a rectangle is a step, a diamond is a decision, a slanted box is input or output, a box with a wavy bottom is a document and a cylinder is a database.",
  },
  {
    q: "Where are my flowcharts saved?",
    a: "In this browser, on this device. They aren't sent anywhere. Export a JSON file to back one up or to continue on another device.",
  },
  {
    q: "Can I use the chart in Word, PowerPoint or Google Docs?",
    a: "Yes. Export a PNG, or copy the picture and paste it. Recent versions of Word and PowerPoint also accept SVG, which stays sharp when enlarged.",
  },
  {
    q: "Can I use it on a phone?",
    a: "Yes, for viewing and small changes. A mouse and a larger screen are far more comfortable for building a chart.",
  },
  {
    q: "How does it compare with Lucidchart or Visio?",
    a: "Those offer shared editing, large shape libraries and links to other programs. This is a quick way to draw a clean flowchart without signing up.",
  },
];

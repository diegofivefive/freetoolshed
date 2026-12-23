import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "markdown-editor",
  title: "Free Markdown editor",
  intro: "Write Markdown with a live preview beside it, then save it as Markdown, a web page or a PDF.",
  summary:
    "A quiet two-pane editor for notes, READMEs and drafts. The toolbar writes the Markdown for you, the preview follows as you type and scroll, and your draft is kept in this browser until you clear it.",
  features: [
    {
      title: "GitHub-style Markdown",
      body: "Tables, task lists, strikethrough, fenced code and automatic links, as well as the basics.",
    },
    {
      title: "Toolbar and shortcuts",
      body: "Format a selection with a click or Ctrl/Cmd+B, I and K. Lists continue when you press Enter.",
    },
    {
      title: "Panes that scroll together",
      body: "The preview keeps to the paragraph you are looking at, even next to long tables and images.",
    },
    {
      title: "Clean exports",
      body: "Save a .md file, a single .html page with its styles inside, or a PDF with text you can select.",
    },
  ],
  howToTitle: "How to write and export Markdown",
  steps: [
    { title: "Write or open", desc: "Start typing, or open a .md or .txt file." },
    { title: "Format", desc: "Use the toolbar, or type the Markdown yourself." },
    { title: "Check the preview", desc: "Switch between writing, both panes and preview only." },
    { title: "Export", desc: "Save Markdown or HTML, or choose PDF and pick \"Save as PDF\" in the print window." },
  ],
  limits: [
    "It holds one document at a time. Export a copy before you start another.",
    "The draft lives in this browser only and disappears if you clear site data, so save important work as a file.",
    "Footnotes, math formulas, diagrams and code coloring are not supported.",
    "Scripts, styles and forms inside your Markdown are removed from the preview and the exports for safety.",
    "Images are linked, not embedded. They load from their own address in the preview and in an exported page.",
  ],
  faqs: [
    {
      q: "What is Markdown?",
      a: "A way to format plain text with ordinary characters: # for a heading, ** around bold words, - for a list. The file stays readable in any program and is used by GitHub, Reddit, note apps and many websites.",
    },
    {
      q: "Is my writing saved?",
      a: "Your draft is stored in this browser on this device while you type, and it is there when you come back. It isn't uploaded. New document removes it.",
    },
    {
      q: "How do I make a PDF?",
      a: "Choose Export, then PDF. Your browser's print window opens with only the document in it. Pick \"Save as PDF\" as the destination. Page size and margins can be changed there too.",
    },
    {
      q: "Does the exported HTML need other files?",
      a: "No. The styles are inside the page, so it opens anywhere, even offline. Pictures are the exception because they stay at their original address.",
    },
    {
      q: "Can I use HTML in my Markdown?",
      a: "Yes, for harmless tags such as details, sub, kbd or an image with a width. Scripts, styles and forms are removed.",
    },
    {
      q: "Which Markdown does it follow?",
      a: "GitHub Flavored Markdown, so what you see here is close to what GitHub shows. GitHub adds a few extras, such as footnotes and alerts, that this editor doesn't have.",
    },
  ],
};

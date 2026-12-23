import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "word-counter",
  title: "Free word counter",
  intro:
    "Counts words, characters and reading time while you type, and cleans up or changes the case of your text.",
  summary:
    "Paste or write your text and every count updates live. Check it against a limit, see which words you lean on, and fix spacing, line breaks or capitals with one click. Your draft stays in this browser until you erase it.",
  features: [
    {
      title: "Every count in view",
      body: "Words, characters with and without spaces, sentences, paragraphs, lines, reading time and speaking time.",
    },
    {
      title: "Limits that warn you",
      body: "Check against an X post, page title, search description, caption, essay or your own limit.",
    },
    {
      title: "Case changes and clean-up",
      body: "Ten letter cases and nine clean-up actions, on all of the text or only the part you select. Undo works.",
    },
    {
      title: "Works beyond English",
      body: "Counts words in Chinese, Japanese and Thai, which don't put spaces between them.",
    },
  ],
  howToTitle: "How to count words",
  steps: [
    { title: "Add your text", desc: "Type, paste, or open a plain text file." },
    { title: "Read the counts", desc: "They update as you type. Select part of the text to count only that part." },
    { title: "Set a limit", desc: "Choose a preset or your own number to see how much room is left." },
    { title: "Tidy up", desc: "Change the case or run a clean-up, then copy the text or save it as a file." },
  ],
  limits: [
    "It opens plain text files. For Word or PDF documents, copy the text and paste it here.",
    "Other programs split words a little differently, so counts can differ by a few. Here a hyphenated word counts as one.",
    "Reading time assumes 238 words a minute and speaking time 150. Both are averages for English.",
    "Your draft is kept in this browser only. On a shared computer, use Erase when you finish.",
    "It doesn't check spelling, grammar or plagiarism.",
  ],
  faqs: [
    {
      q: "How are words counted?",
      a: "Text is split at spaces, line breaks and long dashes, and anything with a letter or digit counts as a word. \"Well-known\" and \"don't\" are one word each. For Chinese, Japanese, Thai and similar scripts, your browser's own dictionary finds the words.",
    },
    {
      q: "Do characters include spaces?",
      a: "Both numbers are shown. Characters includes spaces and line breaks, and there is a separate count without them. An emoji or an accented letter counts as one character.",
    },
    {
      q: "Why is the X count different from the character count?",
      a: "X counts every link as 23 characters, and emoji and most Chinese, Japanese and Korean characters as 2. The X limit here follows those rules.",
    },
    {
      q: "What counts as a paragraph?",
      a: "Every line that has text in it, the way word processors count. Empty lines are skipped.",
    },
    {
      q: "Is my text uploaded?",
      a: "No. Counting happens in your browser. A copy of your draft is kept in this browser's storage so you can come back to it, and Erase removes it.",
    },
    {
      q: "Can I change only part of the text?",
      a: "Yes. Select the part first, then choose a case or a clean-up. With nothing selected, the change applies to all of the text.",
    },
  ],
};

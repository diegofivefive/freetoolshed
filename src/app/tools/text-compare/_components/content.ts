import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "text-compare",
  title: "Free text compare",
  intro: "Paste two versions of a text or open two files to see every line and word that changed.",
  summary:
    "Differences appear as you type. Edited lines are matched to each other, so you see the words that changed instead of a whole paragraph marked twice. Fold away what stayed the same, or save the changes as a patch.",
  features: [
    {
      title: "Lines and words",
      body: "Added, removed and edited lines are colored and signed, with the changed words marked inside each line.",
    },
    {
      title: "Side by side or unified",
      body: "Two columns for reading, or one column like a code review.",
    },
    {
      title: "Ignore what doesn't matter",
      body: "Skip differences in capital letters or in spacing.",
    },
    {
      title: "Save a patch",
      body: "Download a standard .patch file that git apply and patch can use.",
    },
  ],
  howToTitle: "How to compare two texts",
  steps: [
    { title: "Add the original", desc: "Paste the old version on the left, or open or drop a file." },
    { title: "Add the new version", desc: "Put the other version on the right." },
    { title: "Read the differences", desc: "Step through the changes with the arrow buttons." },
    { title: "Save them", desc: "Download a patch if you need to apply the changes elsewhere." },
  ],
  limits: [
    "Each side can be up to 5 MB of plain text. For Word or PDF documents, copy the text out first.",
    "Moved text shows as removed in one place and added in another.",
    "Very large texts with little in common are lined up less closely. The tool tells you when that happens.",
    "Windows line endings are converted when you open a file, so a patch may need git apply --ignore-whitespace on such a file.",
    "It compares two versions. It can't merge them or do a three-way comparison.",
  ],
  faqs: [
    {
      q: "Can I compare code?",
      a: "Yes. It works on any plain text, including source code, configuration, CSV, JSON and logs. It compares text and doesn't take the rules of a programming language into account.",
    },
    {
      q: "Is my text uploaded?",
      a: "No. The comparison runs in your browser, and this tool doesn't keep a copy. The text is gone when you close the page.",
    },
    {
      q: "Can I compare two Word documents?",
      a: "Not directly. Open each one, select everything, copy it and paste it into a side. You'll see changes in the words but not in the formatting.",
    },
    {
      q: "What does \"ignore spacing\" do?",
      a: "It treats several spaces or tabs as one and ignores them at the start and end of a line. A line that differs only in this way counts as unchanged.",
    },
    {
      q: "What is a patch file?",
      a: "A text file that lists the changes between two versions. Someone with the original can apply it with git apply or the patch command to get the new version. It always contains the exact differences, whatever you chose to ignore on screen.",
    },
    {
      q: "Why is a line shown as removed and added instead of changed?",
      a: "Two lines are matched as an edit only when they share enough words. Below that, showing them separately is easier to read.",
    },
  ],
};

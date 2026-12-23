import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "regex-tester",
  title: "Free regex tester",
  intro:
    "Try a JavaScript regular expression on your own text, see what it matches, and read what each part means.",
  summary:
    "Matches light up as you type, with every group listed beside them. Preview a replacement, look up syntax without leaving the page, and get a plain-English explanation of a pattern you didn't write. A pattern that runs away is stopped, so it can't freeze the page.",
  features: [
    {
      title: "Matches and groups",
      body: "Each match shows its position, its numbered and named groups, and is highlighted in the text.",
    },
    {
      title: "Explained piece by piece",
      body: "The pattern is taken apart into tokens with a short description of each, following the flags you set.",
    },
    {
      title: "Replacement preview",
      body: "See the whole text after replacing, with $1, $<name> and the other codes JavaScript supports.",
    },
    {
      title: "Safe from runaway patterns",
      body: "Matching runs separately from the page and stops after two seconds, with advice on what to change.",
    },
  ],
  howToTitle: "How to test a regular expression",
  steps: [
    { title: "Enter a pattern", desc: "Type it without slashes, or paste a literal such as /ab+c/gi and the flags are set for you." },
    { title: "Add test text", desc: "Paste a realistic sample, including lines that should not match." },
    { title: "Check the matches", desc: "Look at the highlights and the groups in the list." },
    { title: "Copy it", desc: "Copy the finished expression as a JavaScript literal." },
  ],
  limits: [
    "It uses your browser's JavaScript engine. Python, PHP, Java, Go and others differ in places, such as possessive quantifiers, inline flags and \\A or \\Z.",
    "The match list and highlights stop at 5,000 matches. A replacement still covers the whole text.",
    "Test text can be up to 1 million characters.",
    "Newer syntax, such as the v flag or (?i:...), needs a recent browser.",
    "The explanation covers syntax. It can't tell you whether the pattern does what you intended.",
  ],
  faqs: [
    {
      q: "Which flavor of regex is this?",
      a: "JavaScript (ECMAScript), run by the browser you are using. Most basic patterns work the same in other languages, but check the details there before you rely on them.",
    },
    {
      q: "Why was my pattern stopped?",
      a: "Some patterns make the engine try a huge number of combinations, usually when one repetition sits inside another, as in (a+)+$. Make the inner part more specific, remove the nested + or *, or limit it with {1,50}.",
    },
    {
      q: "Why do I only get one match?",
      a: "The \"All matches\" flag (g) is off. Without it, JavaScript stops at the first match, and a replacement changes only that one.",
    },
    {
      q: "Do I need to escape the forward slash?",
      a: "Not in the pattern box. In JavaScript code between slashes you do, and the copied literal does it for you.",
    },
    {
      q: "Can I match letters with accents?",
      a: "Yes. \\w covers only a-z, digits and the underscore. Turn on the u flag and use \\p{L} for a letter in any language.",
    },
    {
      q: "Is my text uploaded?",
      a: "No. The pattern and the text stay in your browser and are not stored.",
    },
  ],
};

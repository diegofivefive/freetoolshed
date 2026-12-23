import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "json-formatter",
  title: "Free JSON formatter",
  intro:
    "Format, check and explore JSON, and convert it to or from YAML and CSV. Mistakes are explained with their line and column.",
  summary:
    "Paste JSON and see it formatted at once, or read in plain words what is wrong and where. Browse large files as a tree, search them, copy the path to any value, and turn data into YAML or a spreadsheet-ready CSV.",
  features: [
    {
      title: "Errors you can act on",
      body: "\"A comma is missing before this\" with the line, the column and a button that takes you there. Common slips can be repaired for you.",
    },
    {
      title: "Every digit survives",
      body: "Numbers stay exactly as written, so a 20-digit id is not rounded on the way through.",
    },
    {
      title: "A tree you can search",
      body: "Fold branches, find names and values, and copy a path such as $.users[0].name.",
    },
    {
      title: "YAML and CSV, both ways",
      body: "Nested objects become dotted columns in CSV. CSV and YAML files turn into clean JSON.",
    },
  ],
  howToTitle: "How to format and check JSON",
  steps: [
    { title: "Paste or open", desc: "Add JSON, YAML or CSV. Choose which one it is above the box." },
    { title: "Fix mistakes", desc: "If something is wrong, the message shows where. Repair handles the usual slips." },
    { title: "Choose a view", desc: "Formatted, minified, tree, YAML or CSV." },
    { title: "Copy or save", desc: "Copy the result or download it with the right file extension." },
  ],
  limits: [
    "JSON and CSV can be up to 10 MB and YAML up to 2 MB. Very large files take a moment to redraw.",
    "It checks that JSON is well formed. It doesn't validate against a JSON Schema.",
    "JSON can't hold comments, so comments in YAML are lost when you convert it.",
    "CSV has no nesting. Lists inside a row are written into one cell as JSON, and converting back gives you text there.",
    "Escapes are normalized: \\u00e9 in the input comes out as é, which means the same.",
  ],
  faqs: [
    {
      q: "Is my data uploaded?",
      a: "No. Everything runs in your browser and nothing is stored, so the text is gone when you close the page.",
    },
    {
      q: "Why does another formatter change my long ids?",
      a: "Many tools read numbers as 64-bit floating point, which keeps about 16 digits. This one keeps numbers as text from start to finish. It also tells you when your data has such numbers, because the program that reads the file may still round them. Storing them as text avoids that.",
    },
    {
      q: "What does Repair fix?",
      a: "Comments, trailing commas, single quotes, names without quotes, and the Python words True, False and None. It can't guess missing brackets or commas between values.",
    },
    {
      q: "How does JSON become CSV?",
      a: "A list of objects becomes one row per object, with a column for every name found. Nested objects become columns such as address.city. A single object becomes one row, and a list of lists is written as plain rows.",
    },
    {
      q: "What happens to codes such as 007 in a CSV?",
      a: "They stay text, because a JSON number can't start with a zero. Turn off \"Detect numbers\" to keep every cell as text.",
    },
    {
      q: "Is it an error to use the same name twice in an object?",
      a: "It isn't strictly invalid, but most programs keep only the last one. The formatter keeps both and shows a warning.",
    },
  ],
};

export const FLAGS: { flag: string; name: string; hint: string }[] = [
  { flag: "g", name: "All matches", hint: "Find every match instead of stopping at the first" },
  { flag: "i", name: "Ignore case", hint: "Capital and small letters are the same" },
  { flag: "m", name: "Multiline", hint: "^ and $ match at the start and end of every line" },
  { flag: "s", name: "Dot matches all", hint: ". also matches line breaks" },
  { flag: "u", name: "Unicode", hint: "Treat emoji and rare characters as one, and allow \\p{...}" },
  { flag: "v", name: "Unicode sets", hint: "Like u, with set operations inside [ ]. Can't be combined with u" },
  { flag: "y", name: "Sticky", hint: "Each match must start where the last one ended" },
];

export interface Example {
  id: string;
  name: string;
  pattern: string;
  flags: string;
  text: string;
  replacement?: string;
}

export const EXAMPLES: Example[] = [
  {
    id: "email",
    name: "Email addresses",
    pattern: "[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+",
    flags: "g",
    text: "Write to ana@example.com or sales+uk@shop.example.co.uk.\nThis one is broken: name@localhost",
  },
  {
    id: "url",
    name: "Web addresses",
    pattern: "https?:\\/\\/[^\\s<>\"]+[^\\s<>\".,;:!?)]",
    flags: "gi",
    text: "See https://example.com/docs?page=2, or http://example.org.\nNot a link: example.net",
  },
  {
    id: "date",
    name: "Dates, with named groups",
    pattern: "(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])",
    flags: "g",
    text: "Start: 2025-03-14\nEnd: 2025-12-01\nInvalid: 2025-13-40",
    replacement: "$<day>/$<month>/$<year>",
  },
  {
    id: "ipv4",
    name: "IPv4 addresses",
    pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b",
    flags: "g",
    text: "Gateway 192.168.0.1, DNS 8.8.8.8\nNot valid: 300.1.1.1",
  },
  {
    id: "color",
    name: "Hex colors",
    pattern: "#(?:[0-9a-f]{6}|[0-9a-f]{3})\\b",
    flags: "gi",
    text: "color: #1a2B3c;\nbackground: #fff;\nborder: #12345;",
  },
  {
    id: "phone",
    name: "US phone numbers",
    pattern: "\\(?(\\d{3})\\)?[-. ]?(\\d{3})[-. ]?(\\d{4})\\b",
    flags: "g",
    text: "(555) 010-1234\n555.010.9876\n5550104321",
    replacement: "$1-$2-$3",
  },
  {
    id: "repeat",
    name: "Repeated words",
    pattern: "\\b(\\w+)\\s+\\1\\b",
    flags: "gi",
    text: "It was the the best of times.\nWe need to to talk.",
    replacement: "$1",
  },
  {
    id: "trim",
    name: "Spaces at line ends",
    pattern: "[ \\t]+$",
    flags: "gm",
    text: "First line   \nSecond line\t\nThird line",
    replacement: "",
  },
  {
    id: "thousands",
    name: "Thousands separators",
    pattern: "\\B(?=(?:\\d{3})+(?!\\d))",
    flags: "g",
    text: "Population: 8336817\nBudget: 1250000",
    replacement: ",",
  },
  {
    id: "letters",
    name: "Words in any language",
    pattern: "[\\p{L}\\p{M}]+(?:['’-][\\p{L}\\p{M}]+)*",
    flags: "gu",
    text: "Zoë's café, Größe, Привет, 東京 and mother-in-law",
  },
];

export const CHEAT_SHEET: { title: string; items: { token: string; meaning: string }[] }[] = [
  {
    title: "Characters",
    items: [
      { token: ".", meaning: "Any character except a line break" },
      { token: "\\d", meaning: "Digit" },
      { token: "\\w", meaning: "Letter a-z, digit or _" },
      { token: "\\s", meaning: "Space, tab or line break" },
      { token: "\\D", meaning: "Not a digit (also \\W, \\S)" },
      { token: "[abc]", meaning: "One of a, b or c" },
      { token: "[^abc]", meaning: "Anything except a, b or c" },
      { token: "[a-z]", meaning: "One letter from a to z" },
      { token: "\\p{L}", meaning: "Letter in any language (needs u)" },
    ],
  },
  {
    title: "How many",
    items: [
      { token: "*", meaning: "Zero or more" },
      { token: "+", meaning: "One or more" },
      { token: "?", meaning: "Zero or one" },
      { token: "{3}", meaning: "Exactly 3" },
      { token: "{2,5}", meaning: "2 to 5" },
      { token: "{2,}", meaning: "2 or more" },
      { token: "+?", meaning: "One or more, as few as possible" },
    ],
  },
  {
    title: "Position",
    items: [
      { token: "^", meaning: "Start of the text (or line with m)" },
      { token: "$", meaning: "End of the text (or line with m)" },
      { token: "\\b", meaning: "Edge of a word" },
      { token: "(?=abc)", meaning: "Followed by abc" },
      { token: "(?!abc)", meaning: "Not followed by abc" },
      { token: "(?<=abc)", meaning: "Preceded by abc" },
      { token: "(?<!abc)", meaning: "Not preceded by abc" },
    ],
  },
  {
    title: "Groups",
    items: [
      { token: "(abc)", meaning: "Captured group" },
      { token: "(?<name>abc)", meaning: "Captured group with a name" },
      { token: "(?:abc)", meaning: "Group that isn't captured" },
      { token: "a|b", meaning: "a or b" },
      { token: "\\1", meaning: "Same text as group 1" },
      { token: "\\k<name>", meaning: "Same text as the named group" },
    ],
  },
];

export const REPLACEMENT_CODES = [
  { token: "$1", meaning: "Group 1" },
  { token: "$<name>", meaning: "Named group" },
  { token: "$&", meaning: "The whole match" },
  { token: "$$", meaning: "A dollar sign" },
];

import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "encoder-decoder",
  title: "Free encoder and decoder",
  intro:
    "Base64, URLs, HTML entities, hex, JWTs and Unix timestamps in one place. Type in either box and the other follows.",
  summary:
    "Six small converters that developers reach for every day. Encoding and decoding happen as you type, text is always treated as UTF-8 so accents and emoji survive, and when something can't be decoded you are told why.",
  features: [
    {
      title: "Both directions at once",
      body: "Edit the plain text or the encoded text. There is no mode to switch and no button to press.",
    },
    {
      title: "Files and Base64",
      body: "Turn a file up to 25 MB into Base64 or a data URL, and save decoded Base64 as a file.",
    },
    {
      title: "Read a JWT",
      body: "See the header, the payload and when the token was issued and expires. The signature is not verified.",
    },
    {
      title: "Timestamps in any time zone",
      body: "Seconds, milliseconds and finer units are recognized by size. Clock changes for summer time are handled.",
    },
  ],
  howToTitle: "How to encode or decode text",
  steps: [
    { title: "Choose a format", desc: "Base64, URL, HTML, hex, JWT or timestamp." },
    { title: "Type or paste", desc: "Use the left box to encode or the right box to decode." },
    { title: "Adjust", desc: "Pick a variant, such as URL-safe Base64 or uppercase hex." },
    { title: "Copy", desc: "Copy the result, or save it when it is a file." },
  ],
  limits: [
    "Encoding is not encryption. Anyone can decode Base64, hex or a JWT.",
    "JWT signatures are not verified, so a decoded token may be forged. Encrypted tokens (JWE) can't be read.",
    "Text is read and written as UTF-8. Older character sets such as Shift JIS are not supported.",
    "Files for Base64 can be up to 25 MB. Base64 makes them about a third larger.",
    "JavaScript dates are exact to the millisecond, so finer parts of a timestamp are rounded.",
  ],
  faqs: [
    {
      q: "Is it safe to paste a token here?",
      a: "The text stays in your browser: it isn't sent or stored. A live token works like a password, though, so it's a good habit to use expired or test tokens in any online tool.",
    },
    {
      q: "What is URL-safe Base64?",
      a: "Ordinary Base64 uses + and /, which have a meaning in web addresses. The URL-safe variant uses - and _ and leaves off the = at the end. When decoding, both are accepted.",
    },
    {
      q: "Which URL option do I need?",
      a: "Use \"One value\" for something you put into a link, such as a search term. Use \"Whole address\" to fix spaces and accents in a complete link without breaking its slashes. \"Form\" writes spaces as +, the way web forms do.",
    },
    {
      q: "Why does my Base64 decode to \"binary data\"?",
      a: "It holds a file such as an image or PDF, or encrypted bytes, not text. Use the Save button to get the file.",
    },
    {
      q: "How does it know if a timestamp is in seconds or milliseconds?",
      a: "By size. Current dates have 10 digits in seconds and 13 in milliseconds. You can choose the unit yourself for very old or far-off dates.",
    },
    {
      q: "What happens to a time that is skipped or repeated when the clocks change?",
      a: "When clocks go forward, a skipped time is moved ahead by the length of the gap. When they go back, the first of the two is used. The tool tells you in both cases.",
    },
  ],
};

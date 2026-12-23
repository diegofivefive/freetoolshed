import type { TextToolContent } from "../../_text/text-tool-page";

export const CONTENT: TextToolContent = {
  slug: "qr-code-generator",
  title: "Free QR code generator",
  intro:
    "Make a QR code for a link, Wi-Fi network, contact card and more. The code holds your content itself, so it never expires.",
  summary:
    "Type what the code should do and it appears at once. The generator picks the smallest code that fits, warns you when the colors would be hard to scan, and saves a crisp PNG for screens or an SVG for print at any size.",
  features: [
    {
      title: "Seven kinds of code",
      body: "Links, plain text, Wi-Fi logins, contact cards, email, SMS and phone calls, each with the right escaping.",
    },
    {
      title: "No middleman",
      body: "Your link goes straight into the code. There is no redirect, scan counter or subscription that could switch it off.",
    },
    {
      title: "Colors, shapes and a logo",
      body: "Choose the colors and dot shape and place a logo in the middle. A logo turns on the strongest error correction.",
    },
    {
      title: "PNG and SVG",
      body: "PNG from 256 to 4,096 pixels, SVG for print, or copy the picture straight to the clipboard.",
    },
  ],
  howToTitle: "How to make a QR code",
  steps: [
    { title: "Choose a type", desc: "Pick link, text, Wi-Fi, contact, email, SMS or phone." },
    { title: "Fill in the details", desc: "The code updates while you type." },
    { title: "Set the look", desc: "Change the colors, shape and margin, or add a logo." },
    { title: "Test and download", desc: "Scan the preview with your phone, then save a PNG or SVG." },
  ],
  limits: [
    "These are static codes. To change where a printed code leads, you need a new code or a link you can redirect yourself.",
    "Scans aren't counted. If you need numbers, use a link that your own analytics can recognize.",
    "A code holds up to 2,953 bytes at low error correction and 1,273 at high. Shorter content makes a code that is easier to scan.",
    "Anyone who scans a Wi-Fi code can read the password in it.",
    "Test a code with a logo, unusual colors or rounded shapes on a couple of phones before you print it.",
  ],
  faqs: [
    {
      q: "Do these QR codes expire?",
      a: "No. The code contains your content directly and doesn't depend on this site. A link code works for as long as the page it points to exists.",
    },
    {
      q: "Can I use the codes commercially?",
      a: "Yes. There is no watermark and no license to buy. You can print them on packaging, menus, posters and business cards.",
    },
    {
      q: "Which error correction level should I choose?",
      a: "Medium suits most uses. It can recover from damage to roughly 15% of the code. Choose high (about 30%) for stickers and outdoor signs that may get scratched or dirty. Higher levels make a denser code.",
    },
    {
      q: "How large should I print a QR code?",
      a: "A common rule is one tenth of the scanning distance: about 2.5 cm wide for a code read from 25 cm away. Go larger when the code has a lot of small squares.",
    },
    {
      q: "Why does the code need an empty border?",
      a: "Scanners use the quiet zone to find the edges of the code. The standard asks for four modules (small squares) on every side, which is the default here.",
    },
    {
      q: "Does the Wi-Fi code work on iPhone and Android?",
      a: "Yes, the built-in camera apps on current iPhones and Android phones offer to join the network. For WPA2 or WPA3 networks choose the WPA option.",
    },
    {
      q: "Is my content uploaded?",
      a: "No. The code is drawn by your browser, and the content and logo are not sent anywhere.",
    },
  ],
};

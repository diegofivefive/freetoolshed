import type { FaqItem, HowToStep } from "@/components/shared/tool-content";
import type { ToolGuideSection } from "@/components/shared/tool-guide";

export const TITLE = "Sign a PDF for free";
export const INTRO = "Draw, type or upload your signature and put it on a PDF, with text, dates and check marks. Nothing is uploaded.";
export const SUMMARY =
  "Sign PDF is for the everyday case: someone sends you a form or an agreement and wants it back signed. Add your signature, fill in the blanks and download the finished PDF. It places a picture of your signature on the page. It does not create a certificate-based digital signature.";

export const FEATURES = [
  { title: "Three ways to sign", body: "Draw with a mouse, finger or pen, type your name in a script style, or upload a photo of your signature." },
  { title: "Clean photos of ink", body: "The white paper behind an uploaded signature becomes transparent." },
  { title: "Fill in the blanks", body: "Add text, today's date, check marks and crosses anywhere on any page." },
  { title: "Nothing is kept", body: "Your signature is forgotten when you leave, unless you choose to remember it in this browser." },
];

export const HOW_TO_TITLE = "How to sign a PDF";
export const STEPS: HowToStep[] = [
  { title: "Open the PDF", desc: "Drop the file on the page and scroll to where you need to sign." },
  { title: "Make your signature", desc: "Press Signature, then draw, type or upload it." },
  { title: "Place it", desc: "Drag it into position and pull the corner to resize. Add text or a date the same way." },
  { title: "Download", desc: "Press Download PDF. The original file on your device isn't changed." },
];

export const LIMITS = [
  "This is a visual signature. It isn't a certificate-based digital signature, so it doesn't prove who signed or show later changes to the file.",
  "Simple electronic signatures are accepted for many everyday agreements, but the rules depend on the country and the document. If a certificate or an audit trail is required, use a signing service that provides one.",
  "Adding anything to a PDF that already has a certificate-based signature makes that signature invalid.",
  "PDFs that need a password, or that are locked against changes, can't be signed here.",
  "Script styles for typed signatures come from the fonts on your device, so the choice differs between computers and phones.",
];

export const FAQS: FaqItem[] = [
  {
    q: "Is my document or signature uploaded?",
    a: "No. The PDF and your signature stay in your browser. Nothing is sent to a server.",
  },
  {
    q: "Is this a digital signature?",
    a: "Not in the technical sense. It is a picture of your signature on the page, like signing a printout and scanning it. A digital signature uses a certificate to prove who signed and to detect changes, and this tool doesn't create one.",
  },
  {
    q: "Is my signature saved?",
    a: "Only if you turn on Remember in this browser when you make it. It is then kept in this browser's storage on this device until you remove it. Leave it off on a shared computer.",
  },
  {
    q: "How do I use a signature I have on paper?",
    a: "Take a photo of it on white paper in good light and choose Upload. The paper is made transparent, and a slider adjusts how much is removed.",
  },
  {
    q: "Can I put my initials on every page?",
    a: "Yes. Make a second signature with your initials, place it, and press Every page while it is selected.",
  },
  {
    q: "Can other people sign the same document?",
    a: "They can open the file you downloaded and add their own signature. This tool doesn't send documents or track who has signed.",
  },
];

export const GUIDE: ToolGuideSection[] = [
  {
    title: "Making a signature",
    content: "Press Signature and choose Draw, Type or Upload. Signatures you've made show in the bar, ready to place again.",
  },
  {
    title: "Placing and resizing",
    content: "New items appear in the middle of what you're looking at.",
    steps: ["Drag to move, also onto another page", "Pull the round handle to resize", "Arrow keys move the selected item by one point, or ten with Shift", "Delete removes it"],
  },
  {
    title: "Text, dates and marks",
    content: "Select an item to change its text, size or color in the bar. The date is today's to begin with, and you can edit it like any text.",
  },
  {
    title: "Your privacy",
    content: "Signatures are forgotten when you leave the page. If you chose to remember one, the small cross on it in the bar removes it from this browser.",
  },
];

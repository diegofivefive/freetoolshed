import type { ToolGuideSection } from "@/components/shared/tool-guide";
import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const SHORTCUTS: [string, string][] = [
  ["Space", "Play or pause"],
  ["T", "Trim to selection"],
  ["Delete", "Delete selection"],
  ["S", "Silence selection"],
  ["L", "Loop"],
  ["← →", "Move 0.1 s (Shift: 1 s)"],
  ["+ − 0", "Zoom in, out, fit"],
  ["Ctrl/⌘ Z", "Undo (Shift: redo)"],
  ["Ctrl/⌘ X C V", "Cut, copy, paste"],
  ["Ctrl/⌘ A", "Select everything"],
];

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Trim a file",
    content: "The most common job takes three steps.",
    steps: ["Drag over the part you want to keep.", "Press “Trim to selection”.", "Press “Download”."],
  },
  {
    title: "Select",
    content:
      "Drag the edges of a selection to adjust it, or type exact times under the waveform. Shift-click extends it. Press Escape to clear it.",
  },
  {
    title: "Zoom",
    content:
      "Hold Ctrl (⌘ on a Mac) and scroll, or use the zoom buttons. When zoomed in, drag the small overview to move, or scroll sideways.",
  },
  {
    title: "Effects",
    content:
      "Effects work on the selection, or on the whole track when nothing is selected. Preview plays the result without changing anything; Apply keeps it. Every step can be undone.",
  },
  {
    title: "Join files",
    content: "“Add audio” joins a file to the end, and “Record” adds a microphone recording. To put it elsewhere, cut it and paste it at the playhead.",
  },
  {
    title: "Export",
    content:
      "MP3 and WAV are made straight away. M4A, OGG and FLAC load a 10 MB converter the first time. You can also download only the selection.",
  },
];

export const HOW_TO_STEPS: HowToStep[] = [
  { title: "Open a file", desc: "Drop an audio file on the page, or record from your microphone." },
  { title: "Select the part to keep", desc: "Drag over the waveform. Pull the edges or type times to be exact." },
  { title: "Trim to selection", desc: "Everything outside the selection is removed. Add a fade or other effect if you like." },
  { title: "Download", desc: "Choose MP3, WAV, M4A, OGG or FLAC and save the file." },
];

export const LIMITS: string[] = [
  "This is a single-track editor. It can't play or mix several tracks on top of each other.",
  "Files are fully decoded into memory. An hour of stereo sound takes well over 1 GB, so split very long recordings on a computer with little memory.",
  "Your browser may convert the sample rate to match your sound device when it opens a file, for example 44.1 to 48 kHz.",
  "WAV and FLAC are saved with 16 bits per sample. Tags and cover art from the original aren't kept.",
  "Editing an MP3 and saving it as MP3 compresses it a second time. Keep a WAV or FLAC if you plan to edit again.",
  "Your work isn't stored between visits. Download it before you close the page.",
];

export const FAQS: FaqItem[] = [
  { q: "Is it free?", a: "Yes. There is no account, no ads and no limit on the number of files." },
  { q: "Are my files uploaded?", a: "No. The browser opens, edits and saves them on your device." },
  {
    q: "How do I cut an MP3?",
    a: "Open it, drag over the part you want to keep, press “Trim to selection” and then “Download MP3”. To remove a part instead, select it and press Delete.",
  },
  {
    q: "Can I convert WAV to MP3?",
    a: "Yes. Open the WAV file, choose MP3 and a quality from 96 to 320 kbps, and download it. M4A, OGG and FLAC work the same way.",
  },
  {
    q: "Can I change the speed without changing the voice?",
    a: "Yes. Choose Speed and leave “Keep the pitch” on. It works best for speech between 0.75 and 1.5 times.",
  },
  {
    q: "How does noise reduction work?",
    a: "It measures the steady background in the quietest moments and turns down whatever stays near that level. It helps with hiss, hum and fans. It can't remove another voice, traffic or music.",
  },
  {
    q: "Can I join two files?",
    a: "Yes. Open the first one and use “Add audio” for the next. They are placed one after the other.",
  },
  {
    q: "How does it compare with Audacity or Adobe Audition?",
    a: "Those do far more, including multitrack mixing and plug-ins. This is for quick jobs: trimming, joining, cleaning up and converting without installing anything.",
  },
];

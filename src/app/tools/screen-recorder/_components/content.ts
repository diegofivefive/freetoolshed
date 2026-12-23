import type { ToolGuideSection } from "@/components/shared/tool-guide";
import type { FaqItem, HowToStep } from "@/components/shared/tool-content";

export const GUIDE_SECTIONS: ToolGuideSection[] = [
  {
    title: "Record",
    content: "Settings are remembered for next time.",
    steps: [
      "Switch on the microphone, computer sound or webcam, and test them.",
      "Press “Choose screen and record” and pick a tab, window or screen.",
      "After the countdown, go to what you want to show.",
      "Press Stop here, or the browser's own “Stop sharing” button.",
    ],
  },
  {
    title: "Sound",
    content:
      "Microphone and computer sound can be recorded together. For computer sound, also turn on “Share audio” in the browser's window. Chrome and Edge can share a tab's sound; sharing the sound of the whole computer depends on your system.",
  },
  {
    title: "Webcam bubble",
    content:
      "The webcam is drawn into the video, so it can't be removed afterwards. You can change its corner, size and shape while recording.",
  },
  {
    title: "Trim",
    content: "Drag the blue ends of the timeline. Focus one and use the arrow keys for 0.1 second steps, or hold Shift for 1 second.",
    steps: ["Space: play or pause", "I: start the video here", "O: end the video here"],
  },
  {
    title: "Export",
    content:
      "Saving in the format you recorded in needs no conversion. Other formats load a converter (about 10 MB) the first time and run on your computer.",
  },
];

export const HOW_TO_STEPS: HowToStep[] = [
  { title: "Set up", desc: "Switch on your microphone, computer sound or webcam bubble, and check the level meter moves." },
  { title: "Choose a screen", desc: "Press the record button and pick a browser tab, a window or a whole screen." },
  { title: "Record", desc: "Pause, resume or mute as you go. Stop here or with the browser's “Stop sharing” button." },
  { title: "Trim and download", desc: "Cut the start and end, then save as MP4, WebM or GIF." },
];

export const LIMITS: string[] = [
  "Recording works on computers only. Phone and tablet browsers don't let pages record the screen.",
  "A recording lives in this tab's memory until you download it. It ends by itself after two hours, and a closed tab can't be recovered.",
  "Firefox and Safari don't share computer sound with pages. Use Chrome or Edge for that.",
  "Converting WebM to MP4 or GIF in a browser is slow for long recordings. If your browser offers “Record as MP4”, use it.",
  "There is no hosting or share link: you get a file.",
];

export const FAQS: FaqItem[] = [
  {
    q: "Is it free, and is there a watermark?",
    a: "It's free, with no account, no ads and no watermark.",
  },
  {
    q: "Is my recording uploaded?",
    a: "No. The browser records, trims and converts on your computer. Only the converter program itself is downloaded, the first time you need it.",
  },
  {
    q: "How long can I record?",
    a: "Up to two hours. The recording is kept in memory, so on a computer with little free memory a shorter limit is wise.",
  },
  {
    q: "What happens if I press the browser's “Stop sharing” button?",
    a: "The recording finishes normally and opens for review, the same as pressing Stop.",
  },
  {
    q: "Can I switch to another tab while recording?",
    a: "Yes. Recording carries on while this tab is in the background, including the webcam bubble. Just don't close it.",
  },
  {
    q: "Can I record the sound of a video or a call?",
    a: "Yes, in Chrome and Edge. Switch on “Tab or computer sound”, then turn on “Share audio” in the browser's window. A tab's sound is the most dependable choice.",
  },
  {
    q: "Which format should I choose?",
    a: "MP4 plays almost everywhere. WebM suits the web and browsers. GIF has no sound and gets large quickly, so keep it for short clips.",
  },
  {
    q: "Why does my trimmed video start slightly early?",
    a: "A quick trim copies the video without re-encoding it, and it can only begin at a key frame, usually less than a second before your cut. Switch on “Exact start” to re-encode and start precisely.",
  },
];

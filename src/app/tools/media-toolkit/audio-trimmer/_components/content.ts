import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Audio Trimmer",
  slug: "media-toolkit/audio-trimmer",
  paidAlternative: "Adobe Audition",
  description:
    "Cut audio on a waveform. Keep a part, remove a part or split at markers, with fades and no re-encoding for plain cuts.",
  title: "Free Audio Trimmer",
  intro:
    "Drag the handles on the waveform, listen to the result, and save. Keep a part, cut a part out, or split a file into several.",
  summary:
    "See the sound as a waveform, so silences and beats are easy to find. Zoom in to place a cut, nudge it with the arrow keys, and play the selection before you save. Plain cuts of MP3, M4A, OGG and Opus files are made without re-encoding.",
  features: [
    { title: "Waveform with zoom", body: "Zoom in to the exact moment, even in recordings over an hour long." },
    { title: "Keep, remove or split", body: "Save the selection, delete it from the middle, or cut the file at as many points as you like." },
    { title: "Fades", body: "Fade in and out over up to 10 seconds. Handy for ringtones." },
    { title: "Several clips from one file", body: "Each clip you save is added to a list. Download them one by one or as a ZIP." },
  ],
  howToTitle: "How to trim audio",
  steps: [
    { title: "Open a file", desc: "Drop in an audio file. The waveform appears in a moment." },
    { title: "Choose a part", desc: "Drag the start and end handles, or type exact times." },
    { title: "Listen", desc: "Play the selection and adjust it with the arrow keys." },
    { title: "Save", desc: "Choose a format and fades if you want them, then save the clip." },
  ],
  limits: [
    "Plain cuts of MP3, M4A, OGG and Opus land on the nearest audio packet, within a few hundredths of a second. Save as WAV or FLAC for a sample-accurate cut.",
    "Fades and removed parts need the audio to be encoded again, at the original bitrate.",
    "Cover art is not kept in trimmed files. For effects or several tracks, use the audio editor on this site.",
  ],
  faqs: [
    {
      q: "How do I make a ringtone?",
      a: "Select up to 30 seconds, add a short fade out, and save as M4A for iPhone or MP3 for Android. On an iPhone the file still has to be added through GarageBand or a computer.",
    },
    {
      q: "Does trimming reduce quality?",
      a: "Not for a plain cut with Same as original. WAV and FLAC are lossless in any case. Other choices encode the audio again.",
    },
    {
      q: "Can I split a long recording into equal parts?",
      a: "Yes. Choose Split, type the number of parts and choose Divide. You can then drag each cut to a quiet spot.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Trim a file",
    content: "The bright area is what you keep.",
    steps: ["Open a file", "Drag the handles at each end", "Choose Play selection to check", "Choose Save audio"],
  },
  {
    title: "Keyboard",
    content: "Space plays and pauses. I sets the start and O the end at the playhead. In Split, M adds a cut. Arrow keys move the playhead, or a handle you have clicked, by 0.1 s. Hold Shift for 1 s or Alt for 0.01 s.",
  },
  {
    title: "Remove a part",
    content: "Choose Remove part and mark what should go. Play across the cut lets you hear the join.",
  },
  {
    title: "Split",
    content: "Move the playhead and add cuts, or divide the file into equal parts. Delete removes the cut you have clicked.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

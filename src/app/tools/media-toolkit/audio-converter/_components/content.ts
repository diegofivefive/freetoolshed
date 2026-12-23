import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Audio Converter",
  slug: "media-toolkit/audio-converter",
  paidAlternative: "Adobe Media Encoder",
  description:
    "Convert audio between MP3, M4A, WAV, FLAC, OGG and Opus in batches, with bitrate, channel, sample rate and loudness controls.",
  title: "Free audio converter",
  intro:
    "Convert one file or many at once to MP3, M4A, WAV, FLAC, OGG or Opus. Tags and cover art come along where the format allows.",
  summary:
    "Drop in audio in almost any format, choose what you need, and download the results one by one or as a ZIP. Files are converted in your browser, one after another, and finished files stay listed so you can change a setting and run them again.",
  features: [
    { title: "Six output formats", body: "MP3, M4A (AAC) and OGG for sharing, Opus for small speech files, WAV and FLAC when nothing may be lost." },
    { title: "Batches with a ZIP", body: "Each file has its own progress and result. If one fails, the rest carry on and you can retry it." },
    { title: "Tags and cover art kept", body: "Title, artist and album are copied. Cover art is kept in MP3, M4A and FLAC." },
    { title: "Even loudness", body: "Optionally bring every file to −16 LUFS, a common level for podcasts." },
  ],
  howToTitle: "How to convert audio files",
  steps: [
    { title: "Add files", desc: "Drop audio files on the page or click to choose them." },
    { title: "Choose a format", desc: "Pick the format and bitrate. The list shows the expected size." },
    { title: "Convert", desc: "Files are converted in order. You can add or remove files while it runs." },
    { title: "Download", desc: "Save files one at a time, or all of them as a ZIP." },
  ],
  limits: [
    "Converting a lossy file such as MP3 to WAV or FLAC does not bring back lost detail. It only makes the file larger.",
    "Files with copy protection, such as old iTunes purchases or audiobooks from Audible, can't be opened.",
    "Only the main audio track is converted when a file has several.",
  ],
  faqs: [
    {
      q: "Which format should I choose?",
      a: "MP3 plays on everything. M4A sounds better at the same size and suits Apple devices. Opus is smallest for speech. Choose WAV or FLAC for editing or archiving.",
    },
    {
      q: "What bitrate is good?",
      a: "For music, 192 kbps is a sound choice and 256 kbps is hard to tell from the original. For speech, 64 to 96 kbps is enough.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Convert files",
    content: "Add files, choose a format on the right and start.",
    steps: ["Add one or more audio files", "Choose the format and bitrate", "Choose Convert", "Download each file or the ZIP"],
  },
  {
    title: "Change your mind",
    content: "Finished files stay in the list. Change a setting and the button offers to convert them again. Until then the earlier results can still be downloaded.",
  },
  {
    title: "Even out loudness",
    content: "Raises quiet files and lowers loud ones to the same level. Useful for a set of recordings made on different days.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

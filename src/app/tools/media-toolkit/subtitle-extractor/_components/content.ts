import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Subtitle Extractor",
  slug: "media-toolkit/subtitle-extractor",
  description:
    "Save subtitle tracks from MKV, MP4 and other videos as SRT, VTT, ASS or plain text, with a preview.",
  title: "Free subtitle extractor",
  intro:
    "See which subtitle tracks are inside a video and save them as SRT, VTT, ASS or plain text.",
  summary:
    "Open an MKV or MP4 and the tool lists every subtitle track with its language and type. Pick the ones you want and get them all in one go. The text can be previewed and copied before you download it.",
  features: [
    { title: "Lists every track", body: "With language, title and type, so you know what you are getting." },
    { title: "Four formats", body: "SRT for players and editors, VTT for the web, ASS with styling, or plain text without timings." },
    { title: "All tracks in one pass", body: "Take several languages at once and download them as a ZIP." },
    { title: "Names that players recognize", body: "Files are named after the video and language, such as movie.eng.srt." },
  ],
  howToTitle: "How to extract subtitles",
  steps: [
    { title: "Open a video", desc: "Its subtitle tracks are listed after a moment." },
    { title: "Choose tracks", desc: "All text tracks are selected to start with." },
    { title: "Choose a format", desc: "SRT is right for most uses." },
    { title: "Extract", desc: "Preview the text, copy it, or download the files." },
  ],
  limits: [
    "Subtitles from Blu-ray and DVD are stored as pictures. They are listed but can't be turned into text here.",
    "Subtitles that are part of the picture itself can't be extracted.",
    "It does not create subtitles from speech.",
    "Large files take a while, because the whole video has to be read to collect the lines.",
  ],
  faqs: [
    {
      q: "Why does it say there are no subtitles?",
      a: "The words you see may be drawn into the picture, or your player may load them from a separate file or from the internet. Only tracks stored inside the file can be extracted.",
    },
    {
      q: "What is the difference between SRT and VTT?",
      a: "They hold the same text and timings. SRT works in nearly all players and editors. VTT is the format web browsers use for HTML video.",
    },
    {
      q: "Can I get a transcript?",
      a: "Yes. Choose Text to get the words without numbers or timings.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Extract subtitles",
    content: "Open a video to see its tracks.",
    steps: ["Open a video", "Tick the tracks you want", "Choose a format", "Choose Extract"],
  },
  {
    title: "Using the file",
    content: "Keep the subtitle file in the same folder as the video, with the same name. Most players then load it on their own.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

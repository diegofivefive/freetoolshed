import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Video Converter",
  slug: "media-toolkit/video-converter",
  paidAlternative: "Adobe Media Encoder",
  description:
    "Convert video between MP4, MOV, WebM, MKV, AVI and GIF. Copies tracks without quality loss when the new format allows it.",
  title: "Free video converter",
  intro:
    "Turn MOV into MP4, a clip into a GIF, or almost any video into a format that plays. When only the container has to change, it takes seconds.",
  summary:
    "Many videos don't need re-encoding, only a different container. This converter checks, and copies the tracks when it can, so an iPhone or OBS recording in H.264 becomes an MP4 in seconds with nothing lost. Everything else is encoded again at the quality you choose.",
  features: [
    { title: "Six output formats", body: "MP4, MOV, WebM, MKV, AVI and GIF." },
    { title: "Copies when it can", body: "If the tracks already fit the new format, they are moved over with no quality loss." },
    { title: "Good GIFs", body: "Colors are chosen to suit each clip. You set the width and frame rate." },
    { title: "Batches", body: "Convert a folder of clips and download them as a ZIP." },
  ],
  howToTitle: "How to convert a video",
  steps: [
    { title: "Add videos", desc: "Drop one or more files on the page." },
    { title: "Choose a format", desc: "MP4 is the safe choice for playing and sharing." },
    { title: "Convert", desc: "Copying takes seconds. Re-encoding takes longer, and the time left is shown." },
    { title: "Download", desc: "Preview the result, then save it or the ZIP." },
  ],
  limits: [
    "Re-encoding in a browser uses one processor core, so it can take several times the length of the video. Long HD videos are better done in a desktop program such as HandBrake.",
    "WebM files use the VP8 codec. VP9 and AV1 output are not available.",
    "HEVC (H.265) video, common on newer iPhones, has to be re-encoded for MP4 here so that it plays everywhere.",
    "Only the main video and audio tracks are kept. Subtitles are left out.",
  ],
  faqs: [
    {
      q: "How do I convert MOV to MP4?",
      a: "Add the MOV file and leave MP4 selected. If it holds H.264 video, it is copied in seconds with no quality loss. HEVC video is re-encoded.",
    },
    {
      q: "How do I make a GIF from a video?",
      a: "Choose GIF, then set the width and frame rate. Keep the clip short, ideally under 15 seconds. Use the video trimmer first to cut it down.",
    },
    {
      q: "Which format plays everywhere?",
      a: "MP4 with H.264 video, which is what this tool makes when you choose MP4.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Convert videos",
    content: "Add files, choose a format and start.",
    steps: ["Add one or more videos", "Choose the format", "Choose Convert", "Preview and download"],
  },
  {
    title: "Copy when possible",
    content: "Leave this on unless a player refuses the result. Lowering the resolution always needs re-encoding.",
  },
  {
    title: "GIF settings",
    content: "480 px at 12 frames per second suits most uses. If the file is too large, lower the width first.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

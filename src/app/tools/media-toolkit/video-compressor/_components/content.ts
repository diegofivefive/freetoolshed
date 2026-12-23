import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Video Compressor",
  slug: "media-toolkit/video-compressor",
  paidAlternative: "Adobe Media Encoder",
  description:
    "Make a video small enough to send. Pick a target size such as 10 MB or 25 MB, or a quality level, and compare before and after.",
  title: "Free video compressor",
  intro:
    "Type the size you need, such as 10 MB for Discord or 25 MB for Gmail, and get an MP4 that fits.",
  summary:
    "Choose a target file size and the tool works out the bitrate and, if needed, a lower resolution. It makes two passes over the video so the space goes where it matters. Or choose a quality level and let the size follow. You can compare the result with the original side by side.",
  features: [
    { title: "Fits a size limit", body: "Results land just under your target. If a video is too long to fit, you find out before you start." },
    { title: "Or keep a quality", body: "High, Balanced and Small, with a rough size estimate for each file." },
    { title: "Before and after", body: "See both sizes and play the original next to the result." },
    { title: "Plays everywhere", body: "Results are H.264 MP4 files, ready for phones, browsers and chat apps." },
  ],
  howToTitle: "How to compress a video",
  steps: [
    { title: "Add videos", desc: "Drop one or more files on the page." },
    { title: "Set a size or quality", desc: "Use a preset such as 10 MB, type your own, or switch to quality." },
    { title: "Compress", desc: "Progress and the time left are shown. You can cancel at any time." },
    { title: "Compare and download", desc: "Check the picture against the original, then save it." },
  ],
  limits: [
    "Encoding in a browser uses one processor core. A one-minute phone clip can take several minutes, and long 4K videos are better done in a desktop program such as HandBrake.",
    "Fitting a long video into a small file costs quality. Trimming it first helps more than any setting.",
    "Results are 8-bit H.264. HDR video loses its extended range, and colors may look flatter.",
    "Only the main audio track is kept, and subtitles are left out.",
  ],
  faqs: [
    {
      q: "How do I get a video under 10 MB?",
      a: "Leave the target at 10 MB and choose Compress. The tool lowers the bitrate, and the resolution when needed, to land just under it. Clips up to a minute or two usually look fine at that size.",
    },
    {
      q: "Is the size limit exact?",
      a: "The result aims a few percent below the target and is made again with a lower bitrate if it comes out over. If the target still can't be reached, a message says so.",
    },
    {
      q: "Why did my file get larger?",
      a: "The original was already compressed harder than the quality level you chose. Keep the original, pick a lower quality, or set a target size.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Compress to a size",
    content: "Best when a site or app has a limit.",
    steps: ["Add your videos", "Choose a size or type one", "Choose Compress", "Compare and download"],
  },
  {
    title: "Compress to a quality",
    content: "Best when there is no hard limit. Size estimates are rough, because still scenes compress far better than busy ones.",
  },
  {
    title: "Speed",
    content: "Fast finishes sooner with a slightly rougher picture. Thorough squeezes more quality into the same size but takes much longer.",
  },
  {
    title: "Resolution",
    content: "Halving the resolution saves more time and space than anything else. 720p is plenty for a phone screen.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

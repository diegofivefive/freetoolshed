import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Video Trimmer",
  slug: "media-toolkit/video-trimmer",
  paidAlternative: "Adobe Premiere Pro",
  description:
    "Cut a clip from a video or split it into parts on a visual timeline. Fast cuts without quality loss, or exact cuts to the frame.",
  title: "Free video trimmer",
  intro:
    "Drag the handles on the filmstrip and save the clip. Cut in seconds with no quality loss, or cut exactly to the frame.",
  summary:
    "Open a video, mark the part you want and save it. A fast cut copies the video as it is, so even long clips take seconds. An exact cut encodes the clip again and starts on the very frame you chose. The tool shows you the difference before you save.",
  features: [
    { title: "Filmstrip timeline", body: "See the frames, zoom in, and place the start and end by dragging, typing or pressing a key." },
    { title: "Fast cut", body: "Copies the original video and sound. No quality loss, and the format stays the same." },
    { title: "Exact cut", body: "Starts and ends on the frame you picked. Saved as a high-quality MP4." },
    { title: "Split", body: "Cut a long recording at several points, or into equal parts, and download them as a ZIP." },
  ],
  howToTitle: "How to trim a video",
  steps: [
    { title: "Open a video", desc: "Drop in a file. Frames appear along the timeline." },
    { title: "Mark the part", desc: "Drag the start and end handles, or play the video and press I and O." },
    { title: "Choose how to cut", desc: "Fast keeps the quality and may start a little early. Exact starts where you say." },
    { title: "Save", desc: "The clip is added below, ready to preview and download." },
  ],
  limits: [
    "A fast cut can only start on a keyframe, which videos have every 1 to 10 seconds. The page tells you where the clip will start.",
    "An exact cut re-encodes the clip in your browser. Expect it to take several times the length of the clip for HD video.",
    "Only the main video and audio tracks are kept. Subtitles and extra audio tracks are left out.",
  ],
  faqs: [
    {
      q: "Why does a fast cut start earlier than I asked?",
      a: "Most frames in a video only store what changed since the frame before. A copied clip has to start at a keyframe, which holds a full picture. The tool uses the last keyframe before your start point, so nothing you wanted is lost. Choose Exact to start on the frame itself.",
    },
    {
      q: "My video won't play in the preview. Can I still cut it?",
      a: "Yes. Some formats, such as AVI and some MKV and HEVC files, can be cut even though the browser can't show them. Type the times, or choose Make a preview to create a small copy to look at.",
    },
    {
      q: "Is there a watermark?",
      a: "No.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Trim a video",
    content: "The bright area is what you keep.",
    steps: ["Open a video", "Drag the handles or press I and O while it plays", "Choose Fast or Exact", "Choose Save clip"],
  },
  {
    title: "Fast or exact",
    content: "Use Fast when a second or two extra at the start doesn't matter. Use Exact when it does. Yellow ticks under the frames mark where a fast cut can start.",
  },
  {
    title: "Keyboard",
    content: "Space plays and pauses. I sets the start, O sets the end, M adds a cut in Split. Arrow keys move the playhead, or a handle you have clicked, by 0.1 s. Hold Shift for 1 s or Alt for about one frame.",
  },
  {
    title: "Several clips",
    content: "Saved clips collect below the timeline. Move the handles and save again to take another clip from the same video.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

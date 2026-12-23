import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Audio Extractor",
  slug: "media-toolkit/audio-extractor",
  paidAlternative: "Adobe Media Encoder",
  description:
    "Save the sound from video files as MP3, M4A, WAV, FLAC, OGG or Opus, or copy the original track without re-encoding.",
  title: "Free Audio Extractor",
  intro:
    "Pull the soundtrack out of one video or many. Save it as MP3, or keep the original track with no quality loss.",
  summary:
    "Drop in videos and get audio files back. Copying the original track takes seconds because nothing is re-encoded. Converting to MP3 or another format takes a little longer.",
  features: [
    { title: "Original track, untouched", body: "Copies the audio exactly as it is stored in the video and picks the right file type for it." },
    { title: "Or convert it", body: "MP3, M4A, WAV, FLAC, OGG and Opus, with a choice of bitrate." },
    { title: "Many videos at once", body: "Each video has its own progress and result, and a ZIP collects them all." },
    { title: "Most video types", body: "MP4, MOV, WebM, MKV, AVI, WMV, FLV, MPEG and TS." },
  ],
  howToTitle: "How to extract audio from a video",
  steps: [
    { title: "Add videos", desc: "Drop video files on the page or click to choose them." },
    { title: "Choose a format", desc: "MP3 plays everywhere. Original track keeps the exact sound." },
    { title: "Extract", desc: "The picture is ignored, so this is much quicker than converting video." },
    { title: "Download", desc: "Preview the result, then save it or the ZIP." },
  ],
  limits: [
    "If a video has several audio tracks, the default one is saved.",
    "It works on files you have. It can't fetch videos from YouTube or other sites.",
    "Screen recordings made without sound have no audio track to save. The tool tells you when that is the case.",
  ],
  faqs: [
    {
      q: "Does extracting lose quality?",
      a: "Not if you choose Original track. The audio is copied bit for bit. Converting to MP3, M4A, OGG or Opus re-encodes it, which loses a little.",
    },
    {
      q: "Why did I get an M4A or Opus file?",
      a: "With Original track the file type follows the codec inside the video. MP4 videos usually hold AAC, which is stored as M4A. WebM videos usually hold Opus.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Extract audio",
    content: "Add videos, choose a format and start.",
    steps: ["Add one or more videos", "Choose MP3, another format, or the original track", "Choose Extract", "Download the audio"],
  },
  {
    title: "Original track",
    content: "The best choice when you plan to edit the sound or want it as it was. Pick MP3 if the file has to play on an older device.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

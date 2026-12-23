import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Audio Merger",
  slug: "media-toolkit/audio-merger",
  paidAlternative: "Adobe Audition",
  description:
    "Join audio files into one MP3, M4A, M4B, WAV, FLAC, OGG or Opus file, with chapters, silence between files and even loudness.",
  title: "Free Audio Merger",
  intro:
    "Join recordings, songs or audiobook parts into one file, in the order you choose, with a chapter for each part.",
  summary:
    "Add files of any format, put them in order and merge them. Mixed formats are fine, since each one is converted to match. If all your files are the same kind, you can also join them without re-encoding.",
  features: [
    { title: "Formats can be mixed", body: "An MP3, a WAV and an M4A can go into the same merge." },
    { title: "Chapters", body: "Each file becomes a chapter in MP3, M4A and M4B files. Names can be edited in the list." },
    { title: "Join without re-encoding", body: "For files with matching format, sample rate and channels. Fast, with no quality loss." },
    { title: "Silence and loudness", body: "Put a pause of up to 10 seconds between files, and bring them all to one level." },
  ],
  howToTitle: "How to merge audio files",
  steps: [
    { title: "Add files", desc: "Drop them all at once. They are sorted by name, so part 2 comes before part 10." },
    { title: "Put them in order", desc: "Drag a row, use the arrows, or sort by name, date, length or size." },
    { title: "Choose the output", desc: "Pick a format and set a title, chapters and silence if you want them." },
    { title: "Merge", desc: "Preview the result and download it." },
  ],
  limits: [
    "Chapters are written to MP3, M4A and M4B only. Whether they show depends on the player.",
    "There is no crossfade between files. For that, use the audio editor on this site.",
    "Cover art is not carried into the merged file. You can add one with the metadata editor.",
  ],
  faqs: [
    {
      q: "How many files can I merge?",
      a: "There is no set limit. Merges of 120 short files have been tested. Long audiobooks take longer and need more memory.",
    },
    {
      q: "How do I make an audiobook?",
      a: "Choose M4B audiobook and leave chapters on. Rename the rows to match your chapter titles, type the book title, and merge.",
    },
    {
      q: "Why can't my files be joined without re-encoding?",
      a: "Joining that way needs the same format, sample rate and number of channels in every file. The message names the first file that differs. Any other format in the list works with mixed files.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Merge files",
    content: "Two or more files are needed.",
    steps: ["Add your files", "Drag rows into order", "Choose the format", "Choose Merge"],
  },
  {
    title: "Sorting",
    content: "Choose a sort to order the list. Choose the same one again to reverse it.",
  },
  {
    title: "Chapters",
    content: "Type in a row to change that chapter's name. Turn chapters off for music mixes.",
  },
  {
    title: "Same as files",
    content: "Joins matching files without re-encoding. It is the quickest way to put together a set of MP3s from one source.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

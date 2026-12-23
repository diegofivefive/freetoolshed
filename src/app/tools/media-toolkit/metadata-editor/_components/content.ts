import { ENGINE_FAQS, type Guide, type MediaToolContent } from "../../_components/media-tool-content";

export const CONTENT: MediaToolContent = {
  name: "Metadata Editor",
  slug: "media-toolkit/metadata-editor",
  description:
    "View, edit and remove tags and cover art in audio and video files without re-encoding.",
  title: "Free metadata editor",
  intro:
    "Fix titles, artists and cover art in music files, or remove hidden details such as location from a video before you share it.",
  summary:
    "Open a file to see its tags, tracks, codecs and bitrate. Change what you like and save a new copy, or clear everything with one button. Sound and picture are copied as they are, so nothing loses quality.",
  features: [
    { title: "Common tags as a form", body: "Title, artist, album, track, year, genre and more, plus any other tags in the file." },
    { title: "Cover art", body: "Add, replace or remove the picture in MP3, M4A and FLAC files." },
    { title: "Remove everything", body: "Strips tags, chapters and cover art, including location and device names stored by phones." },
    { title: "File details", body: "Length, bitrate, codecs, resolution, sample rate and languages at a glance." },
  ],
  howToTitle: "How to edit media tags",
  steps: [
    { title: "Open a file", desc: "Its tags and details appear after a moment." },
    { title: "Edit", desc: "Change fields, add tags, or drop in a new cover." },
    { title: "Save", desc: "A new copy is made. Your original is not changed." },
    { title: "Download", desc: "Save the copy, named with -tagged or -clean at the end." },
  ],
  limits: [
    "One file at a time.",
    "MP4, MOV, M4A and WAV files support a fixed set of tags. Tags with other names may be dropped when saving.",
    "Extra data tracks, such as the motion data in iPhone videos, are left out of the saved copy.",
    "Photos are not supported. The image converter on this site drops camera details when it converts.",
  ],
  faqs: [
    {
      q: "Does saving reduce quality?",
      a: "No. The audio and video are copied without re-encoding. Only the tags change.",
    },
    {
      q: "Can a video show where it was filmed?",
      a: "Often, yes. Phones store the location, date and device model in the file. This tool points them out when it finds them, and Remove all metadata clears them.",
    },
    {
      q: "Will my music app show the new tags?",
      a: "Most do as soon as you add the new file. Some keep an old copy of the tags until you remove the song and add it again.",
    },
    ...ENGINE_FAQS,
  ],
};

export const GUIDE: Guide = [
  {
    title: "Edit tags",
    content: "Fields left empty are not written.",
    steps: ["Open a file", "Change the fields", "Choose Save tags", "Download the new copy"],
  },
  {
    title: "Remove metadata",
    content: "Remove all metadata ignores the form and writes a copy with no tags, chapters or cover.",
  },
  {
    title: "Track and disc numbers",
    content: "Write 3 or 3/12. The second form also stores the total.",
  },
  {
    title: "First use",
    content: "The media engine, about 10 MB, downloads the first time you start a job. After that the browser keeps it, so later visits start faster. You can cancel at any time.",
  },
];

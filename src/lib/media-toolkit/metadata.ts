import { audioStream, coverStream, videoStream, type ProbeInfo } from "./probe";

export interface Tag {
  key: string;
  value: string;
}

export const COMMON_TAGS: { key: string; label: string; placeholder?: string }[] = [
  { key: "title", label: "Title" },
  { key: "artist", label: "Artist" },
  { key: "album", label: "Album" },
  { key: "album_artist", label: "Album artist" },
  { key: "track", label: "Track", placeholder: "3/12" },
  { key: "disc", label: "Disc", placeholder: "1/2" },
  { key: "date", label: "Year or date", placeholder: "2024" },
  { key: "genre", label: "Genre" },
  { key: "composer", label: "Composer" },
  { key: "comment", label: "Comment" },
];
const COMMON = new Set(COMMON_TAGS.map((t) => t.key));

/** Bookkeeping written by the container, not by a person. */
const TECHNICAL = new Set([
  "major_brand", "minor_version", "compatible_brands", "handler_name", "vendor_id", "encoder", "duration", "language",
  "timecode", "creation_time_utc",
]);

const inStream = (info: ProbeInfo) => info.container === "ogg";

/** The tags a person can edit. Ogg files keep them on the audio track. */
export function editableTags(info: ProbeInfo): Tag[] {
  const source = inStream(info) ? { ...audioStream(info)?.tags, ...info.tags } : info.tags;
  return Object.entries(source)
    .filter(([key]) => !TECHNICAL.has(key) && !/^(bps|number_of_|_statistics)/.test(key))
    .map(([key, value]) => ({ key, value }));
}

export function splitTags(tags: Tag[]): { common: Record<string, string>; custom: Tag[] } {
  const common: Record<string, string> = {};
  const custom: Tag[] = [];
  for (const tag of tags) {
    if (COMMON.has(tag.key)) common[tag.key] = tag.value;
    else custom.push(tag);
  }
  return { common, custom };
}

/** Tags that can identify a person, place or device. */
export function privateTags(tags: Tag[]): Tag[] {
  return tags.filter(({ key, value }) => value && /location|gps|creation_time|make|model|software|author|copyright|purchase|account|owner/.test(key));
}

export type CoverChange = "keep" | "remove" | "replace";

export interface WriteOptions {
  tags: Tag[];
  cover: CoverChange;
  chapters: boolean;
}

/** File types whose cover art can be changed. */
export function canHaveCover(extension: string): boolean {
  return ["mp3", "m4a", "m4b", "flac"].includes(extension);
}

/** Write exactly these tags and nothing else. Sound and picture are copied untouched. */
export function metadataArgs(
  input: string,
  coverInput: string | null,
  output: string,
  extension: string,
  info: ProbeInfo,
  { tags, cover, chapters }: WriteOptions,
): string[] {
  const args = ["-i", input];
  if (cover === "replace" && coverInput) args.push("-i", coverInput);

  const video = videoStream(info);
  const art = coverStream(info);
  let covers = 0;
  if (video) args.push("-map", "0:V");
  if (audioStream(info)) args.push("-map", "0:a");
  if (info.streams.some((s) => s.type === "subtitle")) args.push("-map", "0:s");
  if (cover === "replace" && coverInput) {
    args.push("-map", "1:v:0");
    covers = 1;
  } else if (cover === "keep" && art) {
    args.push("-map", `0:${art.index}`);
    covers = 1;
  }

  args.push("-c", "copy", "-map_metadata", "-1", "-map_chapters", chapters ? "0" : "-1");
  if (covers) {
    const position = info.streams.filter((s) => s.type === "video" && !s.isCover).length;
    args.push(`-disposition:v:${position}`, "attached_pic");
  }
  // Language is needed to pick a track, so it stays.
  const counts: Record<string, number> = {};
  for (const stream of info.streams) {
    if (stream.type === "other" || stream.isCover) continue;
    const n = counts[stream.type] ?? 0;
    counts[stream.type] = n + 1;
    if (stream.language) args.push(`-metadata:s:${stream.type[0]}:${n}`, `language=${stream.language}`);
  }
  const flag = inStream(info) ? "-metadata:s:a:0" : "-metadata";
  for (const { key, value } of tags) if (key.trim() && value.trim()) args.push(flag, `${key.trim()}=${value.trim()}`);
  if (extension === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  if (["mp4", "mov", "m4v", "m4a", "m4b"].includes(extension)) {
    const custom = tags.some((t) => !COMMON.has(t.key) && t.value.trim());
    args.push("-movflags", custom && !["m4a", "m4b"].includes(extension) ? "+faststart+use_metadata_tags" : "+faststart");
  }
  // Stops ffmpeg from adding its own name as the encoder.
  args.push("-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact", output);
  return args;
}

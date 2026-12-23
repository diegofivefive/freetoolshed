/** A problem worded for the visitor. Its message is shown as is. */
export class MediaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaError";
  }
}

const RULES: [RegExp, string][] = [
  [
    /out of memory|memory access out of bounds|allocation failed|cannot enlarge memory|invalid array (buffer )?length|table index is out of bounds|no space left|cannot allocate|malloc/i,
    "This job needs more memory than the browser allows. Try a shorter clip, a lower resolution or a smaller file, and close other tabs.",
  ],
  [
    /NotReadableError|could not be read|requested file could not be/i,
    "The file could not be read. It may have been moved, renamed or changed since you added it. Add it again.",
  ],
  [
    /no audio track|matches no streams|does not contain any stream/i,
    "This file doesn't have the kind of track this job needs. For example, a silent video has no audio to save.",
  ],
  [
    /could not find tag for codec|codec not currently supported in container|only .* (streams|audio|video).* supported|incorrect codec parameters|could not write header/i,
    "The tracks in this file can't be stored in that format without converting them. Choose another format, or turn off copying.",
  ],
  [
    /no decoder|decoder .*not found|unknown decoder|unsupported codec|could not find codec parameters/i,
    "This file uses a codec the media engine can't read.",
  ],
  [
    /moov atom not found/i,
    "This file is incomplete. The recording or download probably stopped before it finished, so there is nothing to read.",
  ],
  [
    /invalid data found|misdetection possible|header missing|end of file/i,
    "This doesn't look like a working media file. It may be damaged, protected, or have the wrong extension.",
  ],
];

const NOISE = /^(\s|Aborted\(\)|frame=|size=|video:|Input #|Output #|Stream mapping|Press |ffmpeg version|\[libx264|Conversion failed)/;

/** Turn an engine error and its log into something a visitor can act on. */
export function explainError(error: unknown, log: string[] = []): string {
  if (error instanceof MediaError) return error.message;
  if (error instanceof Error && error.name === "EngineDownloadError") {
    return "The media engine couldn't be downloaded. Check your connection, and allow unpkg.com if you use a content blocker, then try again.";
  }
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  // The last lines hold the cause; earlier ones can carry harmless warnings.
  const tail = log.slice(-12).join("\n");
  for (const source of [raw, tail]) {
    for (const [pattern, message] of RULES) if (pattern.test(source)) return message;
  }
  const detail = log.findLast((line) => line.trim() && !NOISE.test(line));
  return detail
    ? `The media engine stopped with this message: "${detail.trim().slice(0, 160)}"`
    : "The media engine stopped without saying why. Try again, or try another output format.";
}

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

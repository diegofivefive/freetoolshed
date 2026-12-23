import { describe, expect, it } from "vitest";
import { fitEven } from "../compositor";
import { DEFAULT_PREFS } from "../constants";
import { buildFFmpegArgs, canCopy, isFullRangeTrim } from "../export";
import { formatDuration, formatPrecise, sanitizeFilename } from "../format";
import { peakToLevel } from "../level-meter";
import { RecordingClock } from "../recording-clock";
import { sanitizePrefs } from "../storage";
import { addDurationToHeader } from "../webm-duration";

describe("RecordingClock", () => {
  it("leaves out pauses, including one open when the recording ends", () => {
    let now = 0;
    const clock = new RecordingClock(() => now);
    clock.run();
    now = 1000;
    clock.pause();
    now = 5000;
    expect(clock.elapsedMs()).toBe(1000);
    clock.run();
    now = 5500;
    clock.pause();
    clock.pause();
    now = 9000;
    expect(clock.elapsedMs()).toBe(1500);
  });
});

describe("addDurationToHeader", () => {
  // EBML header (empty), live Segment, Info with a TimecodeScale of 1,000,000, then a byte of cluster.
  const header = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x80,
    0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
    0x15, 0x49, 0xa9, 0x66, 0x87, 0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40,
    0x99,
  ]);

  it("adds the duration and keeps everything else", () => {
    const out = addDurationToHeader(header, 12_345);
    expect(out).not.toBeNull();
    if (!out) return;
    expect(out.length).toBe(header.length + 7 + 11);
    expect(out[out.length - 1]).toBe(0x99);
    const at = out.length - 12;
    expect([...out.subarray(at, at + 3)]).toEqual([0x44, 0x89, 0x88]);
    expect(new DataView(out.buffer).getFloat64(at + 3)).toBe(12_345);
    expect(addDurationToHeader(out, 1)).toBeNull();
  });

  it("leaves other files alone", () => {
    expect(addDurationToHeader(new Uint8Array([0, 1, 2, 3]), 10)).toBeNull();
    expect(addDurationToHeader(new Uint8Array(0), 10)).toBeNull();
  });
});

describe("export", () => {
  const trim = { start: 1, end: 3 };
  it("copies only when the format matches and an exact start isn't needed", () => {
    expect(canCopy("webm", "webm", false)).toBe(true);
    expect(canCopy("webm", "webm", true)).toBe(false);
    expect(canCopy("mp4", "webm", false)).toBe(false);
  });
  it("seeks before the input and limits the length", () => {
    const args = buildFFmpegArgs({ input: "a.webm", output: "b.mp4", format: "mp4", copy: false, trim, sourceDurationMs: 5000 });
    expect(args.slice(0, 6)).toEqual(["-ss", "1.000", "-t", "2.000", "-i", "a.webm"]);
    expect(args.join(" ")).toContain("trunc(iw/2)*2");
  });
  it("knows a full-length trim", () => {
    expect(isFullRangeTrim({ start: 0, end: 5 }, 5000)).toBe(true);
    expect(isFullRangeTrim(trim, 5000)).toBe(false);
  });
});

describe("helpers", () => {
  it("fits without enlarging and with even sides", () => {
    expect(fitEven(2560, 1440, 1920, 1080)).toEqual({ width: 1920, height: 1080 });
    expect(fitEven(801, 601, 1920, 1080)).toEqual({ width: 800, height: 600 });
  });
  it("formats time", () => {
    expect(formatDuration(3_661_000)).toBe("1:01:01");
    expect(formatPrecise(65.25)).toBe("1:05.3");
    expect(formatPrecise(59.98)).toBe("1:00.0");
  });
  it("cleans file names", () => {
    expect(sanitizeFilename('a/b:c?"')).toBe("abc");
    expect(sanitizeFilename("  ")).toBe("screen-recording");
  });
  it("maps loudness", () => {
    expect(peakToLevel(0)).toBe(0);
    expect(peakToLevel(1)).toBe(1);
    expect(peakToLevel(0.0001)).toBe(0);
  });
});

describe("saved settings", () => {
  it("loads settings saved by the previous version", () => {
    const old = {
      quality: "720p",
      audioSources: { system: true, mic: false },
      webcam: { enabled: true, position: "top-left", size: "lg", shape: "square" },
      exportFormat: "gif",
    };
    expect(sanitizePrefs(old)).toEqual({ ...old, container: "mp4", countdown: true });
  });
  it("falls back when the data is damaged", () => {
    expect(sanitizePrefs("nope")).toEqual(DEFAULT_PREFS);
  });
});

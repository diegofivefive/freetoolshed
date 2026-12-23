import { describe, expect, it } from "vitest";
import { estimateQualityBytes, planTargetSize, targetArgs } from "../compress";
import { MediaError, explainError } from "../errors";
import { audioConvertArgs, containerForCodec, estimateAudioBytes, languageName } from "../formats";
import { targetSize, isHeic } from "../image-convert";
import { chapterMetadata, copyMergeFormat, mergeArgs } from "../merge";
import { editableTags, metadataArgs, privateTags, splitTags } from "../metadata";
import { audioStream, keyframeBefore, parseKeyframes, parseProbe, videoStream, type ProbeInfo } from "../probe";
import { countCues, srtToText } from "../subtitles";
import { fileTime, formatClock, formatRemaining, formatTimestamp, parseClock } from "../time";
import { cleanMarkers, equalMarkers, planAudioTrim, segmentsFrom, snapRange, snapSegments } from "../trim";
import { planVideoConvert } from "../video";

const probe = (streams: object[], format: object = {}): ProbeInfo =>
  parseProbe(JSON.stringify({ streams: streams.map((s, index) => ({ index, ...s })), format: { duration: "60.0", ...format } }));
const h264 = { codec_type: "video", codec_name: "h264", width: 1920, height: 1080, avg_frame_rate: "30000/1001" };
const aac = { codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2 };
const mp3 = { codec_type: "audio", codec_name: "mp3", sample_rate: "44100", channels: 2, bit_rate: "192000" };
const art = { codec_type: "video", codec_name: "mjpeg", disposition: { attached_pic: 1 } };

describe("time", () => {
  it("formats and parses", () => {
    expect(formatTimestamp(3661.5)).toBe("01:01:01.500");
    expect(formatTimestamp(59.9996)).toBe("00:01:00.000");
    expect(formatClock(59.999, 2)).toBe("1:00.00");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(Infinity)).toBe("0:00");
    expect(parseClock("1:02:30.5")).toBe(3750.5);
    expect(parseClock("90")).toBe(90);
    expect(parseClock("1:")).toBeNull();
    expect(parseClock("abc")).toBeNull();
    expect(fileTime(65.5)).toBe("1m05.5s");
  });
  it("waits before guessing the time left", () => {
    expect(formatRemaining(1000, 0.5)).toBeNull();
    expect(formatRemaining(60_000, 0.25)).toBe("about 3 minutes left");
  });
});

describe("probe", () => {
  it("reads streams and separates cover art from video", () => {
    const info = probe([art, h264, aac]);
    expect(videoStream(info)?.index).toBe(1);
    expect(videoStream(info)?.fps).toBeCloseTo(29.97, 2);
    expect(audioStream(info)?.channels).toBe(2);
    expect(info.duration).toBe(60);
  });
  it("finds keyframes and the one before a time", () => {
    const keys = parseKeyframes("1.4,K_\n1.5,__\n3.4,K_\nN/A,K_\n", 1.4);
    expect(keys).toEqual([0, 2]);
    expect(keyframeBefore(keys, 1.9)).toBe(0);
    expect(keyframeBefore(keys, 2)).toBe(2);
  });
});

describe("trim", () => {
  it("cleans markers and builds segments", () => {
    expect(cleanMarkers([5, 0, 2, 2.01, 10], 10)).toEqual([2, 5]);
    expect(segmentsFrom([4], 10)).toEqual([{ start: 0, end: 4 }, { start: 4, end: 10 }]);
    expect(equalMarkers(4, 8)).toEqual([2, 4, 6]);
  });
  it("snaps to keyframes without gaps or overlaps", () => {
    expect(snapRange({ start: 3, end: 5 }, [0, 2, 4])).toEqual({ start: 2, end: 5 });
    expect(snapSegments(segmentsFrom([3, 3.5, 5], 8), [0, 2, 4])).toEqual([
      { start: 0, end: 2 }, { start: 2, end: 4 }, { start: 4, end: 8 },
    ]);
  });
  it("copies when nothing changes and encodes otherwise", () => {
    const base = { format: "same" as const, kbps: "192", fadeIn: 0, fadeOut: 0 };
    const range = [{ start: 1, end: 4 }];
    expect(planAudioTrim(probe([mp3]), range, base)).toMatchObject({ copied: true, extension: "mp3" });
    const faded = planAudioTrim(probe([mp3]), range, { ...base, fadeOut: 1 });
    expect(faded.copied).toBe(false);
    expect(faded.args("i", "o").join(" ")).toContain("afade=t=out:st=2.000:d=1");
    expect(faded.args("i", "o").join(" ")).toContain("-b:a 192k");
    const joined = planAudioTrim(probe([mp3]), [{ start: 0, end: 1 }, { start: 3, end: 5 }], base);
    expect(joined.args("i", "o").join(" ")).toContain("concat=n=2");
  });
});

describe("compress", () => {
  const source = { duration: 60, width: 1920, height: 1080, fps: 30, hasAudio: true };
  it("fits the budget and lowers resolution when it has to", () => {
    const plan = planTargetSize(source, 10_000_000);
    expect(plan).not.toBeNull();
    expect(((plan!.videoKbps + plan!.audioKbps) * 1000 * 60) / 8).toBeLessThan(10_000_000);
    expect(plan!.height).toBe(720);
    expect(planTargetSize(source, 200_000_000)?.height).toBe(0);
  });
  it("says no to impossible targets", () => {
    expect(planTargetSize({ ...source, duration: 7200 }, 10_000_000)).toBeNull();
  });
  it("never estimates above the source", () => {
    const { low, high } = estimateQualityBytes(source, "high", 0, 1_000_000);
    expect(high).toBe(1_000_000);
    expect(low).toBeLessThan(high);
  });
  it("writes no file in the first pass", () => {
    const [first] = targetArgs("i", "o.mp4", 500, { videoIndex: 0, audioIndex: 1, height: 0, speed: "normal", audioKbps: 96 });
    expect(first.slice(-3)).toEqual(["-f", "null", "-"]);
  });
});

describe("convert", () => {
  const options = { format: "mp4" as const, quality: "balanced" as const, maxHeight: 0, copyWhenPossible: true, gifWidth: 480, gifFps: 12 };
  it("copies tracks that fit and encodes those that don't", () => {
    expect(planVideoConvert("i", "o", probe([h264, aac]), options).copied).toBe(true);
    expect(planVideoConvert("i", "o", probe([h264, aac]), { ...options, maxHeight: 720 }).copied).toBe(false);
    const webm = planVideoConvert("i", "o", probe([h264, aac]), { ...options, format: "webm" });
    expect(webm.args).toContain("libvpx");
  });
  it("refuses files without a picture", () => {
    expect(() => planVideoConvert("i", "o", probe([aac, art]), options)).toThrow(MediaError);
  });
  it("keeps cover art only where it can be stored", () => {
    const audio = { kbps: "192", channels: "keep" as const, sampleRate: "keep" as const, normalize: false };
    expect(audioConvertArgs("i", "o", probe([mp3, art]), { ...audio, format: "m4a" })).toContain("attached_pic");
    expect(audioConvertArgs("i", "o", probe([mp3, art]), { ...audio, format: "wav" })).not.toContain("attached_pic");
  });
  it("knows containers, sizes and languages", () => {
    expect(containerForCodec("aac")).toBe("m4a");
    expect(containerForCodec("dts")).toBe("mka");
    expect(estimateAudioBytes("mp3", "128", 60)).toBe(960_000);
    expect(languageName("fre")).toBe("French");
    expect(languageName("und")).toBeNull();
  });
});

describe("merge", () => {
  it("writes chapters that include the gaps and escapes titles", () => {
    const text = chapterMetadata(["One; a", "Two"], [3, 4], 1, "Book", true);
    expect(text).toContain("title=One\\; a");
    expect(text).toContain("START=4000\nEND=8000");
  });
  it("only joins matching files without re-encoding", () => {
    expect(copyMergeFormat([probe([mp3]), probe([mp3])])).toEqual({ extension: "mp3" });
    expect(copyMergeFormat([probe([mp3]), probe([aac])])).toHaveProperty("problem");
  });
  it("adds silence between files but not after the last", () => {
    const args = mergeArgs(["a", "b"], [probe([mp3]), probe([aac])], "m", "o", { format: "mp3", kbps: "128", gap: 2, normalize: false, chapters: false, title: "" });
    expect(args.join(" ").match(/apad/g)).toHaveLength(1);
    expect(args.join(" ")).toContain("aresample=48000");
  });
});

describe("subtitles", () => {
  const srt = "1\n00:00:01,000 --> 00:00:02,000\n<i>Hello</i>\nthere\n\n2\n00:00:02,000 --> 00:00:03,000\n1984\n";
  it("turns SRT into plain text", () => {
    expect(srtToText(srt)).toBe("Hello there\n1984\n");
    expect(countCues(srt)).toBe(2);
  });
});

describe("metadata", () => {
  const info = probe([{ ...aac, tags: { language: "eng" } }], { format_name: "mp3", tags: { TITLE: "Song", encoder: "Lavf", MOOD: "calm" } });
  it("separates tags people edit from bookkeeping", () => {
    expect(splitTags(editableTags(info))).toEqual({ common: { title: "Song" }, custom: [{ key: "mood", value: "calm" }] });
  });
  it("reads and writes Ogg tags on the track", () => {
    const ogg = probe([{ codec_type: "audio", codec_name: "vorbis", tags: { ARTIST: "A" } }], { format_name: "ogg" });
    expect(editableTags(ogg)).toEqual([{ key: "artist", value: "A" }]);
    expect(metadataArgs("i", null, "o", "ogg", ogg, { tags: [{ key: "artist", value: "B" }], cover: "keep", chapters: true })).toContain("-metadata:s:a:0");
  });
  it("skips empty tags and flags private ones", () => {
    const args = metadataArgs("i", null, "o.mp3", "mp3", info, { tags: [{ key: "title", value: " " }], cover: "keep", chapters: true });
    expect(args.join(" ")).not.toContain("title=");
    expect(privateTags([{ key: "location", value: "+40-105/" }, { key: "title", value: "x" }])).toHaveLength(1);
  });
});

describe("images", () => {
  it("shrinks but never enlarges in pixel modes", () => {
    expect(targetSize(4000, 3000, "longest", 2000)).toEqual({ width: 2000, height: 1500 });
    expect(targetSize(800, 600, "width", 2000)).toEqual({ width: 800, height: 600 });
    expect(targetSize(800, 600, "percent", 200)).toEqual({ width: 1600, height: 1200 });
    expect(isHeic({ name: "IMG_1.HEIC", type: "" })).toBe(true);
  });
});

describe("errors", () => {
  it("explains common failures", () => {
    expect(explainError("RuntimeError: memory access out of bounds")).toMatch(/memory/);
    expect(explainError("", ["moov atom not found", "Aborted()"])).toMatch(/incomplete/);
    expect(explainError(new MediaError("Plain"))).toBe("Plain");
    expect(explainError("", ["frame= 1", "Something odd", "Aborted()"])).toContain("Something odd");
  });
});

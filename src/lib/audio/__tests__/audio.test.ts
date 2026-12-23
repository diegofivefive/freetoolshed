import { describe, expect, it } from "vitest";
import { clipDuration, clipLength, silenceRegion, sliceClip, spliceClip } from "../clip";
import { docReducer, limitHistory } from "../document";
import { applyEffect, clipPeak, stretchClip } from "../effects";
import { converterArgs, encodeClip, encodeWav, estimateBytes } from "../export";
import { fft } from "../fft";
import { buildPeaks, peakBetween } from "../peaks";
import { playRange } from "../player";
import { readPrefs } from "../storage";
import type { Clip } from "../types";
import { clampView, followView, formatTime, parseTime, rulerStep, zoomView } from "../view";

const RATE = 1000;
const clip = (values: number[], rate = RATE): Clip => ({ sampleRate: rate, channels: [new Float32Array(values)] });
const sine = (hz: number, seconds: number, rate = 16000, level = 0.5): Clip => ({
  sampleRate: rate,
  channels: [Float32Array.from({ length: seconds * rate }, (_, i) => level * Math.sin((2 * Math.PI * hz * i) / rate))],
});
const crossings = (data: Float32Array) => {
  let n = 0;
  for (let i = 1; i < data.length; i++) if (data[i - 1] < 0 && data[i] >= 0) n++;
  return n;
};
const rms = (data: Float32Array) => Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);

describe("clip edits", () => {
  const source = clip([1, 2, 3, 4, 5, 6]);
  it("slices, deletes, inserts and silences", () => {
    const region = { start: 0.002, end: 0.004 };
    expect([...sliceClip(source, region).channels[0]]).toEqual([3, 4]);
    expect([...spliceClip(source, region, null).channels[0]]).toEqual([1, 2, 5, 6]);
    expect([...spliceClip(source, region, clip([9])).channels[0]]).toEqual([1, 2, 9, 5, 6]);
    expect([...silenceRegion(source, region).channels[0]]).toEqual([1, 2, 0, 0, 5, 6]);
    expect([...source.channels[0]]).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("makes mono stereo when joining it with stereo", () => {
    const stereo: Clip = { sampleRate: RATE, channels: [new Float32Array([7]), new Float32Array([8])] };
    const out = spliceClip(source, { start: 0.006, end: 0.006 }, stereo);
    expect(out.channels.map((c) => c[6])).toEqual([7, 8]);
    expect(out.channels[1][0]).toBe(1);
  });
});

describe("history", () => {
  it("undoes, redoes and keeps the selection inside the clip", () => {
    let doc = docReducer(null, { type: "open", name: "a", clip: clip([1, 2, 3, 4]) });
    doc = docReducer(doc, { type: "edit", clip: clip([1]), label: "Trim", selection: null, cursor: 5 });
    expect(doc?.cursor).toBe(0.001);
    doc = docReducer(doc, { type: "undo" });
    expect(doc && clipLength(doc.clip)).toBe(4);
    doc = docReducer(doc, { type: "select", selection: { start: 0.001, end: 9 } });
    expect(doc?.selection?.end).toBe(0.004);
    doc = docReducer(doc, { type: "redo" });
    expect(doc && clipLength(doc.clip)).toBe(1);
    expect(doc?.selection).toBeNull();
  });
  it("drops the oldest steps when they take too much memory", () => {
    const entries = [1, 2, 3].map((n) => ({ clip: clip([n, n, n]), label: String(n) }));
    expect(limitHistory(entries, 6).map((e) => e.label)).toEqual(["2", "3"]);
    expect(limitHistory(entries, 1).map((e) => e.label)).toEqual(["3"]);
  });
});

describe("effects", () => {
  it("only changes the selected region", async () => {
    const { clip: out } = await applyEffect(clip([0.1, 0.2, 0.3, 0.4]), { start: 0.001, end: 0.003 }, { id: "reverse" });
    expect([...out.channels[0]].map((v) => +v.toFixed(1))).toEqual([0.1, 0.3, 0.2, 0.4]);
  });
  it("normalizes to the target", async () => {
    const { clip: out } = await applyEffect(sine(100, 1, 16000, 0.2), null, { id: "normalize", db: -6 });
    expect(clipPeak(out)).toBeCloseTo(0.501, 2);
  });
  it("changes speed but not pitch", () => {
    const out = stretchClip(sine(440, 2), 1.5);
    expect(clipDuration(out)).toBeCloseTo(2 / 1.5, 2);
    expect(crossings(out.channels[0]) / clipDuration(out)).toBeGreaterThan(425);
    expect(crossings(out.channels[0]) / clipDuration(out)).toBeLessThan(455);
    expect(rms(out.channels[0])).toBeCloseTo(0.354, 1);
  });
  it("removes steady noise and keeps the tone", async () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    const tone = sine(1000, 4).channels[0];
    const noisy = clip(Array.from(tone, (v, i) => (i > 32000 ? v : 0) + random() * 0.05), 16000);
    const { clip: out } = await applyEffect(noisy, null, { id: "denoise", strength: 0.8 });
    expect(clipLength(out)).toBe(64000);
    expect(rms(out.channels[0].subarray(4000, 28000))).toBeLessThan(rms(noisy.channels[0].subarray(4000, 28000)) * 0.4);
    expect(rms(out.channels[0].subarray(40000, 60000))).toBeGreaterThan(0.3);
  });
  it("transforms back and forth", () => {
    const re = Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
    const im = new Float32Array(8);
    fft(re, im);
    expect(re[0]).toBeCloseTo(36);
    fft(re, im, true);
    expect(re[4]).toBeCloseTo(5);
  });
});

describe("view", () => {
  it("zooms around a point and stays inside the track", () => {
    const zoomed = zoomView({ start: 0, span: 10 }, 2, 5, 10);
    expect(zoomed).toEqual({ start: 2.5, span: 5 });
    expect(zoomView(zoomed, 0.1, 5, 10)).toEqual({ start: 0, span: 10 });
    expect(clampView({ start: 9, span: 5 }, 10)).toEqual({ start: 5, span: 5 });
    expect(followView({ start: 0, span: 2 }, 3, 10).start).toBeCloseTo(2.9);
    expect(rulerStep(10, 800)).toBe(1);
  });
  it("formats and reads times", () => {
    expect(formatTime(65.4)).toBe("1:05.40");
    expect(formatTime(59.999)).toBe("1:00.00");
    expect(parseTime("1:05.4")).toBeCloseTo(65.4);
    expect(parseTime("abc")).toBeNull();
    expect(parseTime("")).toBeNull();
  });
});

describe("output", () => {
  it("writes a WAV header and samples", () => {
    const wav = encodeWav({ sampleRate: 44100, channels: [new Float32Array([1, 0]), new Float32Array([-1, 0])] });
    const view = new DataView(wav.buffer);
    expect(wav.length).toBe(52);
    expect(view.getUint32(24, true)).toBe(44100);
    expect([view.getInt16(44, true), view.getInt16(46, true)]).toEqual([32767, -32768]);
  });
  it("encodes MP3", async () => {
    const blob = await encodeClip(sine(440, 1, 44100), { format: "mp3", bitrate: 128 });
    expect(blob.size).toBeGreaterThan(15000);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect([bytes[0], bytes[1] & 0xe0]).toEqual([0xff, 0xe0]);
  });
  it("estimates size and caps mono Vorbis", () => {
    expect(estimateBytes(sine(1, 8), "mp3", 128)).toBe(128000);
    expect(converterArgs("ogg", 320, 1)).toContain("128k");
  });
  it("finds peaks with and without the cache", () => {
    const data = Float32Array.from({ length: 5000 }, (_, i) => (i === 3000 ? 0.9 : i === 40 ? -0.7 : 0));
    const peaks = buildPeaks(data);
    expect(peakBetween(data, peaks, 0, 5000)[1]).toBeCloseTo(0.9);
    expect(peakBetween(data, peaks, 30, 50)[0]).toBeCloseTo(-0.7);
  });
  it("plays the selection, or from the cursor", () => {
    const c = sine(1, 4);
    expect(playRange(c, { start: 1, end: 2 }, 3).from).toBe(1);
    expect(playRange(c, null, 3)).toEqual({ region: { start: 0, end: 4 }, from: 3 });
  });
});

it("reads settings saved by the previous version", () => {
  expect(readPrefs('{"exportFormat":"ogg","exportBitrate":256}')).toEqual({ exportFormat: "ogg", exportBitrate: 256 });
  expect(readPrefs("{broken")).toEqual({ exportFormat: "mp3", exportBitrate: 192 });
});

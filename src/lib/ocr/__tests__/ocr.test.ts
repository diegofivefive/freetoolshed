import { PDFDocument, degrees } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { makeDocx, makeSearchablePdf } from "../export";
import { adjustPixels, readingScale } from "../image";
import { newPage, pagesReducer } from "../pages";
import { readPrefs } from "../storage";
import { countWords, joinLines, joinPages, locateWord, pageText, resultText, tidyLine } from "../text";
import type { OcrResult, OcrWord } from "../types";

const result: OcrResult = { paragraphs: [["A docu-", "ment here"], ["Second"]], words: [], confidence: 90 };
const word = (text: string): OcrWord => ({ text, confidence: 90, box: [0, 0, 1, 1] });

describe("text", () => {
  it("joins lines and repairs hyphens", () => {
    expect(joinLines(["A docu-", "ment"])).toBe("A document");
    expect(joinLines(["Anglo-", "Saxon"])).toBe("Anglo-Saxon");
    expect(joinLines(["10 -", "20"])).toBe("10 - 20");
    expect(joinLines(["日本", "語"])).toBe("日本語");
    expect(tidyLine(" 日 本 語 OCR test ")).toBe("日本語 OCR test");
  });
  it("keeps line breaks on request and prefers edits", () => {
    expect(resultText(result, false)).toBe("A document here\n\nSecond");
    expect(resultText(result, true)).toBe("A docu-\nment here\n\nSecond");
    expect(pageText({ result, edited: "" }, false)).toBe("");
    expect(joinPages(["a\n", "", "b"])).toBe("a\n\n\nb");
    expect(countWords("It's 3.50, ok — yes")).toBe(4);
  });
  it("finds the right occurrence of a word", () => {
    const words = ["the", "cat", "the", "dog"].map(word);
    expect(locateWord("the cat the dog", words, 2)).toEqual([8, 11]);
    expect(locateWord("the the dog", words, 3)).toEqual([8, 11]);
    expect(locateWord("nothing", words, 3)).toBeNull();
  });
});

describe("pictures", () => {
  it("adjusts brightness, contrast and threshold", () => {
    const pixels = new Uint8ClampedArray([100, 100, 100, 255, 200, 200, 200, 255]);
    adjustPixels(pixels, { brightness: 100, contrast: 200, threshold: 0 });
    expect([...pixels]).toEqual([72, 72, 72, 255, 255, 255, 255, 255]);
    adjustPixels(pixels, { brightness: 100, contrast: 100, threshold: 128 });
    expect([...pixels]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
  it("enlarges small and reduces huge pictures", () => {
    expect(readingScale(800, 600)).toBe(2);
    expect(readingScale(2000, 1000)).toBe(1);
    expect(readingScale(8000, 1000)).toBe(0.5);
  });
});

describe("pages", () => {
  const pages = [newPage("f", "f.pdf", 1), newPage("f", "f.pdf", 2)];
  it("cancels, keeps earlier results and drops late ones", () => {
    let now = pagesReducer(pages, { type: "start", id: "f-1" });
    now = pagesReducer(now, { type: "cancel" });
    expect(now.map((page) => page.status)).toEqual(["idle", "idle"]);
    now = pagesReducer(now, { type: "result", id: "f-1", result, readWith: "x" });
    expect(now[0].result).toBeNull();
  });
  it("replaces edits when read again and turns pages", () => {
    let now = pagesReducer(pages, { type: "edit", id: "f-1", text: "mine" });
    now = pagesReducer(now, { type: "queue", ids: ["f-1"] });
    now = pagesReducer(now, { type: "start", id: "f-1" });
    now = pagesReducer(now, { type: "result", id: "f-1", result, readWith: "x" });
    expect(now[0]).toMatchObject({ edited: null, status: "done", readWith: "x" });
    expect(pagesReducer(now, { type: "turn", id: "f-1", by: -1 })[0].turns).toBe(3);
  });
});

describe("prefs", () => {
  it("reads old and broken data", () => {
    expect(readPrefs('{"language":"fra","exportFormat":"docx"}')).toEqual({
      language: "fra",
      secondLanguage: "none",
      exportFormat: "docx",
      keepLines: false,
    });
    expect(readPrefs('{"language":"toString"}').language).toBe("eng");
    expect(readPrefs("null").language).toBe("eng");
    expect(readPrefs("{").language).toBe("eng");
  });
});

describe("export", () => {
  it("makes a Word file", async () => {
    expect((await makeDocx(["One\ntwo\n\nthree", "שלום"])).size).toBeGreaterThan(1000);
  });
  it("keeps the original page and adds the visitor's turn", async () => {
    const original = await PDFDocument.create();
    original.addPage([300, 500]).setRotation(degrees(90));
    original.addPage([200, 200]);
    const file = new File([(await original.save()) as Uint8Array<ArrayBuffer>], "a.pdf");
    const layer = await PDFDocument.create();
    layer.addPage([50, 30]).drawText("hi");
    const blob = await makeSearchablePdf([
      { original: { file, number: 1 }, turns: 1, picture: () => Promise.reject(new Error()), textPdf: await layer.save() },
    ]);
    const made = await PDFDocument.load(await blob.arrayBuffer());
    expect(made.getPageCount()).toBe(1);
    expect(made.getPage(0).getRotation().angle).toBe(180);
    expect(made.getPage(0).getWidth()).toBe(300);
  });
});

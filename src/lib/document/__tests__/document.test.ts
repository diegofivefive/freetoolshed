import { describe, expect, it } from "vitest";
import { defaultPaperSize } from "../paper";
import { addDays, addMonths, daysBetween, formatISODate, todayISO } from "../dates";
import { fileNamePart, findTextIssues, toPdfData, toPdfText } from "../pdf-text";
import { hexToRgb, readableOn, INK, WHITE } from "../pdf";
import { parseAmount } from "../number-input";

describe("paper", () => {
  it("uses Letter for dollars or a US locale and A4 otherwise", () => {
    expect(defaultPaperSize("USD", "de-DE")).toBe("letter");
    expect(defaultPaperSize("EUR", "en-US")).toBe("letter");
    expect(defaultPaperSize("EUR", "de-DE")).toBe("a4");
    expect(defaultPaperSize(undefined, "en-GB")).toBe("a4");
  });
});

describe("dates", () => {
  it("adds days across daylight saving changes and year ends", () => {
    expect(addDays("2026-03-01", 30)).toBe("2026-03-31");
    expect(addDays("2026-12-15", 30)).toBe("2027-01-14");
  });
  it("clamps month ends", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
  it("prints nothing for an empty date", () => {
    expect(formatISODate("", "Month D, YYYY")).toBe("");
    expect(formatISODate("2026-07-04", "Month D, YYYY")).toBe("July 4, 2026");
    expect(formatISODate("2026-07-04", "DD/MM/YYYY")).toBe("04/07/2026");
  });
  it("counts days and uses the local day", () => {
    expect(daysBetween("2026-01-01", "2026-01-31")).toBe(30);
    expect(todayISO(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("pdf text", () => {
  it("keeps Western text and simplifies the rest", () => {
    expect(toPdfText("Café – €5 “ok”")).toBe("Café – €5 “ok”");
    expect(toPdfText("Łódź\u00a0\u2212 5")).toBe("Lódz - 5");
    expect(toPdfText("李")).toBe("?");
  });
  it("reports what changed and skips image data", () => {
    expect(findTextIssues({ a: "李 ł", logoUrl: "data:李" })).toEqual({ missing: ["李"], simplified: ["ł"] });
    expect(toPdfData({ a: ["ł"], n: 3, img: "data:x" })).toEqual({ a: ["l"], n: 3, img: "data:x" });
  });
  it("makes file names", () => {
    expect(fileNamePart("Acme & Co.")).toBe("Acme-Co");
  });
});

describe("numbers and color", () => {
  it.each([
    ["1,234.50", 1234.5],
    ["1.234,50", 1234.5],
    ["12,5", 12.5],
    ["1,000", 1000],
    ["$40", 40],
    ["-3.5", -3.5],
    ["", null],
    ["-", null],
  ])("reads %s", (text, value) => {
    expect(parseAmount(text)).toBe(value);
  });
  it("picks readable text and survives bad colors", () => {
    expect(readableOn(hexToRgb("#fde047"))).toBe(INK);
    expect(readableOn(hexToRgb("#2348dc"))).toBe(WHITE);
    expect(hexToRgb("nope")).toEqual(hexToRgb("#2348dc"));
  });
});

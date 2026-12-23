import { expect, it } from "vitest";
import { outputName, padNumber, plural } from "../names";

it("cleans file names", () => {
  expect(outputName("Report 1/2.PDF", "merged")).toBe("Report 1-2.pdf");
  expect(outputName("  ", "merged")).toBe("merged.pdf");
  expect(outputName("..hidden", "x", "zip")).toBe("hidden.zip");
  expect(outputName("a\u0007b", "x")).toBe("ab.pdf");
});
it("pads and counts", () => {
  expect(padNumber(7, 120)).toBe("007");
  expect(plural(1, "page")).toBe("1 page");
  expect(plural(1200, "page")).toBe("1,200 pages");
});

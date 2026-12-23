import { describe, expect, it } from "vitest";
import { contrastRatio, contrastWarning } from "../contrast";
import { createMatrix } from "../matrix";
import { buildPayload, EMPTY_FIELDS, normalizePhone, normalizeUrl } from "../payload";
import { buildSvg, getLogoBox } from "../render";

describe("payloads", () => {
  it("adds https only when there is no scheme", () => {
    expect(normalizeUrl("example.com/a")).toBe("https://example.com/a");
    expect(normalizeUrl("example.com:8080/a")).toBe("https://example.com:8080/a");
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
    expect(normalizeUrl("mailto:a@b.co")).toBe("mailto:a@b.co");
  });
  it("cleans phone numbers", () => {
    expect(normalizePhone("+1 (555) 010-9999")).toBe("+15550109999");
    expect(normalizePhone("call me")).toBe("");
  });
  it("escapes Wi-Fi values", () => {
    const wifi = { ssid: 'Cafe; "Blue"', password: "a:b,c\\d", security: "WPA" as const, hidden: true };
    expect(buildPayload("wifi", { ...EMPTY_FIELDS, wifi }).text).toBe(
      'WIFI:T:WPA;S:Cafe\\; \\"Blue\\";P:a\\:b\\,c\\\\d;H:true;;',
    );
    expect(buildPayload("wifi", { ...EMPTY_FIELDS, wifi: { ...wifi, ssid: "Open", security: "nopass", hidden: false } }).text).toBe(
      "WIFI:T:nopass;S:Open;;",
    );
  });
  it("builds an escaped vCard", () => {
    const contact = {
      ...EMPTY_FIELDS.contact,
      firstName: "Zoë",
      lastName: "O'Neil; Jr",
      organization: "Smith, Co",
      note: "a\nb",
      website: "example.com",
      city: "Lyon",
    };
    const text = buildPayload("contact", { ...EMPTY_FIELDS, contact }).text;
    expect(text?.split("\r\n")).toEqual([
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:O'Neil\\; Jr;Zoë;;;",
      "FN:Zoë O'Neil\\; Jr",
      "ORG:Smith\\, Co",
      "URL:https://example.com",
      "ADR;TYPE=WORK:;;;Lyon;;;",
      "NOTE:a\\nb",
      "END:VCARD",
    ]);
  });
  it("encodes email and SMS", () => {
    expect(
      buildPayload("email", { ...EMPTY_FIELDS, email: { to: "a+b@x.co", subject: "Hi & bye", body: "1\n2" } }).text,
    ).toBe("mailto:a%2Bb@x.co?subject=Hi%20%26%20bye&body=1%0D%0A2");
    expect(buildPayload("sms", { ...EMPTY_FIELDS, sms: { phone: "555 01", message: "Yo: ok" } }).text).toBe(
      "SMSTO:55501:Yo: ok",
    );
  });
  it("explains what is missing or wrong", () => {
    expect(buildPayload("link", EMPTY_FIELDS)).toMatchObject({ empty: true });
    expect(buildPayload("link", { ...EMPTY_FIELDS, link: { url: "a b.com" } })).toMatchObject({ empty: false });
  });
});

describe("matrix", () => {
  it("grows with UTF-8 length and gives up when too long", () => {
    expect(createMatrix("HELLO", "M")?.version).toBe(1);
    // 9 characters, 27 bytes: too long for version 1 (14 bytes) and 2 (26 bytes) at M.
    expect(createMatrix("日".repeat(9), "M")?.version).toBe(3);
    expect(createMatrix("a".repeat(2953), "L")?.version).toBe(40);
    expect(createMatrix("a".repeat(2954), "L")).toBeNull();
  });
});

describe("render", () => {
  it("centers the logo box on whole modules", () => {
    for (const size of [21, 25, 57, 177]) {
      const box = getLogoBox(size, 0.22);
      expect(Number.isInteger(box?.start)).toBe(true);
      expect((box?.size ?? 0) / size).toBeLessThan(0.3);
    }
  });
  it("writes a transparent SVG without a background", () => {
    const matrix = createMatrix("hi", "M");
    if (!matrix) throw new Error("no matrix");
    const base = { style: "dots" as const, foreground: "#000000", quietZone: 4, logoShare: 0 };
    expect(buildSvg(matrix, { ...base, background: null }, null, 512)).not.toContain("<rect");
    expect(buildSvg(matrix, { ...base, background: "#ffffff" }, null, 512)).toContain('viewBox="0 0 29 29"');
  });
});

describe("contrast", () => {
  it("rates colors", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrastWarning("#000000", "#ffffff")).toBeNull();
    expect(contrastWarning("#ffff00", "#ffffff")).toContain("won't read");
    expect(contrastWarning("#ffffff", "#000000")).toContain("reversed");
  });
});

import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  base64ToText,
  bytesToBase64,
  decodeHtml,
  decodeUrl,
  encodeHtml,
  encodeUrl,
  hexToText,
  NotTextError,
  sniffType,
  textToBase64,
  textToHex,
} from "../codecs";
import { decodeJwt } from "../jwt";
import { detectUnit, isoInZone, parseTimestamp, relativeTime, zonedToTime } from "../timestamp";

const plain = { urlSafe: false, wrap: false };

describe("Base64", () => {
  it("matches the RFC 4648 vectors", () => {
    const vectors = { "": "", f: "Zg==", fo: "Zm8=", foo: "Zm9v", foob: "Zm9vYg==", fooba: "Zm9vYmE=", foobar: "Zm9vYmFy" };
    for (const [text, encoded] of Object.entries(vectors)) {
      expect(textToBase64(text, plain)).toBe(encoded);
      expect(base64ToText(encoded)).toBe(text);
    }
  });
  it("matches Node for any bytes and UTF-8", () => {
    const bytes = Uint8Array.from({ length: 70_000 }, (_, i) => (i * 31) % 256);
    expect(bytesToBase64(bytes, plain)).toBe(Buffer.from(bytes).toString("base64"));
    expect(bytesToBase64(bytes, { urlSafe: true, wrap: false })).toBe(Buffer.from(bytes).toString("base64url"));
    expect(textToBase64("héllo 👋", plain)).toBe(Buffer.from("héllo 👋").toString("base64"));
  });
  it("accepts what people paste", () => {
    expect(base64ToText(" 4pyT IMOg\nIGxh ")).toBe("✓ à la");
    expect(base64ToText("data:text/plain;base64,aGk")).toBe("hi");
    expect(base64ToBytes("_-8")).toEqual(new Uint8Array([0xff, 0xef]));
    const wrapped = textToBase64("x".repeat(100), { urlSafe: false, wrap: true });
    expect(wrapped.split("\n")[0]).toHaveLength(76);
    expect(base64ToText(wrapped)).toBe("x".repeat(100));
  });
  it("explains bad input", () => {
    expect(() => base64ToText("ab*c")).toThrow('"*"');
    expect(() => base64ToText("abcde")).toThrow("incomplete");
    expect(() => base64ToText("/////w==")).toThrow(NotTextError);
    expect(sniffType("", base64ToBytes("iVBORw0KGgo=")).extension).toBe("png");
  });
});

describe("URL", () => {
  it("encodes by mode", () => {
    expect(encodeUrl("a b&c=é/(1)", "component")).toBe("a%20b%26c%3D%C3%A9%2F%281%29");
    expect(encodeUrl("a b+c", "form")).toBe("a+b%2Bc");
    expect(encodeUrl("https://x.co/a b?q=é&r=%20", "address")).toBe("https://x.co/a%20b?q=%C3%A9&r=%20");
  });
  it("decodes and explains", () => {
    expect(decodeUrl("a%20b+c", "component")).toBe("a b+c");
    expect(decodeUrl("a%20b+c", "form")).toBe("a b c");
    expect(() => decodeUrl("100%", "component")).toThrow("%25");
    expect(() => decodeUrl("%ff", "component")).toThrow("UTF-8");
    expect(() => encodeUrl("\ud83d", "component")).toThrow("half");
  });
});

describe("HTML and hex", () => {
  it("escapes HTML", () => {
    expect(encodeHtml(`<a href="x">Tom & Zoë's</a>`, "special")).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; Zoë&#39;s&lt;/a&gt;");
    expect(encodeHtml("é👋", "all")).toBe("&#233;&#128075;");
    expect(decodeHtml("a &lt; &#x41; & b", (entity) => `[${entity}]`)).toBe("a [&lt;] [&#x41;] & b");
  });
  it("converts hex", () => {
    expect(textToHex("Hé", "space", true)).toBe("48 C3 A9");
    expect(textToHex("Hi", "0x", false)).toBe("0x48, 0x69");
    for (const input of ["48c3a9", "48:C3:A9", "0x48, 0xc3, 0xa9", "\\x48\\xc3\\xa9"]) expect(hexToText(input)).toBe("Hé");
    expect(() => hexToText("4g")).toThrow('"g"');
    expect(() => hexToText("123")).toThrow("pairs");
  });
});

describe("JWT", () => {
  // The example token from RFC 7519, section 3.1.
  const token =
    "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  it("reads the parts", () => {
    const jwt = decodeJwt(`Bearer ${token}`);
    expect(jwt.algorithm).toBe("HS256");
    expect(JSON.parse(jwt.payload)).toEqual({ iss: "joe", exp: 1300819380, "http://example.com/is_root": true });
    expect(jwt.times).toEqual([{ claim: "exp", label: "Expires", time: 1300819380000 }]);
  });
  it("explains bad tokens", () => {
    expect(() => decodeJwt("abc")).toThrow("three parts");
    expect(() => decodeJwt("a.b.c.d.e")).toThrow("encrypted");
    expect(() => decodeJwt("abc.def.g")).toThrow("header");
  });
});

describe("timestamps", () => {
  it("detects the unit", () => {
    expect([1735689600, 1735689600000, 1735689600000000, 1.7356896e18].map(detectUnit)).toEqual(["s", "ms", "us", "ns"]);
    expect(parseTimestamp("1735689600", "auto")).toEqual({ time: 1735689600000, unit: "s" });
    expect(parseTimestamp("1,735,689,600.5", "auto").time).toBe(1735689600500);
    expect(parseTimestamp("1000", "ms").time).toBe(1000);
    expect(parseTimestamp("-1", "auto").time).toBe(-1000);
    expect(() => parseTimestamp("soon", "auto")).toThrow("number");
    expect(() => parseTimestamp("1735689600000000", "s")).toThrow("too large");
  });
  it("shows a moment in a zone", () => {
    expect(isoInZone(1735689600000, "UTC")).toBe("2025-01-01T00:00:00Z");
    expect(isoInZone(1735689600000, "Asia/Kolkata")).toBe("2025-01-01T05:30:00+05:30");
    expect(isoInZone(1720000000123, "America/New_York")).toBe("2024-07-03T05:46:40.123-04:00");
  });
  it("reads a clock time in a zone, summer time included", () => {
    expect(zonedToTime("2025-01-01T05:30", "Asia/Kolkata")).toEqual({ time: 1735689600000, note: null });
    expect(zonedToTime("2024-07-03T05:46:40", "America/New_York")).toEqual({ time: 1720000000000, note: null });
    // New York skipped 02:00 to 03:00 on 9 March 2025 and repeated 01:00 to 02:00 on 2 November.
    const skipped = zonedToTime("2025-03-09T02:30", "America/New_York");
    expect(skipped.note).toBe("skipped");
    expect(isoInZone(skipped.time, "America/New_York")).toBe("2025-03-09T03:30:00-04:00");
    const repeated = zonedToTime("2025-11-02T01:30", "America/New_York");
    expect(repeated.note).toBe("repeated");
    expect(isoInZone(repeated.time, "America/New_York")).toBe("2025-11-02T01:30:00-04:00");
  });
  it("says how long ago", () => {
    expect(relativeTime(0, 86_400_000 * 3)).toBe("3 days ago");
    expect(relativeTime(7_200_000, 0)).toBe("in 2 hours");
  });
});

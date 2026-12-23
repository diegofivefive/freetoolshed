import { createHash, createHmac as nodeHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkDigest, formatDigest, parseChecksum } from "../format";
import { createHasher, createHmac, HASH_NAMES, type HashName } from "../hashes";

const bytes = (text: string) => new TextEncoder().encode(text);
const hash = (name: HashName, data: Uint8Array) => formatDigest(createHasher(name).update(data).digest(), "hex");
const nodeName = (name: HashName) => name.toLowerCase().replace("-", "");

describe("published test vectors", () => {
  it("MD5 (RFC 1321)", () => {
    expect(hash("MD5", bytes(""))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(hash("MD5", bytes("abc"))).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(hash("MD5", bytes("message digest"))).toBe("f96b697d7cb7938d525a2f31aaf161d0");
  });
  it("SHA (FIPS 180)", () => {
    expect(hash("SHA-1", bytes("abc"))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(hash("SHA-256", bytes("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(hash("SHA-384", bytes("abc"))).toBe(
      "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
    );
    expect(hash("SHA-512", bytes("abc"))).toBe(
      "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    );
  });
  it("HMAC (RFC 2202 and 4231)", () => {
    const mac = (name: HashName) =>
      formatDigest(createHmac(name, bytes("Jefe")).update(bytes("what do ya want for nothing?")).digest(), "hex");
    expect(mac("MD5")).toBe("750c783e6ab0b503eaa86e310a5db738");
    expect(mac("SHA-1")).toBe("effcdf6ae5eb2fa2d27416d5f184df9c259a7c79");
    expect(mac("SHA-256")).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  });
});

describe("against Node", () => {
  it("agrees for every length around the block edges and any chunking", () => {
    const data = Uint8Array.from({ length: 700 }, (_, i) => (i * 73 + (i >> 3)) % 256);
    for (const name of HASH_NAMES) {
      for (let length = 0; length <= 260; length++) {
        const part = data.subarray(3, 3 + length);
        const hasher = createHasher(name);
        for (let at = 0; at < length; at += 1 + (length % 67)) hasher.update(part.subarray(at, at + 1 + (length % 67)));
        expect(formatDigest(hasher.digest(), "hex"), `${name} ${length}`).toBe(
          createHash(nodeName(name)).update(part).digest("hex"),
        );
      }
      for (const size of [0, 10, 64, 128, 200]) {
        const key = data.subarray(0, size);
        expect(formatDigest(createHmac(name, key).update(data).digest(), "hex")).toBe(
          nodeHmac(nodeName(name), key).update(data).digest("hex"),
        );
      }
    }
  });
});

describe("checksums", () => {
  const abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  it("finds the hash in common formats", () => {
    const forms = [
      abc,
      `  ${abc.toUpperCase()}\n`,
      `${abc}  ubuntu.iso`,
      `${abc} *ubuntu.iso`,
      `SHA256 (ubuntu.iso) = ${abc}`,
      `sha256:${abc}`,
      abc.match(/../g)?.join(":") ?? "",
      "sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
    ];
    for (const form of forms) expect(parseChecksum(form), form).toEqual({ name: "SHA-256", hex: abc });
    expect(parseChecksum("900150983cd24fb0d6963f7d28e17f72")?.name).toBe("MD5");
    expect(parseChecksum("hello world")).toBeNull();
  });
  it("compares", () => {
    const digests = { "SHA-256": createHasher("SHA-256").update(bytes("abc")).digest() };
    expect(checkDigest(digests, abc)).toEqual({ state: "match", name: "SHA-256" });
    expect(checkDigest(digests, abc.replace("b", "c"))).toEqual({ state: "mismatch", name: "SHA-256" });
    expect(checkDigest(digests, "900150983cd24fb0d6963f7d28e17f72")).toEqual({ state: "unknown" });
  });
});

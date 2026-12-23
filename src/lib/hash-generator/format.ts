import { HASH_NAMES, type HashName } from "./hashes";

export type HashFormat = "hex" | "HEX" | "base64";
export type Digests = Partial<Record<HashName, Uint8Array>>;

export function formatDigest(bytes: Uint8Array, format: HashFormat): string {
  if (format === "base64") return btoa(String.fromCharCode(...bytes));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return format === "HEX" ? hex.toUpperCase() : hex;
}

const HEX_LENGTH: Record<HashName, number> = {
  MD5: 32,
  "SHA-1": 40,
  "SHA-256": 64,
  "SHA-384": 96,
  "SHA-512": 128,
};

/**
 * Find the checksum in what someone pasted: plain hex, "hash  filename",
 * "SHA256 (file) = hash", "sha256:hash", "AB:CD:..." or "sha256-Base64".
 */
export function parseChecksum(input: string): { name: HashName; hex: string } | null {
  const text = input.trim();
  const candidates = [text.replace(/[\s:-]/g, ""), ...text.split(/[\s=:*]+/)];
  for (const candidate of candidates) {
    if (!/^[0-9a-f]+$/i.test(candidate)) continue;
    const name = HASH_NAMES.find((hash) => HEX_LENGTH[hash] === candidate.length);
    if (name) return { name, hex: candidate.toLowerCase() };
  }
  for (const word of text.split(/\s+/)) {
    const encoded = word.replace(/^(?:md5|sha-?(?:1|256|384|512))[-:=]/i, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4) continue;
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const name = HASH_NAMES.find((hash) => HEX_LENGTH[hash] === bytes.length * 2);
    if (name) return { name, hex: formatDigest(bytes, "hex") };
  }
  return null;
}

export type CheckResult =
  | { state: "match"; name: HashName }
  | { state: "mismatch"; name: HashName }
  | { state: "unknown" };

export function checkDigest(digests: Digests, expected: string): CheckResult {
  const checksum = parseChecksum(expected);
  const actual = checksum && digests[checksum.name];
  if (!checksum || !actual) return { state: "unknown" };
  return { state: formatDigest(actual, "hex") === checksum.hex ? "match" : "mismatch", name: checksum.name };
}

const encoder = new TextEncoder();

/** Thrown when bytes decode fine but aren't text. The bytes can still be saved as a file. */
export class NotTextError extends Error {
  constructor(public bytes: Uint8Array<ArrayBuffer>) {
    super("This decodes to binary data, not text. Save it as a file instead.");
  }
}

export function bytesToText(bytes: Uint8Array<ArrayBuffer>): string {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new NotTextError(bytes);
  }
}

// Base64

export interface Base64Options {
  urlSafe: boolean;
  /** Break lines after 76 characters, as email does. */
  wrap: boolean;
}

export function bytesToBase64(bytes: Uint8Array, { urlSafe, wrap }: Base64Options): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  let result = btoa(binary);
  if (urlSafe) result = result.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return wrap ? result.replace(/.{76}(?=.)/g, "$&\n") : result;
}

export const textToBase64 = (text: string, options: Base64Options) =>
  bytesToBase64(encoder.encode(text), options);

/** Accepts both alphabets, line breaks, missing padding and data: URLs. */
export function base64ToBytes(input: string): Uint8Array<ArrayBuffer> {
  const text = input
    .trim()
    .replace(/^data:[^,]*;base64,/i, "")
    .replace(/\s+/g, "");
  const bad = /[^A-Za-z0-9+/_=-]/u.exec(text);
  if (bad) throw new Error(`"${bad[0]}" isn't a Base64 character. Check that you copied only the encoded part.`);
  const body = text.replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/");
  if (body.includes("=")) throw new Error("There is an = in the middle. These may be several Base64 texts joined together.");
  if (body.length % 4 === 1) throw new Error("This Base64 is incomplete. Some characters are missing.");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export const base64ToText = (input: string) => bytesToText(base64ToBytes(input));

/** File type of a data: URL, or a guess from the first bytes. */
export function sniffType(input: string, bytes: Uint8Array): { mime: string; extension: string } {
  const declared = /^\s*data:([\w.+-]+\/[\w.+-]+)/i.exec(input)?.[1].toLowerCase();
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  const types: [boolean, string, string][] = [
    [head.startsWith("\x89PNG"), "image/png", "png"],
    [head.startsWith("\xff\xd8\xff"), "image/jpeg", "jpg"],
    [head.startsWith("GIF8"), "image/gif", "gif"],
    [head.startsWith("RIFF") && head.slice(8) === "WEBP", "image/webp", "webp"],
    [head.startsWith("%PDF"), "application/pdf", "pdf"],
    [head.startsWith("PK\x03\x04"), "application/zip", "zip"],
    [head.startsWith("\x1f\x8b"), "application/gzip", "gz"],
    [head.startsWith("ID3"), "audio/mpeg", "mp3"],
    [declared === "image/svg+xml", "image/svg+xml", "svg"],
    [declared === "text/plain", "text/plain", "txt"],
  ];
  const [, mime, extension] = types.find(([matches]) => matches) ?? [true, declared ?? "application/octet-stream", "bin"];
  return { mime, extension };
}

// URL

/** "component" for one value, "address" to keep : / ? & as they are, "form" to write spaces as + */
export type UrlMode = "component" | "address" | "form";

export function encodeUrl(text: string, mode: UrlMode): string {
  try {
    if (mode === "address") return encodeURI(text).replace(/%25([0-9a-f]{2})/gi, "%$1");
    const encoded = encodeURIComponent(text).replace(
      /[!'()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return mode === "form" ? encoded.replace(/%20/g, "+") : encoded;
  } catch {
    throw new Error("This text has half of an emoji or symbol, which can't be encoded. Paste it again.");
  }
}

export function decodeUrl(text: string, mode: UrlMode): string {
  const input = mode === "form" ? text.replace(/\+/g, " ") : text;
  const bad = /%(?![0-9a-fA-F]{2})/.exec(input);
  if (bad) throw new Error(`"${input.slice(bad.index, bad.index + 3)}" isn't a valid code. A plain percent sign is written %25.`);
  try {
    return decodeURIComponent(input);
  } catch {
    throw new Error("These codes aren't UTF-8 text. The address may use an older character set.");
  }
}

// HTML entities

export type HtmlMode = "special" | "all";

export function encodeHtml(text: string, mode: HtmlMode): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  return mode === "special" ? escaped : escaped.replace(/[^\x00-\x7f]/gu, (char) => `&#${char.codePointAt(0)};`);
}

/** `lookUp` turns one entity such as "&eacute;" into its character; the browser knows all of them. */
export function decodeHtml(text: string, lookUp: (entity: string) => string): string {
  return text.replace(/&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);?/gi, (entity) => lookUp(entity));
}

// Hex

export type HexSeparator = "none" | "space" | "colon" | "0x";

export function textToHex(text: string, separator: HexSeparator, upper: boolean): string {
  const pairs = Array.from(encoder.encode(text), (byte) => {
    const pair = byte.toString(16).padStart(2, "0");
    return upper ? pair.toUpperCase() : pair;
  });
  switch (separator) {
    case "none":
      return pairs.join("");
    case "space":
      return pairs.join(" ");
    case "colon":
      return pairs.join(":");
    case "0x":
      return pairs.map((pair) => `0x${pair}`).join(", ");
  }
}

export function hexToBytes(input: string): Uint8Array<ArrayBuffer> {
  const digits = input.replace(/0x|\\x/gi, "").replace(/[\s:,;-]+/g, "");
  const bad = /[^0-9a-f]/iu.exec(digits);
  if (bad) throw new Error(`"${bad[0]}" isn't a hex digit. Hex uses 0 to 9 and A to F.`);
  if (digits.length % 2) throw new Error("Hex digits come in pairs, and one is missing.");
  return Uint8Array.from({ length: digits.length / 2 }, (_, i) => parseInt(digits.slice(i * 2, i * 2 + 2), 16));
}

export const hexToText = (input: string) => bytesToText(hexToBytes(input));

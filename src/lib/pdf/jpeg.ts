/** Reading and editing JPEG headers without touching the picture. */

export interface JpegInfo {
  width: number;
  height: number;
  components: number;
  bits: number;
  /** EXIF orientation, 1 to 8. */
  orientation: number;
}

interface Segment {
  marker: number;
  /** Offset of the 0xFF byte. */
  start: number;
  /** Offset after the segment. */
  end: number;
}

/** Header segments up to the start of the scan. */
function segments(data: Uint8Array): Segment[] {
  const out: Segment[] = [];
  if (data[0] !== 0xff || data[1] !== 0xd8) return out;
  let i = 2;
  while (i + 4 <= data.length) {
    if (data[i] !== 0xff) break;
    const marker = data[i + 1];
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) break;
    const end = i + 2 + ((data[i + 2] << 8) | data[i + 3]);
    if (end > data.length) break;
    out.push({ marker, start: i, end });
    i = end;
  }
  return out;
}

const isExif = (data: Uint8Array, s: Segment) =>
  s.marker === 0xe1 && String.fromCharCode(...data.subarray(s.start + 4, s.start + 8)) === "Exif";

export function readJpegInfo(data: Uint8Array): JpegInfo | null {
  let orientation = 1;
  for (const segment of segments(data)) {
    const { marker, start, end } = segment;
    if (isExif(data, segment)) orientation = readOrientation(data.subarray(start + 10, end)) ?? orientation;
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      return {
        bits: data[start + 4],
        height: (data[start + 5] << 8) | data[start + 6],
        width: (data[start + 7] << 8) | data[start + 8],
        components: data[start + 9],
        orientation,
      };
    }
  }
  return null;
}

/** Orientation tag from a TIFF block. */
function readOrientation(tiff: Uint8Array): number | null {
  if (tiff.length < 14) return null;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const little = view.getUint16(0) === 0x4949;
  const ifd = view.getUint32(4, little);
  if (ifd + 2 > tiff.length) return null;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) return null;
    if (view.getUint16(entry, little) === 0x0112) {
      const value = view.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

/** Remove EXIF, XMP and comments (location, camera, orientation). Pixels are untouched. */
export function stripJpegMetadata(data: Uint8Array): Uint8Array {
  const drop = segments(data).filter((s) => s.marker === 0xe1 || s.marker === 0xed || s.marker === 0xfe);
  if (drop.length === 0) return data;
  const out = new Uint8Array(data.length - drop.reduce((sum, s) => sum + s.end - s.start, 0));
  let from = 0;
  let to = 0;
  for (const s of [...drop, { start: data.length, end: data.length }]) {
    out.set(data.subarray(from, s.start), to);
    to += s.start - from;
    from = s.end;
  }
  return out;
}

/** Record the resolution in the JFIF header, so prints come out at the right size. */
export function setJpegDpi(data: Uint8Array, dpi: number): Uint8Array {
  const jfif = segments(data).find(
    (s) => s.marker === 0xe0 && String.fromCharCode(...data.subarray(s.start + 4, s.start + 8)) === "JFIF",
  );
  if (!jfif) return data;
  const out = data.slice();
  const at = jfif.start + 11;
  out.set([1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255], at);
  return out;
}

let crcTable: Uint32Array | undefined;

export function crc32(data: Uint8Array): number {
  crcTable ??= Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Add a pHYs chunk after the PNG header, replacing nothing else. */
export function setPngDpi(data: Uint8Array, dpi: number): Uint8Array {
  const afterHeader = 33; // signature (8) + IHDR (25)
  if (data.length < afterHeader || data[1] !== 0x50) return data;
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  const perMeter = Math.round(dpi / 0.0254);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4);
  view.setUint32(8, perMeter);
  view.setUint32(12, perMeter);
  chunk[16] = 1;
  view.setUint32(17, crc32(chunk.subarray(4, 17)));
  const out = new Uint8Array(data.length + chunk.length);
  out.set(data.subarray(0, afterHeader));
  out.set(chunk, afterHeader);
  out.set(data.subarray(afterHeader), afterHeader + chunk.length);
  return out;
}

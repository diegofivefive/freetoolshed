/**
 * Browsers write WebM recordings without a duration, so players show no length
 * and can't seek. This adds the Duration element to the file header.
 */

const ID_SEGMENT = 0x18538067;
const ID_INFO = 0x1549a966;
const ID_TIMECODE_SCALE = 0x2ad7b1;
const ID_DURATION = 0x4489;
const HEAD_BYTES = 64 * 1024;

interface Element {
  id: number;
  /** null when the size is "unknown" (live streams). */
  size: number | null;
  sizeOffset: number;
  sizeLength: number;
  dataOffset: number;
}

function vintLength(first: number): number {
  for (let length = 1; length <= 8; length++) {
    if (first & (0x80 >> (length - 1))) return length;
  }
  return 0;
}

function readElement(bytes: Uint8Array, offset: number): Element | null {
  const idLength = vintLength(bytes[offset] ?? 0);
  if (idLength === 0 || idLength > 4) return null;
  let id = 0;
  for (let i = 0; i < idLength; i++) id = id * 256 + (bytes[offset + i] ?? 0);

  const sizeOffset = offset + idLength;
  const first = bytes[sizeOffset] ?? 0;
  const sizeLength = vintLength(first);
  if (sizeLength === 0 || sizeOffset + sizeLength > bytes.length) return null;
  const mask = 0xff >> sizeLength;
  let size = first & mask;
  let allOnes = size === mask;
  for (let i = 1; i < sizeLength; i++) {
    const byte = bytes[sizeOffset + i];
    size = size * 256 + byte;
    allOnes = allOnes && byte === 0xff;
  }
  return {
    id,
    size: allOnes ? null : size,
    sizeOffset,
    sizeLength,
    dataOffset: sizeOffset + sizeLength,
  };
}

function encodeSize(size: number, length: number): Uint8Array {
  const out = new Uint8Array(length);
  let rest = size;
  for (let i = length - 1; i >= 0; i--) {
    out[i] = rest % 256;
    rest = Math.floor(rest / 256);
  }
  out[0] |= 0x80 >> (length - 1);
  return out;
}

/** Returns the new header, or null when the file already has a duration or isn't a live WebM. */
export function addDurationToHeader(head: Uint8Array, durationMs: number): Uint8Array | null {
  const ebml = readElement(head, 0);
  if (!ebml || ebml.id !== 0x1a45dfa3 || ebml.size === null) return null;
  const segment = readElement(head, ebml.dataOffset + ebml.size);
  if (!segment || segment.id !== ID_SEGMENT || segment.size !== null) return null;

  let offset = segment.dataOffset;
  while (offset < head.length) {
    const element = readElement(head, offset);
    if (!element || element.size === null) return null;
    const end = element.dataOffset + element.size;
    if (element.id !== ID_INFO) {
      offset = end;
      continue;
    }
    if (end > head.length) return null;

    let scale = 1_000_000;
    let at = element.dataOffset;
    const kept: Uint8Array[] = [];
    while (at < end) {
      const child = readElement(head, at);
      if (!child || child.size === null) return null;
      const childEnd = child.dataOffset + child.size;
      if (child.id === ID_DURATION) {
        const view = new DataView(head.buffer, head.byteOffset + child.dataOffset, child.size);
        const value = child.size === 8 ? view.getFloat64(0) : child.size === 4 ? view.getFloat32(0) : 0;
        if (value > 0) return null;
      } else {
        if (child.id === ID_TIMECODE_SCALE) {
          scale = head.subarray(child.dataOffset, childEnd).reduce((n, b) => n * 256 + b, 0);
        }
        kept.push(head.subarray(at, childEnd));
      }
      at = childEnd;
    }

    const duration = new Uint8Array(11);
    duration.set([0x44, 0x89, 0x88]);
    new DataView(duration.buffer).setFloat64(3, (durationMs * 1_000_000) / scale);
    const parts = [...kept, duration];
    const infoSize = parts.reduce((n, part) => n + part.length, 0);
    const all = [
      head.subarray(0, element.sizeOffset),
      encodeSize(infoSize, 8),
      ...parts,
      head.subarray(end),
    ];
    const out = new Uint8Array(all.reduce((n, part) => n + part.length, 0));
    let write = 0;
    for (const part of all) {
      out.set(part, write);
      write += part.length;
    }
    return out;
  }
  return null;
}

export async function withWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  try {
    const head = new Uint8Array(await blob.slice(0, HEAD_BYTES).arrayBuffer());
    const fixed = addDurationToHeader(head, durationMs);
    if (!fixed) return blob;
    return new Blob([fixed as Uint8Array<ArrayBuffer>, blob.slice(head.length)], { type: blob.type });
  } catch {
    return blob;
  }
}

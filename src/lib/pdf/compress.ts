import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  decodePDFRawStream,
  type PDFObject,
} from "pdf-lib";
import { zlibSync } from "fflate";
import { drawnSize, IDENTITY, multiply, scanContent, type Matrix } from "./content-scan";
import { readJpegInfo, stripJpegMetadata } from "./jpeg";
import { samplesToRgba, shrinkGray, targetPixels, undoPredictor } from "./raster";

/** Making PDFs smaller while keeping text and vector graphics as they are. */

export interface ImageSettings {
  /** Images drawn at more than this are scaled down. */
  dpi: number;
  /** JPEG quality, 0 to 1. */
  quality: number;
}

/** Turns pixels or a JPEG into a (smaller) JPEG. Provided by the browser side. */
export type JpegEncoder = (
  source: { jpeg: Uint8Array } | { rgba: Uint8ClampedArray<ArrayBuffer>; width: number; height: number },
  width: number,
  height: number,
  quality: number,
) => Promise<Uint8Array | null>;

export type Progress = (done: number, total: number, label: string) => void;

const name = PDFName.of;
const LOSSLESS = new Set(["FlateDecode", "LZWDecode", "ASCII85Decode", "ASCIIHexDecode", "RunLengthDecode"]);

function filtersOf(stream: PDFRawStream): string[] {
  const filter = stream.dict.lookup(name("Filter"));
  if (filter instanceof PDFName) return [filter.decodeText()];
  if (filter instanceof PDFArray) {
    return filter.asArray().map((_, i) => {
      const item = filter.lookup(i);
      return item instanceof PDFName ? item.decodeText() : "?";
    });
  }
  return [];
}

function parmsOf(stream: PDFRawStream, index: number): PDFDict | undefined {
  const parms = stream.dict.lookup(name("DecodeParms"));
  if (parms instanceof PDFDict) return index === 0 ? parms : undefined;
  if (parms instanceof PDFArray && index < parms.size()) {
    const item = parms.lookup(index);
    return item instanceof PDFDict ? item : undefined;
  }
  return undefined;
}

function numberIn(dict: PDFDict | undefined, key: string, fallback: number): number {
  const value = dict?.lookup(name(key));
  return value instanceof PDFNumber ? value.asNumber() : fallback;
}

/** Stream data after its lossless filters, or null. Predictors are left applied. */
function decodeLossless(stream: PDFRawStream): Uint8Array | null {
  const filters = filtersOf(stream);
  if (filters.length === 0) return stream.getContents();
  if (!filters.every((f) => LOSSLESS.has(f))) return null;
  try {
    return decodePDFRawStream(stream).decode();
  } catch {
    return null;
  }
}

/** Delete everything that can't be reached from the document's root. */
export function removeUnused(doc: PDFDocument): number {
  const { context } = doc;
  const reached = new Set<PDFRef>();
  const stack: (PDFObject | undefined)[] = [
    context.trailerInfo.Root,
    context.trailerInfo.Info,
    context.trailerInfo.ID,
  ];
  while (stack.length > 0) {
    const object = stack.pop();
    if (object instanceof PDFRef) {
      if (reached.has(object)) continue;
      reached.add(object);
      stack.push(context.lookup(object));
    } else if (object instanceof PDFDict) {
      for (const value of object.values()) stack.push(value);
    } else if (object instanceof PDFArray) {
      for (const value of object.asArray()) stack.push(value);
    } else if (object instanceof PDFStream) {
      stack.push(object.dict);
    }
  }
  let removed = 0;
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!reached.has(ref)) {
      context.delete(ref);
      removed++;
    }
  }
  return removed;
}

function removeExtras(doc: PDFDocument): void {
  for (const key of ["Metadata", "PieceInfo", "SpiderInfo"]) doc.catalog.delete(name(key));
  for (const page of doc.getPages()) {
    for (const key of ["Metadata", "PieceInfo", "Thumb", "LastModified"]) page.node.delete(name(key));
  }
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function fingerprint(data: Uint8Array): number {
  let hash = 0x811c9dc5;
  const step = Math.max(1, Math.floor(data.length / 4096));
  for (let i = 0; i < data.length; i += step) hash = Math.imul(hash ^ data[i], 0x01000193);
  return hash >>> 0;
}

/** Store identical fonts, images and other streams once. */
export function mergeDuplicateStreams(doc: PDFDocument): number {
  const { context } = doc;
  let merged = 0;
  for (let pass = 0; pass < 4; pass++) {
    const known = new Map<string, { ref: PDFRef; stream: PDFRawStream }[]>();
    const replace = new Map<PDFRef, PDFRef>();
    for (const [ref, object] of context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream)) continue;
      const data = object.getContents();
      const key = `${data.length}:${fingerprint(data)}:${object.dict.toString()}`;
      const same = known.get(key) ?? [];
      const twin = same.find((other) => sameBytes(other.stream.getContents(), data));
      if (twin) replace.set(ref, twin.ref);
      else known.set(key, [...same, { ref, stream: object }]);
    }
    if (replace.size === 0) break;
    merged += replace.size;
    const swap = (object: PDFObject | undefined): void => {
      if (object instanceof PDFStream) swap(object.dict);
      else if (object instanceof PDFDict) {
        for (const [key, value] of object.entries()) {
          const next = value instanceof PDFRef ? replace.get(value) : undefined;
          if (next) object.set(key, next);
          else swap(value);
        }
      } else if (object instanceof PDFArray) {
        object.asArray().forEach((value, i) => {
          const next = value instanceof PDFRef ? replace.get(value) : undefined;
          if (next) object.set(i, next);
          else swap(value);
        });
      }
    };
    for (const [ref, object] of context.enumerateIndirectObjects()) {
      if (!replace.has(ref)) swap(object);
    }
    for (const ref of replace.keys()) context.delete(ref);
  }
  return merged;
}

/** Largest drawn size in points of every image, from the page contents. */
export function measureImages(doc: PDFDocument): Map<PDFRef, { width: number; height: number }> {
  const sizes = new Map<PDFRef, { width: number; height: number }>();
  const { context } = doc;

  const visit = (data: Uint8Array, resources: PDFDict | undefined, matrix: Matrix, depth: number) => {
    const xobjects = resources?.lookup(name("XObject"));
    if (!(xobjects instanceof PDFDict)) return;
    scanContent(
      data,
      (key, ctm) => {
        const ref = xobjects.get(name(key));
        const object = context.lookup(ref);
        if (!(ref instanceof PDFRef) || !(object instanceof PDFRawStream)) return;
        const subtype = object.dict.lookup(name("Subtype"));
        if (subtype === name("Image")) {
          const size = drawnSize(ctm);
          const known = sizes.get(ref);
          sizes.set(ref, {
            width: Math.max(size.width, known?.width ?? 0),
            height: Math.max(size.height, known?.height ?? 0),
          });
        } else if (subtype === name("Form") && depth < 6) {
          const inner = decodeLossless(object);
          if (!inner) return;
          const own = object.dict.lookup(name("Matrix"));
          const values =
            own instanceof PDFArray && own.size() === 6
              ? own.asArray().map((_, i) => numberIn2(own, i))
              : [...IDENTITY];
          const nested = object.dict.lookup(name("Resources"));
          visit(inner, nested instanceof PDFDict ? nested : resources, multiply(values as Matrix, ctm), depth + 1);
        }
      },
      matrix,
    );
  };

  for (const page of doc.getPages()) {
    const contents = page.node.lookup(name("Contents"));
    const streams =
      contents instanceof PDFArray ? contents.asArray().map((_, i) => contents.lookup(i)) : [contents];
    const parts = streams.flatMap((s) => {
      const data = s instanceof PDFRawStream ? decodeLossless(s) : null;
      return data ? [data] : [];
    });
    const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length + 1, 0)).fill(10);
    let at = 0;
    for (const part of parts) {
      joined.set(part, at);
      at += part.length + 1;
    }
    visit(joined, page.node.Resources(), IDENTITY, 0);
  }
  return sizes;
}

function numberIn2(array: PDFArray, index: number): number {
  const value = array.lookup(index);
  return value instanceof PDFNumber ? value.asNumber() : 0;
}

type Space = { components: 1 | 3; palette?: { data: Uint8Array; components: 1 | 3 } };

/** Color spaces that can be read as plain gray, RGB or a palette of those. */
function readSpace(object: PDFObject | undefined): Space | null {
  if (object instanceof PDFName) {
    const key = object.decodeText();
    if (key === "DeviceRGB" || key === "RGB") return { components: 3 };
    if (key === "DeviceGray" || key === "G") return { components: 1 };
    return null;
  }
  if (!(object instanceof PDFArray) || object.size() < 2) return null;
  const kind = object.lookup(0);
  const type = kind instanceof PDFName ? kind.decodeText() : "";
  if (type === "CalRGB") return { components: 3 };
  if (type === "CalGray") return { components: 1 };
  if (type === "ICCBased") {
    const profile = object.lookup(1);
    const n = profile instanceof PDFStream ? numberIn(profile.dict, "N", 0) : 0;
    return n === 1 || n === 3 ? { components: n } : null;
  }
  if (type === "Indexed" && object.size() >= 4) {
    const base = readSpace(object.lookup(1));
    const table = object.lookup(3);
    if (!base || base.palette) return null;
    let data: Uint8Array | null = null;
    if (table instanceof PDFString || table instanceof PDFHexString) data = table.asBytes();
    else if (table instanceof PDFRawStream) data = decodeLossless(table);
    if (!data) return null;
    const full = new Uint8Array(256 * base.components);
    full.set(data.subarray(0, full.length));
    return { components: 1, palette: { data: full, components: base.components } };
  }
  return null;
}

function replaceStream(doc: PDFDocument, ref: PDFRef, old: PDFRawStream, data: Uint8Array, set: Record<string, PDFObject>) {
  for (const key of ["Filter", "DecodeParms", "Length", "DL"]) old.dict.delete(name(key));
  for (const [key, value] of Object.entries(set)) old.dict.set(name(key), value);
  doc.context.assign(ref, PDFRawStream.of(old.dict, data));
}

/** Decoded samples of a simple 8-bit image. */
function readSamples(stream: PDFRawStream, components: number, width: number): Uint8Array | null {
  const filters = filtersOf(stream);
  const last = Math.max(0, filters.length - 1);
  const data = decodeLossless(stream);
  if (!data) return null;
  const parms = parmsOf(stream, last);
  return undoPredictor(data, {
    predictor: numberIn(parms, "Predictor", 1),
    colors: numberIn(parms, "Colors", 1),
    bits: numberIn(parms, "BitsPerComponent", 8),
    columns: numberIn(parms, "Columns", parms ? 1 : width * components),
  });
}

async function shrinkImage(
  doc: PDFDocument,
  ref: PDFRef,
  stream: PDFRawStream,
  drawn: { width: number; height: number } | undefined,
  { dpi, quality }: ImageSettings,
  encode: JpegEncoder,
): Promise<boolean> {
  const { dict } = stream;
  const width = numberIn(dict, "Width", 0);
  const height = numberIn(dict, "Height", 0);
  if (width < 8 || height < 8) return false;
  if (dict.lookup(name("ImageMask"))?.toString() === "true") return false;
  // Color-key masks match exact values, which JPEG would change.
  if (dict.lookup(name("Mask")) instanceof PDFArray || dict.has(name("Decode"))) return false;
  if (numberIn(dict, "BitsPerComponent", 8) !== 8) return false;
  const space = readSpace(dict.lookup(name("ColorSpace")));
  if (!space) return false;
  const softMask = dict.lookup(name("SMask"));
  if (softMask instanceof PDFStream && softMask.dict.has(name("Matte"))) return false;

  const toWidth = targetPixels(width, drawn?.width, dpi);
  const toHeight = targetPixels(height, drawn?.height, dpi);
  // Keep the shape: use the larger of the two scales.
  const scale = Math.max(toWidth / width, toHeight / height);
  const resize = scale < 0.9;
  const outWidth = resize ? Math.max(1, Math.round(width * scale)) : width;
  const outHeight = resize ? Math.max(1, Math.round(height * scale)) : height;

  const filters = filtersOf(stream);
  const original = stream.getContents();
  let jpeg: Uint8Array | null;
  if (filters.length === 1 && filters[0] === "DCTDecode") {
    const info = readJpegInfo(original);
    if (!info || info.bits !== 8 || info.components !== space.components || space.palette) return false;
    if (parmsOf(stream, 0)?.has(name("ColorTransform"))) return false;
    jpeg = await encode({ jpeg: stripJpegMetadata(original) }, outWidth, outHeight, quality);
  } else {
    if (filters.length > 0 && !filters.every((f) => LOSSLESS.has(f))) return false;
    const samples = readSamples(stream, space.components, width);
    const rgba = samples && samplesToRgba(samples, width, height, space.components, space.palette);
    if (!rgba) return false;
    jpeg = await encode({ rgba, width, height }, outWidth, outHeight, quality);
  }
  if (!jpeg || jpeg.length > original.length * 0.9) return false;

  // The encoder always writes three channels, so gray and palette images become RGB.
  const keepSpace = space.components === 3;
  replaceStream(doc, ref, stream, jpeg, {
    Filter: name("DCTDecode"),
    Width: PDFNumber.of(outWidth),
    Height: PDFNumber.of(outHeight),
    BitsPerComponent: PDFNumber.of(8),
    ...(keepSpace ? {} : { ColorSpace: name("DeviceRGB") }),
  });

  const maskRef = dict.get(name("SMask"));
  if (resize && maskRef instanceof PDFRef && softMask instanceof PDFRawStream) {
    shrinkMask(doc, maskRef, softMask, outWidth, outHeight);
  }
  return true;
}

function shrinkMask(doc: PDFDocument, ref: PDFRef, mask: PDFRawStream, toWidth: number, toHeight: number): void {
  const width = numberIn(mask.dict, "Width", 0);
  const height = numberIn(mask.dict, "Height", 0);
  if (width <= toWidth || height <= toHeight || numberIn(mask.dict, "BitsPerComponent", 8) !== 8) return;
  const samples = readSamples(mask, 1, width);
  if (!samples || samples.length < width * height) return;
  const data = zlibSync(shrinkGray(samples, width, height, toWidth, toHeight), { level: 9 });
  if (data.length >= mask.getContents().length) return;
  replaceStream(doc, ref, mask, data, {
    Filter: name("FlateDecode"),
    Width: PDFNumber.of(toWidth),
    Height: PDFNumber.of(toHeight),
  });
}

/** Pack losslessly compressed streams again at the highest setting. */
function repack(doc: PDFDocument, ref: PDFRef, stream: PDFRawStream): void {
  const filters = filtersOf(stream);
  const original = stream.getContents();
  if (original.length < 64) return;
  const last = filters.length - 1;
  for (let i = 0; i < last; i++) if (parmsOf(stream, i)) return;
  const data = decodeLossless(stream);
  // An empty result from a non-empty stream means it couldn't be read.
  if (!data || data.length === 0) return;
  const packed = zlibSync(data, { level: 9 });
  if (packed.length >= original.length) return;
  const parms = last >= 0 ? parmsOf(stream, last) : undefined;
  const set: Record<string, PDFObject> = { Filter: name("FlateDecode") };
  if (parms && numberIn(parms, "Predictor", 1) > 1) {
    const kept = parms.clone(doc.context);
    kept.delete(name("EarlyChange"));
    set.DecodeParms = kept;
  }
  replaceStream(doc, ref, stream, packed, set);
}

/**
 * Shrink a document in place. Without `images` nothing visible changes. Returns
 * how many images were made smaller.
 */
export async function shrinkDocument(
  doc: PDFDocument,
  images: (ImageSettings & { encode: JpegEncoder }) | null,
  onProgress?: Progress,
): Promise<{ images: number }> {
  removeExtras(doc);
  removeUnused(doc);
  mergeDuplicateStreams(doc);

  const streams = doc.context
    .enumerateIndirectObjects()
    .filter((entry): entry is [PDFRef, PDFRawStream] => entry[1] instanceof PDFRawStream);
  const drawn = images ? measureImages(doc) : new Map<PDFRef, { width: number; height: number }>();
  const masks = new Set<PDFRef>();
  for (const [, stream] of streams) {
    const mask = stream.dict.get(name("SMask"));
    if (mask instanceof PDFRef) masks.add(mask);
  }

  let shrunk = 0;
  let lastPause = Date.now();
  for (const [i, [ref, stream]] of streams.entries()) {
    const isImage = stream.dict.lookup(name("Subtype")) === name("Image");
    if (images && isImage && !masks.has(ref)) {
      try {
        if (await shrinkImage(doc, ref, stream, drawn.get(ref), images, images.encode)) shrunk++;
      } catch {
        // An image that can't be decoded stays as it was.
      }
    }
    const current = doc.context.lookup(ref);
    if (current instanceof PDFRawStream && !filtersOf(current).includes("DCTDecode")) repack(doc, ref, current);
    if (Date.now() - lastPause > 40) {
      onProgress?.(i + 1, streams.length, "Compressing");
      await new Promise((resolve) => setTimeout(resolve, 0));
      lastPause = Date.now();
    }
  }
  return { images: shrunk };
}

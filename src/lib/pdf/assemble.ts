import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFObjectCopier,
  PDFPage,
  PDFPageLeaf,
  PDFRef,
  PDFStream,
  PDFString,
  type PDFObject,
} from "pdf-lib";
import { normalizeTurn } from "./geometry";

/**
 * Building new PDFs from pages of others. pdf-lib's own copyPages follows links
 * from page to page, which can pull whole documents into the result and drops
 * form fields, so pages are tidied first and links are reconnected afterwards.
 */

export interface PagePick {
  /** Index into the sources array. */
  source: number;
  /** Page number from 1. */
  page: number;
  /** Extra clockwise rotation. */
  turn?: number;
}

const name = PDFName.of;
const TARGET = name("FTSTarget");
const VIEW = name("FTSView");

const F_HIDDEN = 2;
const F_NOVIEW = 32;

function lookupNameTree(node: PDFDict, key: string, depth = 0): PDFObject | undefined {
  const names = node.lookup(name("Names"));
  if (names instanceof PDFArray) {
    for (let i = 0; i + 1 < names.size(); i += 2) {
      if (textOf(names.lookup(i)) === key) return names.lookup(i + 1);
    }
  }
  const kids = node.lookup(name("Kids"));
  if (kids instanceof PDFArray && depth < 12) {
    for (let i = 0; i < kids.size(); i++) {
      const kid = kids.lookup(i);
      if (!(kid instanceof PDFDict)) continue;
      const limits = kid.lookup(name("Limits"));
      if (limits instanceof PDFArray) {
        const low = textOf(limits.lookup(0)) ?? "";
        const high = textOf(limits.lookup(1)) ?? "\uffff";
        if (key < low || key > high) continue;
      }
      const found = lookupNameTree(kid, key, depth + 1);
      if (found) return found;
    }
  }
  return undefined;
}

function textOf(object: PDFObject | undefined): string | undefined {
  if (object instanceof PDFString || object instanceof PDFHexString) return object.decodeText();
  if (object instanceof PDFName) return object.decodeText();
  return undefined;
}

/** A destination as an explicit [page view...] array, following names. */
function resolveDest(doc: PDFDocument, raw: PDFObject | undefined): PDFArray | undefined {
  let dest = raw instanceof PDFRef ? doc.context.lookup(raw) : raw;
  const key = textOf(dest);
  if (key !== undefined) {
    dest = undefined;
    const old = doc.catalog.lookup(name("Dests"));
    if (old instanceof PDFDict) dest = old.lookup(name(key));
    const names = doc.catalog.lookup(name("Names"));
    const tree = names instanceof PDFDict ? names.lookup(name("Dests")) : undefined;
    if (!dest && tree instanceof PDFDict) dest = lookupNameTree(tree, key);
  }
  if (dest instanceof PDFDict) dest = dest.lookup(name("D"));
  return dest instanceof PDFArray && dest.size() > 0 ? dest : undefined;
}

function numbers(array: PDFObject | undefined): number[] | undefined {
  if (!(array instanceof PDFArray)) return undefined;
  const out: number[] = [];
  for (let i = 0; i < array.size(); i++) {
    const n = array.lookup(i);
    if (!(n instanceof PDFNumber)) return undefined;
    out.push(n.asNumber());
  }
  return out;
}

/** The stream that shows a widget in its current state. */
function appearanceRef(doc: PDFDocument, widget: PDFDict): PDFRef | undefined {
  const ap = widget.lookup(name("AP"));
  if (!(ap instanceof PDFDict)) return undefined;
  let normal = ap.get(name("N"));
  if (doc.context.lookup(normal) instanceof PDFDict) {
    const states = doc.context.lookup(normal, PDFDict);
    const state = widget.lookup(name("AS"));
    normal = state instanceof PDFName ? states.get(state) : undefined;
  }
  return normal instanceof PDFRef && doc.context.lookup(normal) instanceof PDFStream ? normal : undefined;
}

/** Matrix that maps a form's box onto an annotation rectangle (PDF 32000, 12.5.5). */
export function appearanceMatrix(bbox: number[], matrix: number[], rect: number[]): number[] {
  const [a, b, c, d, e, f] = matrix;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [x, y] of [
    [bbox[0], bbox[1]],
    [bbox[2], bbox[1]],
    [bbox[2], bbox[3]],
    [bbox[0], bbox[3]],
  ]) {
    xs.push(a * x + c * y + e);
    ys.push(b * x + d * y + f);
  }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const left = Math.min(rect[0], rect[2]);
  const bottom = Math.min(rect[1], rect[3]);
  const sx = x1 > x0 ? Math.abs(rect[2] - rect[0]) / (x1 - x0) : 1;
  const sy = y1 > y0 ? Math.abs(rect[3] - rect[1]) / (y1 - y0) : 1;
  return [sx, 0, 0, sy, left - x0 * sx, bottom - y0 * sy];
}

/** Give a page its own copies of the parts that drawing changes. */
export function isolatePage(page: PDFPage): void {
  const { node } = page;
  const { context } = node;
  const contents = node.lookup(name("Contents"));
  if (contents instanceof PDFArray) node.set(name("Contents"), contents.clone(context));
  const resources = (node.Resources() ?? context.obj({})).clone(context);
  for (const key of ["Font", "XObject", "ExtGState"]) {
    const part = resources.lookup(name(key));
    if (part instanceof PDFDict) resources.set(name(key), part.clone(context));
  }
  node.set(name("Resources"), resources);
  const annots = node.lookup(name("Annots"));
  if (annots instanceof PDFArray) node.set(name("Annots"), annots.clone(context));
}

/** Turn a page's form fields into ordinary page content, keeping their values. */
function flattenWidgets(doc: PDFDocument, page: PDFPage): void {
  const annots = page.node.lookup(name("Annots"));
  if (!(annots instanceof PDFArray)) return;
  const kept: PDFObject[] = [];
  const drawn: { ref: PDFRef; matrix: number[] }[] = [];
  let widgets = 0;
  for (let i = 0; i < annots.size(); i++) {
    const annot = annots.lookup(i);
    if (!(annot instanceof PDFDict) || annot.lookup(name("Subtype")) !== name("Widget")) {
      kept.push(annots.get(i));
      continue;
    }
    widgets++;
    const flags = annot.lookup(name("F"));
    if (flags instanceof PDFNumber && flags.asNumber() & (F_HIDDEN | F_NOVIEW)) continue;
    const ref = appearanceRef(doc, annot);
    const rect = numbers(annot.lookup(name("Rect")));
    if (!ref || !rect || rect.length < 4) continue;
    const { dict } = doc.context.lookup(ref, PDFStream);
    const bbox = numbers(dict.lookup(name("BBox")));
    if (!bbox || bbox.length < 4) continue;
    // Some writers leave these out of appearance streams.
    dict.set(name("Type"), name("XObject"));
    dict.set(name("Subtype"), name("Form"));
    const matrix = numbers(dict.lookup(name("Matrix"))) ?? [1, 0, 0, 1, 0, 0];
    drawn.push({ ref, matrix: appearanceMatrix(bbox, matrix, rect) });
  }
  if (widgets === 0) return;
  page.node.set(name("Annots"), doc.context.obj(kept));
  if (drawn.length === 0) return;
  isolatePage(page);
  const content = drawn
    .map(({ ref, matrix }) => {
      const key = page.node.newXObject("Field", ref);
      return `q ${matrix.map((n) => +n.toFixed(5)).join(" ")} cm ${key.toString()} Do Q`;
    })
    .join("\n");
  page.node.addContentStream(doc.context.register(doc.context.stream(content)));
}

const prepared = new WeakSet<PDFDocument>();

/** Tidy a source once so that its pages can be copied on their own. Changes `doc`. */
function prepareSource(doc: PDFDocument): void {
  if (prepared.has(doc)) return;
  prepared.add(doc);
  const pages = doc.getPages();
  const form = doc.catalog.lookup(name("AcroForm"));
  if (form instanceof PDFDict && form.lookup(name("NeedAppearances"))?.toString() === "true") {
    try {
      doc.getForm().updateFieldAppearances();
    } catch {
      // Text the standard font can't show keeps the look it was saved with.
    }
  }
  const indexOfRef = new Map(pages.map((page, i) => [page.ref, i]));

  for (const page of pages) {
    flattenWidgets(doc, page);
    for (const key of ["StructParents", "B", "AA"]) page.node.delete(name(key));
    const annots = page.node.lookup(name("Annots"));
    if (!(annots instanceof PDFArray)) continue;
    for (let i = 0; i < annots.size(); i++) {
      const annot = annots.lookup(i);
      if (!(annot instanceof PDFDict)) continue;
      annot.delete(name("P"));
      annot.delete(name("StructParent"));
      const action = annot.lookup(name("A"));
      const goTo = action instanceof PDFDict && action.lookup(name("S")) === name("GoTo");
      if (!annot.has(name("Dest")) && !goTo) continue;
      const dest = resolveDest(doc, annot.get(name("Dest")) ?? (goTo ? action.get(name("D")) : undefined));
      annot.delete(name("Dest"));
      if (goTo) annot.delete(name("A"));
      const first = dest?.get(0);
      const target =
        first instanceof PDFRef
          ? indexOfRef.get(first)
          : first instanceof PDFNumber
            ? first.asNumber()
            : undefined;
      annot.set(TARGET, PDFNumber.of(target ?? -1));
      if (dest) annot.set(VIEW, doc.context.obj(dest.asArray().slice(1)));
    }
  }
}

/** Copy layer settings, so hidden layers stay hidden. */
function copyLayers(copier: PDFObjectCopier, source: PDFDocument, target: PDFDocument): void {
  const raw = source.catalog.lookup(name("OCProperties"));
  if (!(raw instanceof PDFDict)) return;
  const added = copier.copy(raw) as PDFDict;
  const current = target.catalog.lookup(name("OCProperties"));
  if (!(current instanceof PDFDict)) {
    target.catalog.set(name("OCProperties"), added);
    return;
  }
  const append = (into: PDFDict, from: PDFDict, key: string) => {
    const extra = from.lookup(name(key));
    if (!(extra instanceof PDFArray)) return;
    const own = into.lookup(name(key));
    if (own instanceof PDFArray) extra.asArray().forEach((item) => own.push(item));
    else into.set(name(key), extra);
  };
  append(current, added, "OCGs");
  const [d, addedD] = [current.lookup(name("D")), added.lookup(name("D"))];
  if (d instanceof PDFDict && addedD instanceof PDFDict) {
    for (const key of ["ON", "OFF", "Order", "AS"]) append(d, addedD, key);
  }
}

function reconnectLinks(doc: PDFDocument, pages: PDFPage[], picks: PagePick[]): void {
  const placed = new Map<string, PDFRef>();
  picks.forEach((pick, i) => {
    const key = `${pick.source}:${pick.page - 1}`;
    if (!placed.has(key)) placed.set(key, pages[i].ref);
  });
  pages.forEach((page, i) => {
    const annots = page.node.lookup(name("Annots"));
    if (!(annots instanceof PDFArray)) return;
    const kept: PDFObject[] = [];
    for (let j = 0; j < annots.size(); j++) {
      const annot = annots.lookup(j);
      const target = annot instanceof PDFDict ? annot.lookup(TARGET) : undefined;
      if (!(annot instanceof PDFDict) || !(target instanceof PDFNumber)) {
        kept.push(annots.get(j));
        continue;
      }
      const ref = placed.get(`${picks[i].source}:${target.asNumber()}`);
      if (!ref) continue;
      const link = annot.clone(doc.context);
      const view = annot.lookup(VIEW);
      link.delete(TARGET);
      link.delete(VIEW);
      link.set(name("Dest"), doc.context.obj([ref, ...(view instanceof PDFArray ? view.asArray() : [])]));
      kept.push(doc.context.register(link));
    }
    page.node.set(name("Annots"), doc.context.obj(kept));
  });
}

/** A new document with the picked pages, in order. The sources are changed; load them for this. */
export async function assemblePages(
  sources: PDFDocument[],
  picks: PagePick[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ doc: PDFDocument; pages: PDFPage[] }> {
  const doc = await PDFDocument.create();
  const copiers = new Map<number, PDFObjectCopier>();
  const seen = new Set<string>();
  const pages: PDFPage[] = [];
  let lastPause = Date.now();

  for (const [i, pick] of picks.entries()) {
    const source = sources[pick.source];
    prepareSource(source);
    let copier = copiers.get(pick.source);
    if (!copier) {
      copier = PDFObjectCopier.for(source.context, doc.context);
      copiers.set(pick.source, copier);
      copyLayers(copier, source, doc);
    }
    const original = source.getPages()[pick.page - 1];
    const leaf = copier.copy(original.node) as PDFPageLeaf;
    const page = PDFPage.of(leaf, doc.context.register(leaf), doc);
    const key = `${pick.source}:${pick.page}`;
    if (seen.has(key)) isolatePage(page);
    seen.add(key);
    if (pick.turn) {
      page.node.set(name("Rotate"), PDFNumber.of(normalizeTurn(page.getRotation().angle + pick.turn)));
    }
    doc.addPage(page);
    pages.push(page);
    if (Date.now() - lastPause > 40) {
      onProgress?.(i + 1, picks.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
      lastPause = Date.now();
    }
  }
  reconnectLinks(doc, pages, picks);
  // Drops link targets that were only needed while copying.
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    if (object instanceof PDFDict && object.has(TARGET)) doc.context.delete(ref);
  }
  return { doc, pages };
}

/** Bookmarks that jump to the start of each part. */
export function addBookmarks(doc: PDFDocument, entries: { title: string; page: PDFPage }[]): void {
  if (entries.length === 0) return;
  const { context } = doc;
  const root = context.nextRef();
  const refs = entries.map(() => context.nextRef());
  entries.forEach(({ title, page }, i) => {
    const item = context.obj({ Parent: root, Dest: [page.ref, name("Fit")] });
    item.set(name("Title"), PDFHexString.fromText(title));
    if (i > 0) item.set(name("Prev"), refs[i - 1]);
    if (i + 1 < refs.length) item.set(name("Next"), refs[i + 1]);
    context.assign(refs[i], item);
  });
  context.assign(
    root,
    context.obj({ Type: "Outlines", First: refs[0], Last: refs[refs.length - 1], Count: refs.length }),
  );
  doc.catalog.set(name("Outlines"), root);
}

/** Keep the title and author when the result comes from one file. */
export function copyTitle(from: PDFDocument, to: PDFDocument): void {
  try {
    const title = from.getTitle();
    const author = from.getAuthor();
    if (title) to.setTitle(title);
    if (author) to.setAuthor(author);
  } catch {
    // Unreadable document info is left out.
  }
}


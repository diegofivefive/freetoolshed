import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  decodePDFRawStream,
  degrees,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  StandardFonts,
} from "pdf-lib";
import { addBookmarks, assemblePages } from "../assemble";
import { shrinkDocument } from "../compress";
import { getPageBox, loadDocument, saveDocument } from "../document";
import { applySignItems } from "../sign";
import { stampPages, TextStamper } from "../stamp";

const N = PDFName.of;

async function sample(pages: number): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage(i % 2 ? [595, 842] : [612, 792]);
    page.drawText(`Page ${i + 1}`, { x: 50, y: 700, font });
  }
  return doc;
}

const reload = async (doc: PDFDocument) => loadDocument(await saveDocument(doc), "test.pdf");

function link(doc: PDFDocument, from: number, to: number) {
  const pages = doc.getPages();
  const annot = doc.context.register(
    doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 9, 9], P: pages[from].ref, Dest: [pages[to].ref, "Fit"] }),
  );
  pages[from].node.set(N("Annots"), doc.context.obj([annot]));
}

const text = (page: ReturnType<PDFDocument["getPages"]>[number]) => {
  const contents = page.node.lookup(N("Contents"));
  const streams = contents instanceof PDFArray ? contents.asArray().map((_, i) => contents.lookup(i)) : [contents];
  return streams
    .map((s) => (s instanceof PDFRawStream ? new TextDecoder("latin1").decode(decodePDFRawStream(s).decode()) : ""))
    .join("\n");
};

describe("assemblePages", () => {
  it("copies in order with rotation added to the page's own", async () => {
    const source = await sample(3);
    source.getPages()[2].setRotation(degrees(90));
    const { doc } = await assemblePages(
      [await reload(source)],
      [
        { source: 0, page: 3, turn: 270 },
        { source: 0, page: 1 },
        { source: 0, page: 3, turn: 90 },
      ],
    );
    const out = await reload(doc);
    expect(out.getPages().map((p) => p.getRotation().angle)).toEqual([0, 0, 180]);
    // "Page 3" and "Page 1" as hex strings.
    expect(out.getPages().map((p) => /<50616765203(\d)>/.exec(text(p))?.[1])).toEqual(["3", "1", "3"]);
  });

  it("keeps links between kept pages and drops the rest without dragging pages along", async () => {
    const source = await sample(4);
    link(source, 0, 1);
    link(source, 1, 3);
    const loaded = await reload(source);
    const { doc } = await assemblePages([loaded], [{ source: 0, page: 2 }, { source: 0, page: 1 }]);
    const out = await reload(doc);
    const [first, second] = out.getPages();
    expect(first.node.lookup(N("Annots"), PDFArray).size()).toBe(0);
    const dest = second.node.lookup(N("Annots"), PDFArray).lookup(0, PDFDict).lookup(N("Dest"), PDFArray);
    expect(dest.get(0)).toBe(first.ref);
    const leaves = out.context
      .enumerateIndirectObjects()
      .filter(([, o]) => o instanceof PDFDict && o.get(N("Type")) === N("Page"));
    expect(leaves).toHaveLength(2);
  });

  it("keeps filled form values as page content and leaves out hidden fields", async () => {
    const source = await sample(1);
    const form = source.getForm();
    const shown = form.createTextField("shown");
    shown.setText("Visible value");
    shown.addToPage(source.getPages()[0], { x: 50, y: 500, width: 200, height: 20 });
    const hidden = form.createTextField("hidden");
    hidden.setText("Secret");
    hidden.addToPage(source.getPages()[0], { x: 50, y: 400, width: 200, height: 20, hidden: true });
    form.updateFieldAppearances();
    const { doc } = await assemblePages([await reload(source)], [{ source: 0, page: 1 }]);
    const page = (await reload(doc)).getPages()[0];
    expect(page.node.lookup(N("Annots"), PDFArray).size()).toBe(0);
    expect(text(page).match(/\/Field\S* Do/g)).toHaveLength(1);
  });

  it("adds bookmarks", async () => {
    const { doc, pages } = await assemblePages([await sample(2)], [{ source: 0, page: 1 }, { source: 0, page: 2 }]);
    addBookmarks(doc, pages.map((page, i) => ({ title: `Část ${i}`, page })));
    const outlines = (await reload(doc)).catalog.lookup(N("Outlines"), PDFDict);
    expect(outlines.lookup(N("First"), PDFDict).lookup(N("Next"), PDFDict).get(N("Dest"))).toBeDefined();
  });
});

const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);
const fakeImage = async () => ({ png: PNG, width: 3, height: 1.6, baseline: 1.1 });

describe("stamps and signing", () => {
  it("numbers duplicates separately and survives non-Latin watermarks", async () => {
    const { doc, pages } = await assemblePages([await sample(1)], [{ source: 0, page: 1 }, { source: 0, page: 1 }]);
    await stampPages(pages, new TextStamper(doc, fakeImage), {
      numbers: { position: "bottom-center", format: "n", start: 5, skip: 0, size: 10 },
      watermark: { text: "機密 секретно", opacity: 0.2, span: 0.7, direction: "diagonal", color: "#888888" },
    });
    const out = (await reload(doc)).getPages();
    // One "Page 1" and one number each: "5" is <35>, "6" is <36>.
    expect(text(out[0])).toContain("<35>");
    expect(text(out[0])).not.toContain("<36>");
    expect(text(out[1])).toContain("<36>");
    expect(text(out[1]).match(/ Do/g)).toHaveLength(1);
  });

  it("places items on rotated pages with offset crop boxes", async () => {
    const doc = await sample(1);
    const page = doc.getPages()[0];
    page.setCropBox(100, 50, 400, 600);
    page.setRotation(degrees(90));
    expect(getPageBox(page)).toEqual({ x: 100, y: 50, width: 400, height: 600, rotate: 90 });
    await applySignItems(
      doc,
      [{ id: "a", kind: "mark", mark: "check", page: 1, x: 0, y: 0, width: 10, height: 10, color: "#000000" }],
      fakeImage,
    );
    // (1, 5.5) from the display's top-left is (105.5, 51) in user space.
    expect(text((await reload(doc)).getPages()[0])).toMatch(/105\.5 51 m/);
  });
});

describe("shrinkDocument", () => {
  it("drops unused objects, merges twins and keeps pages", async () => {
    const doc = await sample(2);
    const noise = new Uint8Array(5000).map((_, i) => (i * 7919) % 251);
    const make = () =>
      doc.context.register(
        PDFRawStream.of(
          doc.context.obj({ Type: "XObject", Subtype: "Image", Width: 50, Height: 100, BitsPerComponent: 8, ColorSpace: "DeviceGray" }) as PDFDict,
          noise,
        ),
      );
    make();
    doc.getPages().forEach((page) => page.node.newXObject("Im", make()));
    const loaded = await reload(doc);
    const before = (await saveDocument(loaded)).length;
    await shrinkDocument(loaded, null);
    const after = await saveDocument(loaded);
    expect(after.length).toBeLessThan(before - 9000);
    const images = loaded.context
      .enumerateIndirectObjects()
      .filter(([, o]) => o instanceof PDFRawStream && o.dict.get(N("Subtype")) === N("Image"));
    expect(images).toHaveLength(1);
    expect((await loadDocument(after, "x")).getPageCount()).toBe(2);
  });

  it("scales images to the size they are drawn and keeps the text", async () => {
    const doc = await sample(1);
    const [w, h] = [600, 400];
    const rgb = new Uint8Array(w * h * 3).map((_, i) => (i * 31) % 256);
    const dict = doc.context.obj({
      Type: "XObject", Subtype: "Image", Width: w, Height: h, BitsPerComponent: 8, ColorSpace: "DeviceRGB", Filter: "FlateDecode",
    }) as PDFDict;
    const ref = doc.context.register(PDFRawStream.of(dict, new Uint8Array(deflateSync(rgb))));
    const page = doc.getPages()[0];
    const key = page.node.newXObject("Im", ref);
    page.node.addContentStream(doc.context.register(doc.context.stream(`q 144 0 0 96 50 50 cm ${key} Do Q`)));
    const loaded = await reload(doc);
    const calls: number[][] = [];
    const result = await shrinkDocument(loaded, {
      dpi: 150,
      quality: 0.7,
      encode: async (_, width, height) => {
        calls.push([width, height]);
        return new Uint8Array(100);
      },
    });
    expect(result.images).toBe(1);
    expect(calls).toEqual([[300, 200]]);
    const out = await reload(loaded);
    const image = out.getPages()[0].node.normalizedEntries().XObject.lookup(key) as PDFRawStream;
    expect(image.dict.get(N("Filter"))).toBe(N("DCTDecode"));
    expect(image.dict.get(N("Width"))?.toString()).toBe("300");
    expect(text(out.getPages()[0])).toContain("<5061676520");
    expect(page.ref).toBeInstanceOf(PDFRef);
  });
});

describe("loadDocument", () => {
  it("explains damaged files", async () => {
    await expect(loadDocument(new TextEncoder().encode("%PDF-1.7 nothing here"), "a.pdf")).rejects.toMatchObject({ kind: "damaged" });
  });
});

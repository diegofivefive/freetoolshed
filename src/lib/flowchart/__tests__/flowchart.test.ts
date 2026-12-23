import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { emptyDiagram } from "../constants";
import {
  addEdge,
  addNode,
  alignNodes,
  copyItems,
  editorReducer,
  findSpace,
  makeNode,
  moveNodes,
  openEditor,
  pasteItems,
  removeItems,
  reorder,
  updateNodes,
} from "../editor";
import { parseColor, pngSize, toPdf, toSvg } from "../export";
import { anchorAt, facingAnchor, fitView, nodeBounds, resizeBox, snapMove, toWorld, zoomAt } from "../geometry";
import { bendThrough, routeBetween, routeEdge } from "../routing";
import { fromJson, putInList, readList, toJson } from "../storage";
import { readDiagram } from "../schema";
import { TEMPLATES } from "../templates";
import { wrapText } from "../text-layout";
import type { FlowchartDiagram } from "../types";

function twoNodes(): { diagram: FlowchartDiagram; a: string; b: string; edge: string } {
  let diagram = emptyDiagram();
  const a = makeNode(diagram, "process", { x: 100, y: 100 });
  diagram = addNode(diagram, a);
  const b = makeNode(diagram, "decision", { x: 100, y: 400 });
  diagram = addNode(diagram, b);
  const joined = addEdge(diagram, { nodeId: a.id, side: "bottom" }, { nodeId: b.id, side: "top" }, "orthogonal");
  return { diagram: joined.diagram, a: a.id, b: b.id, edge: joined.id };
}

describe("editing", () => {
  it("undoes a drag as one step and merges quick edits", () => {
    const { diagram, a } = twoNodes();
    let state = openEditor(diagram);
    const moved = moveNodes(diagram, [a], { x: 20, y: 0 });
    state = editorReducer(state, { type: "preview", diagram: moved });
    state = editorReducer(state, { type: "change", diagram: moved, from: diagram });
    expect(state.undo).toHaveLength(1);
    for (const at of [1, 2, 3]) {
      state = editorReducer(state, { type: "change", diagram: moveNodes(state.diagram, [a], { x: 1, y: 0 }), key: "nudge", at });
    }
    expect(state.undo).toHaveLength(2);
    state = editorReducer(state, { type: "undo" });
    expect(state.diagram).toBe(moved);
    state = editorReducer(state, { type: "undo" });
    expect(state.diagram).toBe(diagram);
    expect(editorReducer(state, { type: "undo" })).toBe(state);
    expect(editorReducer(state, { type: "redo" }).diagram).toBe(moved);
  });
  it("removes lines with their shapes and keeps locked shapes", () => {
    const { diagram, a, b } = twoNodes();
    expect(removeItems(diagram, [a]).edges).toHaveLength(0);
    const locked = updateNodes(diagram, [b], { locked: true });
    expect(removeItems(locked, [b])).toBe(locked);
    expect(moveNodes(locked, [b], { x: 5, y: 5 })).toBe(locked);
  });
  it("pastes shapes with the lines between them", () => {
    const { diagram, a, b } = twoNodes();
    const clipping = copyItems(diagram, [a, b]);
    const pasted = pasteItems(diagram, clipping!, { x: 20, y: 20 });
    expect(pasted.diagram.nodes).toHaveLength(4);
    expect(pasted.diagram.edges).toHaveLength(2);
    expect(pasted.ids).toHaveLength(3);
    expect(new Set(pasted.diagram.nodes.map((node) => node.id)).size).toBe(4);
    expect(copyItems(diagram, [a])?.edges).toHaveLength(0);
  });
  it("doesn't add the same line twice", () => {
    const { diagram, a, b, edge } = twoNodes();
    const again = addEdge(diagram, { nodeId: a, side: "bottom" }, { nodeId: b, side: "top" }, "straight");
    expect(again).toEqual({ diagram, id: edge });
  });
  it("aligns, spreads, orders and finds space", () => {
    const { diagram, a, b } = twoNodes();
    const shifted = moveNodes(diagram, [b], { x: 55, y: 0 });
    const aligned = alignNodes(shifted, [a, b], "left");
    expect(aligned.nodes[0].x).toBe(aligned.nodes[1].x);
    let three = addNode(shifted, { ...makeNode(shifted, "process", { x: 100, y: 180 }), id: "c" });
    three = alignNodes(three, [a, b, "c"], "spreadY");
    const [first, last, middle] = three.nodes;
    expect(middle.y - first.y - first.height).toBeCloseTo(last.y - middle.y - middle.height);
    expect(reorder(diagram, [a], "front").nodes[0].zIndex).toBe(1);
    const placed = findSpace(diagram, makeNode(diagram, "process", { x: 100, y: 100 }));
    expect(placed.y).toBeGreaterThan(diagram.nodes[0].y);
  });
});

describe("geometry", () => {
  const box = { x: 0, y: 0, width: 100, height: 50, rotation: 0 };
  it("keeps the opposite corner while resizing, also when rotated", () => {
    expect(resizeBox(box, [-1, -1], { x: 20, y: 10 })).toEqual({ x: 20, y: 10, width: 80, height: 40 });
    expect(resizeBox(box, [1, 0], { x: -500, y: 0 }).width).toBe(20);
    expect(resizeBox(box, [1, 1], { x: 7, y: 7 }, { grid: 20 })).toMatchObject({ width: 100, height: 60 });
    const turned = resizeBox({ ...box, rotation: 90 }, [1, 0], { x: 0, y: 20 });
    expect(turned.width).toBeCloseTo(120);
    // The "left" side of a box turned by 90 degrees is its top on screen: 25 - 50.
    expect(turned.y + turned.height / 2 - turned.width / 2).toBeCloseTo(-25);
  });
  it("lines up with shapes before the grid", () => {
    const move = snapMove(box, { x: 203, y: 33 }, [{ x: 200, y: 500, width: 100, height: 50 }], 20, 6);
    expect(move.delta).toEqual({ x: 200, y: 40 });
    expect(move.guides).toEqual([{ axis: "x", at: 200 }]);
  });
  it("zooms around the pointer and fits", () => {
    const view = zoomAt({ zoom: 1, panX: 10, panY: 10 }, 2, { x: 100, y: 100 });
    expect(toWorld({ x: 100, y: 100 }, view)).toEqual({ x: 90, y: 90 });
    const fitted = fitView({ x: 0, y: 0, width: 1000, height: 100 }, { width: 596, height: 400 });
    expect(fitted.zoom).toBeCloseTo(0.5);
  });
  it("turns anchors with the shape and picks the facing side", () => {
    const { diagram } = twoNodes();
    const turned = { ...diagram.nodes[0], rotation: 90 };
    expect(anchorAt(turned, "top").dx).toBeCloseTo(1);
    expect(nodeBounds(turned).width).toBeCloseTo(turned.height);
    expect(facingAnchor(diagram.nodes[1], { x: 100, y: -500 })).toBe("top");
  });
});

describe("lines", () => {
  const anchor = (x: number, y: number, dx: number, dy: number) => ({ x, y, dx, dy });
  it("runs straight when it can", () => {
    expect(routeBetween(anchor(0, 0, 0, 1), anchor(0, 100, 0, -1), "orthogonal").d).toBe("M 0 0 L 0 100");
  });
  it("doesn't double back when shapes are close together", () => {
    expect(routeBetween(anchor(0, 0, 0, 1), anchor(0, 30, 0, -1), "orthogonal").d).toBe("M 0 0 L 0 30");
  });
  it("goes around its own shapes", () => {
    const { diagram, a, b } = twoNodes();
    const back = addEdge(diagram, { nodeId: b, side: "bottom" }, { nodeId: a, side: "top" }, "orthogonal");
    const route = routeEdge(back.diagram.edges[1], back.diagram.nodes);
    const xs = route!.d.match(/-?\d+(\.\d+)?/g)!.map(Number).filter((_, i) => i % 2 === 0);
    const inside = back.diagram.nodes[1];
    expect(Math.min(...xs) < inside.x || Math.max(...xs) > inside.x + inside.width).toBe(true);
  });
  it("bends through the dragged point", () => {
    const start = anchor(0, 0, 0, 1);
    const end = anchor(100, 0, 0, -1);
    const route = routeBetween(start, end, "straight");
    const controlPoints = bendThrough({ x: 50, y: 40 }, route, "straight");
    expect(routeBetween(start, end, "straight", { controlPoints }).middle).toEqual({ x: 50, y: 40 });
  });
});

describe("text", () => {
  it("wraps words, keeps line breaks and splits long words", () => {
    const width = (text: string) => text.length;
    expect(wrapText("one two three", 7, width)).toEqual(["one two", "three"]);
    expect(wrapText("a\n\nb", 7, width)).toEqual(["a", "", "b"]);
    expect(wrapText("abcdefghij k", 4, width)).toEqual(["abcd", "efgh", "ij k"]);
  });
});

describe("files", () => {
  it("round-trips through JSON with new ids", () => {
    const { diagram } = twoNodes();
    const [copy] = fromJson(toJson([diagram]));
    expect(copy.nodes).toEqual(diagram.nodes);
    expect(copy.id).not.toBe(diagram.id);
    expect(fromJson("nope")).toEqual([]);
    expect(fromJson("{}")).toEqual([]);
  });
  it("loads diagrams saved by the old version and drops broken parts", () => {
    const { diagram } = twoNodes();
    const old = JSON.parse(JSON.stringify(diagram));
    old.edges[0].routeType = "bezier";
    old.edges[0].style.strokeWidth = 2;
    old.nodes.push({ id: "bad", x: "1" }, null);
    old.nodes[0].style.fill = '"/><script>';
    old.edges.push({ ...old.edges[0], id: "lost", targetNodeId: "gone" });
    const read = readDiagram(old);
    expect(read?.nodes).toHaveLength(2);
    expect(read?.nodes[0].style.fill).toBe("#ffffff");
    expect(read?.edges.map((edge) => edge.routeType)).toEqual(["bezier"]);
    expect(readDiagram({ foo: 1 })).toBeNull();
  });
  it("keeps every old snapshot apart and updates in place", () => {
    const { diagram } = twoNodes();
    const entry = (id: string) => ({ id, diagram, createdAt: "2026-01-01", updatedAt: "2026-01-01" });
    const list = readList([entry("one"), entry("two"), null]);
    expect(list.map((item) => item.diagram.id)).toEqual([diagram.id, "two"]);
    const updated = putInList(list, { ...diagram, name: "New" });
    expect(updated.map((item) => item.diagram.name)).toEqual(["New", diagram.name]);
    expect(putInList(updated, updated[0].diagram)).toBe(updated);
  });
});

describe("export", () => {
  it("writes safe SVG", () => {
    const { diagram, a } = twoNodes();
    const { svg } = toSvg(updateNodes(diagram, [a], { text: '<b> & "x"', rotation: 30 }));
    expect(svg).toContain("&lt;b&gt; &amp;");
    expect(svg).toContain("rotate(30 ");
    expect(toSvg(diagram, true).svg).not.toContain("<rect");
  });
  it("makes a one-page PDF, with a picture for other scripts", async () => {
    const { diagram, a } = twoNodes();
    const blob = await toPdf(diagram, "a4", () => Promise.reject(new Error("not needed")));
    expect((await PDFDocument.load(await blob.arrayBuffer())).getPageCount()).toBe(1);
    await expect(
      toPdf(updateNodes(diagram, [a], { text: "日本" }), "fit", () => Promise.reject(new Error("asked"))),
    ).rejects.toThrow("asked");
  });
  it("reads colors and limits size", () => {
    expect(parseColor("#fff")).toEqual([255, 255, 255]);
    expect(parseColor("#10203040")).toEqual([16, 32, 48]);
    expect(pngSize(8000, 1000, 4).width).toBe(16000);
  });
});

describe("templates", () => {
  it.each(TEMPLATES)("$name is complete and its lines avoid shapes", ({ create }) => {
    const diagram = create();
    expect(readDiagram(JSON.parse(JSON.stringify(diagram)))).toEqual(diagram);
    for (const edge of diagram.edges) {
      const route = routeEdge(edge, diagram.nodes)!;
      // Every template line needs at most four corners.
      expect(route.d.match(/Q/g)?.length ?? 0).toBeLessThanOrEqual(4);
    }
  });
});

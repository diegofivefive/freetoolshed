"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { Download, FilePlus2, FolderOpen, Hand, Keyboard, Maximize2, MousePointer2, Redo2, Undo2, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { emptyDiagram } from "@/lib/flowchart/constants";
import {
  addNode,
  copyItems,
  editorReducer,
  findSpace,
  makeNode,
  moveNodes,
  openEditor,
  pasteItems,
  removeItems,
  type Clipping,
} from "@/lib/flowchart/editor";
import { contains, fitView, toWorld, zoomAt } from "@/lib/flowchart/geometry";
import { diagramBounds } from "@/lib/flowchart/scene";
import { fromJson, loadDraft, loadList, putInList, saveDraft, saveList } from "@/lib/flowchart/storage";
import type { FlowchartDiagram, NodeShapeType, RouteType, SavedDiagram, Viewport } from "@/lib/flowchart/types";
import { cn } from "@/lib/utils";
import { Canvas, type ChangeOptions } from "./canvas";
import { GUIDE_SECTIONS, SHORTCUTS } from "./content";
import { ExportDialog } from "./export-dialog";
import { LibraryDialog } from "./library-dialog";
import { PropertiesPanel } from "./properties-panel";
import { ShapePalette } from "./shape-palette";
import { TemplateCards } from "./template-cards";

const SAVE_DELAY = 400;

export function FlowchartMaker() {
  const [state, dispatch] = useReducer(editorReducer, null, () => openEditor(loadDraft() ?? emptyDiagram()));
  const { diagram, selection } = state;
  const [list, setList] = useState<SavedDiagram[]>(loadList);
  const [view, setView] = useState<Viewport>({ zoom: 1, panX: 0, panY: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hand, setHand] = useState(false);
  const [routeType, setRouteType] = useState<RouteType>("orthogonal");
  const [editing, setEditing] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"library" | "export" | "shortcuts" | null>(null);
  const [blank, setBlank] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const clipboard = useRef<{ clipping: Clipping; pasted: number } | null>(null);

  /* ---------- saving ---------- */

  const latest = useRef(diagram);
  const unsaved = useRef(false);
  useEffect(() => {
    if (latest.current === diagram) return;
    latest.current = diagram;
    unsaved.current = true;
    const timer = setTimeout(() => {
      unsaved.current = false;
      setSaveFailed(!saveDraft(diagram));
    }, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [diagram]);
  useEffect(() => {
    // Closing the tab or leaving the page right after a change must not lose it.
    const flush = () => {
      if (unsaved.current) saveDraft(latest.current);
      unsaved.current = false;
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const updateList = (next: SavedDiagram[]) => {
    setList(next);
    setSaveFailed(!saveList(next));
  };

  /** The current flowchart in the list, unless it is empty. */
  const listWithCurrent = () => (diagram.nodes.length > 0 ? putInList(list, diagram) : list);

  const openDiagram = (next: FlowchartDiagram) => {
    updateList(listWithCurrent());
    dispatch({ type: "open", diagram: next });
    setEditing(null);
    setProblem(null);
    setBlank(false);
    setView(fitView(diagramBounds(next), size));
  };

  const importFile = async (file: File) => {
    const found = fromJson(await file.text());
    if (found.length === 0) {
      setProblem(`${file.name} isn't a flowchart saved by this tool. Choose a JSON file made with Export or “Back up all”.`);
      return;
    }
    const next = [...found].reverse().reduce(putInList, listWithCurrent());
    updateList(next);
    dispatch({ type: "open", diagram: found[0] });
    setView(fitView(diagramBounds(found[0]), size));
    setProblem(null);
    if (found.length > 1) setDialog("library");
  };

  /* ---------- editing ---------- */

  const change = (next: FlowchartDiagram, options: ChangeOptions = {}) =>
    dispatch({ type: "change", diagram: next, at: performance.now(), ...options });

  const addShape = (shape: NodeShapeType, center = toWorld({ x: size.width / 2, y: size.height / 2 }, view), exact = false) => {
    const node = makeNode(diagram, shape, center);
    const placed = exact ? node : findSpace(diagram, node);
    change(addNode(diagram, placed), { select: [placed.id] });
    canvasRef.current?.focus({ preventScroll: true });
  };

  const dropShape = (shape: NodeShapeType, { clientX, clientY }: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !contains(rect, { x: clientX, y: clientY })) return;
    addShape(shape, toWorld({ x: clientX - rect.left, y: clientY - rect.top }, view), true);
  };

  const copy = () => {
    const clipping = copyItems(diagram, selection);
    if (clipping) clipboard.current = { clipping, pasted: 0 };
    return clipping;
  };
  const paste = () => {
    if (!clipboard.current) return;
    clipboard.current.pasted += 1;
    const offset = clipboard.current.pasted * 20;
    const result = pasteItems(diagram, clipboard.current.clipping, { x: offset, y: offset });
    change(result.diagram, { select: result.ids });
  };
  const duplicate = () => {
    const clipping = copyItems(diagram, selection);
    if (!clipping) return;
    const result = pasteItems(diagram, clipping, { x: 20, y: 20 });
    change(result.diagram, { select: result.ids });
  };
  const remove = () => change(removeItems(diagram, selection));
  const fit = () => setView(fitView(diagramBounds(diagram), size));
  const zoom = (factor: number) => setView(zoomAt(view, view.zoom * factor, { x: size.width / 2, y: size.height / 2 }));

  /* ---------- keyboard ---------- */

  const onKeyRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    onKeyRef.current = (event) => {
      if (dialog || editing || event.altKey || event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target !== document.body && !rootRef.current?.contains(target)) return;
      if (target?.closest("input, textarea, select, [role=listbox], [role=dialog]")) return;
      const onCanvas = target === document.body || target === canvasRef.current;
      const command = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const selected = selection.length > 0;

      const nudge = (x: number, y: number) => {
        const step = event.shiftKey ? 10 : 1;
        change(moveNodes(diagram, selection, { x: x * step, y: y * step }), { key: "nudge" });
      };
      const actions: Record<string, (() => void) | false> = command
        ? {
            z: () => dispatch({ type: event.shiftKey ? "redo" : "undo" }),
            y: () => dispatch({ type: "redo" }),
            a: () => dispatch({ type: "select", ids: [...diagram.nodes, ...diagram.edges].map((item) => item.id) }),
            c: selected && !window.getSelection()?.toString() && copy,
            x: selected && (() => copy() && remove()),
            v: clipboard.current !== null && paste,
            d: selected && duplicate,
            s: () => setDialog("export"),
          }
        : {
            delete: selected && remove,
            backspace: selected && remove,
            escape: () => {
              setHand(false);
              dispatch({ type: "select", ids: [] });
            },
            // Arrow keys and Enter keep their usual meaning on buttons and sliders.
            arrowleft: onCanvas && selected && (() => nudge(-1, 0)),
            arrowright: onCanvas && selected && (() => nudge(1, 0)),
            arrowup: onCanvas && selected && (() => nudge(0, -1)),
            arrowdown: onCanvas && selected && (() => nudge(0, 1)),
            enter: onCanvas && selection.length === 1 && (() => setEditing(selection[0])),
            f2: selection.length === 1 && (() => setEditing(selection[0])),
            "+": () => zoom(1.25),
            "=": () => zoom(1.25),
            "-": () => zoom(0.8),
            "0": fit,
            h: () => setHand(true),
            v: () => setHand(false),
            "?": () => setDialog("shortcuts"),
          };
      const action = Object.hasOwn(actions, key) && actions[key];
      if (!action) return;
      event.preventDefault();
      action();
    };
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => onKeyRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const empty = diagram.nodes.length === 0;

  return (
    <>
      <Workspace ref={rootRef}>
        <WorkspaceBar>
          <Input
            aria-label="Flowchart name"
            value={diagram.name}
            onChange={(event) => change({ ...diagram, name: event.target.value }, { key: "name" })}
            className="w-44 font-medium"
          />
          <Button variant="outline" size="icon" aria-label="Undo" title="Undo" disabled={state.undo.length === 0} onClick={() => dispatch({ type: "undo" })}>
            <Undo2 />
          </Button>
          <Button variant="outline" size="icon" aria-label="Redo" title="Redo" disabled={state.redo.length === 0} onClick={() => dispatch({ type: "redo" })}>
            <Redo2 />
          </Button>
          <span className="mr-auto" />
          <Button variant="ghost" onClick={() => openDiagram(emptyDiagram())} disabled={empty}>
            <FilePlus2 /> New
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              updateList(listWithCurrent());
              setDialog("library");
            }}
          >
            <FolderOpen /> Open
          </Button>
          <Button variant="ghost" onClick={() => importRef.current?.click()}>
            <Upload /> Import
          </Button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            aria-label="Flowchart file"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importFile(file);
            }}
          />
          <Button disabled={empty} onClick={() => setDialog("export")}>
            <Download /> Export
          </Button>
        </WorkspaceBar>

        {(problem || saveFailed) && (
          <div className="space-y-2 border-b border-border p-3">
            {problem && (
              <Notice
                tone="error"
                action={
                  <Button variant="outline" size="sm" onClick={() => setProblem(null)}>
                    Dismiss
                  </Button>
                }
              >
                {problem}
              </Notice>
            )}
            {saveFailed && (
              <Notice tone="error">
                Your changes aren&apos;t being saved, because this browser&apos;s storage is full or blocked. Export the flowchart as
                JSON to keep it, or delete old ones under Open.
              </Notice>
            )}
          </div>
        )}

        <div className="grid lg:h-[clamp(34rem,calc(100dvh-13rem),60rem)] lg:grid-cols-[11rem_minmax(0,1fr)_17rem]">
          <div className="min-w-0 border-b border-border lg:min-h-0 lg:border-r lg:border-b-0">
            <ShapePalette onAdd={(shape) => addShape(shape)} onDrop={dropShape} />
          </div>
          <div className="relative h-[65dvh] min-h-96 min-w-0 lg:h-auto">
            <Canvas
              diagram={diagram}
              selection={selection}
              view={view}
              hand={hand}
              routeType={routeType}
              editing={editing}
              canvasRef={canvasRef}
              onView={setView}
              onSize={(next) => {
                setSize(next);
                if (size.width === 0) setView(fitView(diagramBounds(diagram), next));
              }}
              onSelect={(ids) => dispatch({ type: "select", ids })}
              onPreview={(next) => dispatch({ type: "preview", diagram: next })}
              onChange={change}
              onEdit={setEditing}
            />

            {empty && !blank && (
              <div className="absolute inset-0 overflow-y-auto bg-background/80 p-4 sm:p-8">
                <div className="mx-auto max-w-2xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold">Start with a template or an empty canvas</h2>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setBlank(true);
                        canvasRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      Empty canvas
                    </Button>
                  </div>
                  <TemplateCards onPick={openDiagram} />
                </div>
              </div>
            )}
            {empty && blank && (
              <p className="pointer-events-none absolute inset-x-4 top-1/3 text-center text-sm text-muted-foreground">
                Click a shape to add it, or double-click here for a step.
              </p>
            )}

            <div className="absolute right-3 bottom-3 flex items-center rounded-lg border border-border bg-card p-0.5 shadow-sm" role="toolbar" aria-label="View">
              <ViewButton label="Select (V)" pressed={!hand} onClick={() => setHand(false)}>
                <MousePointer2 />
              </ViewButton>
              <ViewButton label="Move the canvas (H)" pressed={hand} onClick={() => setHand(true)}>
                <Hand />
              </ViewButton>
              <ViewButton label="Zoom out (-)" onClick={() => zoom(0.8)}>
                <ZoomOut />
              </ViewButton>
              <button
                type="button"
                title="Zoom to 100%"
                onClick={() => setView(zoomAt(view, 1, { x: size.width / 2, y: size.height / 2 }))}
                className="w-12 rounded text-center text-xs tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {Math.round(view.zoom * 100)}%
              </button>
              <ViewButton label="Zoom in (+)" onClick={() => zoom(1.25)}>
                <ZoomIn />
              </ViewButton>
              <ViewButton label="Show everything (0)" onClick={fit}>
                <Maximize2 />
              </ViewButton>
              <ViewButton label="Keyboard shortcuts (?)" onClick={() => setDialog("shortcuts")}>
                <Keyboard />
              </ViewButton>
            </div>
          </div>
          <div className="border-t border-border lg:min-h-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
            <PropertiesPanel
              diagram={diagram}
              selection={selection}
              routeType={routeType}
              onRouteType={setRouteType}
              onChange={(next, key) => change(next, { key })}
              onDuplicate={duplicate}
              onDelete={remove}
            />
          </div>
        </div>
      </Workspace>

      <LibraryDialog
        open={dialog === "library"}
        onOpenChange={(open) => setDialog(open ? "library" : null)}
        list={list}
        currentId={diagram.id}
        onList={updateList}
        onPick={openDiagram}
      />
      <ExportDialog open={dialog === "export"} onOpenChange={(open) => setDialog(open ? "export" : null)} diagram={diagram} />
      <Dialog open={dialog === "shortcuts"} onOpenChange={(open) => setDialog(open ? "shortcuts" : null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <div className="space-y-1.5 pr-8">
            <DialogTitle>Keyboard and mouse</DialogTitle>
            <DialogDescription>On a Mac, use ⌘ instead of Ctrl.</DialogDescription>
          </div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            {SHORTCUTS.map(([keys, action]) => (
              <div key={keys} className="contents">
                <dt>{action}</dt>
                <dd className="text-right">
                  <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-xs">{keys}</kbd>
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}

function ViewButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(pressed && "bg-brand/12 text-brand")}
    >
      {children}
    </Button>
  );
}

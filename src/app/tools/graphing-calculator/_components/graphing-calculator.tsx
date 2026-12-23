"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, SquareFunction } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { useActiveInput } from "@/hooks/use-active-input";
import { cn } from "@/lib/utils";
import { findKeyPoints, fitRange, MAX_KEY_POINTS, type KeyPoint } from "@/lib/graphing-calculator/analysis";
import { evaluateExpression } from "@/lib/graphing-calculator/engine";
import { pairLists } from "@/lib/graphing-calculator/regression";
import type { DrawnCurve } from "@/lib/graphing-calculator/render";
import { newRow, parseRow, rowLabel } from "@/lib/graphing-calculator/rows";
import { createDoc, loadDoc, saveDoc } from "@/lib/graphing-calculator/storage";
import {
  CURVE_COLORS,
  MAX_ROWS,
  type AngleMode,
  type CalcDoc,
  type CalcMode,
  type CanvasSize,
  type View,
} from "@/lib/graphing-calculator/types";
import { defaultView, formatExact, fromViewport, toViewport } from "@/lib/graphing-calculator/view";
import { DistributionPanel } from "./distribution-panel";
import { FunctionList } from "./function-list";
import { FunctionReference } from "./function-reference";
import { GraphView, KIND_LABEL } from "./graph-view";
import { Keypad } from "./keypad";
import type { KeyCommand } from "./keypad-keys";
import { MatrixPanel } from "./matrix-panel";
import { StatsPanel } from "./stats-panel";
import { TablePanel } from "./table-panel";
import { WindowDialog } from "./window-dialog";

const MODES: { value: CalcMode; label: string }[] = [
  { value: "graph", label: "Graph" },
  { value: "table", label: "Table" },
  { value: "stat", label: "Statistics" },
  { value: "matrix", label: "Matrix" },
  { value: "distribution", label: "Distributions" },
];

const GUIDE: ToolGuideSection[] = [
  {
    title: "What you can type",
    content:
      "Functions such as y = 2sin(x), inequalities such as y < x^2, circles and other equations in x and y, polar curves such as r = 2cos(3theta), points such as (2, 3), and parametric curves such as (cos(t), sin(t)). Other single letters become sliders. log is base 10 and ln is the natural log.",
  },
  {
    title: "Move around",
    content:
      "Drag to pan. Scroll or pinch to zoom, and double-click to zoom in. Hold Shift while scrolling to stretch only x, or Alt for only y. With the graph selected, use the arrow keys, + and -, and 0 to reset.",
  },
  {
    title: "Read values",
    content:
      "Point at a curve for its coordinates. Dots mark zeros, maximums, minimums and intersections. Turn on Trace and use the left and right arrow keys to walk along a curve, and up and down to change curves.",
  },
  {
    title: "Statistics to graph",
    content:
      "Put data in the lists on the Statistics tab, choose a regression, and send both the points and the fitted curve to the graph.",
  },
  {
    title: "TI-84 keypad",
    content:
      "The Keypad button shows keys in the TI-84 layout. They type into the last box you used. Programs, stored variables and Ans aren't included, so those keys are off.",
  },
];

const NO_SIZE: CanvasSize = { width: 0, height: 0 };

export function GraphingCalculator() {
  const [doc, setDoc] = useState<CalcDoc>(loadDoc);
  const [mode, setMode] = useState<CalcMode>("graph");
  const [keypad, setKeypad] = useState(false);
  const [reference, setReference] = useState(false);
  const [windowOpen, setWindowOpen] = useState(false);
  const [tracing, setTracing] = useState(false);
  const [size, setSize] = useState<CanvasSize>(NO_SIZE);
  const [focused, setFocused] = useState<KeyPoint | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { insert, backspace, clearInput, navigateInputs, activeRef } = useActiveInput(rootRef);

  useEffect(() => {
    const timer = setTimeout(() => saveDoc(doc), 300);
    return () => clearTimeout(timer);
  }, [doc]);

  const patch = useCallback((changes: Partial<CalcDoc>) => setDoc((current) => ({ ...current, ...changes })), []);

  const { rows, angle, sliders, tRange, lists, xList, yList, scatter } = doc;
  const parsed = useMemo(() => {
    const params = Object.fromEntries(Object.entries(sliders).map(([name, slider]) => [name, slider.value]));
    return rows.map((row) => parseRow(row.text, angle, params));
  }, [rows, angle, sliders]);
  const labels = parsed.map((row, i) => rowLabel(row.curve, i));
  const curves = useMemo<DrawnCurve[]>(
    () =>
      rows.flatMap((row, i) =>
        row.visible
          ? [{ id: row.id, label: rowLabel(parsed[i].curve, i), curve: parsed[i].curve, color: row.color }]
          : [],
      ),
    [rows, parsed],
  );
  const range = useMemo<[number, number]>(() => {
    const from = evaluateExpression(tRange[0]);
    const to = evaluateExpression(tRange[1]);
    return from < to && Number.isFinite(to - from) ? [from, to] : [0, angle === "degree" ? 360 : 2 * Math.PI];
  }, [tRange, angle]);
  const points = useMemo(
    () => (scatter ? pairLists(lists[xList], lists[yList]) : []),
    [scatter, lists, xList, yList],
  );

  const savedView = doc.view;
  const view = useMemo(() => savedView ?? defaultView(size), [savedView, size]);
  // Finding key points can lag a little behind panning and zooming.
  const settledView = useDeferredValue(view);
  const settledCurves = useDeferredValue(curves);
  const keyPoints = useMemo(
    () =>
      size.width === 0
        ? []
        : findKeyPoints(
            settledCurves.flatMap(({ id, curve }) => (curve.kind === "function" ? [{ id, f: curve.f }] : [])),
            toViewport(settledView, size),
          ),
    [settledCurves, settledView, size],
  );

  const changeView = useCallback(
    (update: (view: View) => View) => {
      setFocused(null);
      setDoc((current) => ({ ...current, view: update(current.view ?? defaultView(size)) }));
    },
    [size],
  );

  const setAngle = (next: AngleMode) => {
    const [from, to] = tRange;
    const wasDefault = from === "0" && (to === "2pi" || to === "360");
    patch({ angle: next, tRange: wasDefault ? ["0", next === "degree" ? "360" : "2pi"] : tRange });
  };

  /** Show all of the data points, or fit the height to the curves. */
  const fitView = (target = points, functions = curves) => {
    if (size.width === 0) return;
    const viewport = toViewport(view, size);
    if (target.length > 0) {
      const spread = (values: number[]): [number, number] => {
        const min = Math.min(...values);
        const max = Math.max(...values);
        const pad = (max - min) * 0.1 || 1;
        return [min - pad, max + pad];
      };
      const [xMin, xMax] = spread(target.map((point) => point.x));
      const [yMin, yMax] = spread(target.map((point) => point.y));
      changeView(() => fromViewport({ xMin, xMax, yMin, yMax }, size));
      return;
    }
    const height = fitRange(
      functions.flatMap(({ curve }) => (curve.kind === "function" ? [curve.f] : [])),
      viewport.xMin,
      viewport.xMax,
    );
    if (height) changeView(() => fromViewport({ ...viewport, yMin: height[0], yMax: height[1] }, size));
    else changeView(() => defaultView(size));
  };

  const showStatistics = (equation?: string) => {
    const known = rows.some((row) => row.text === equation);
    const kept = rows.filter((row) => row.text.trim());
    patch({
      scatter: true,
      rows: equation && !known && kept.length < MAX_ROWS ? [...kept, newRow(equation, kept)] : rows,
    });
    fitView(pairLists(lists[xList], lists[yList]));
    setMode("graph");
    rootRef.current?.scrollIntoView({ block: "start" });
  };

  const type = (text: string) => {
    // Without a field in use, type into the last function.
    if (!activeRef.current?.isConnected) {
      const inputs = rootRef.current?.querySelectorAll<HTMLInputElement>("input[data-row], input[type=text], input:not([type])");
      inputs?.[mode === "graph" ? inputs.length - 1 : 0]?.focus();
    }
    insert(text);
  };

  const runKey = (command: KeyCommand) => {
    const commands: Record<KeyCommand, () => void> = {
      graph: () => setMode("graph"),
      table: () => setMode("table"),
      stat: () => setMode("stat"),
      matrix: () => setMode("matrix"),
      distribution: () => setMode("distribution"),
      window: () => {
        setMode("graph");
        setWindowOpen(size.width > 0);
      },
      fit: () => {
        setMode("graph");
        fitView();
      },
      trace: () => {
        setMode("graph");
        setTracing(!tracing);
      },
      keyPoints: () => {
        setMode("graph");
        patch({ keyPoints: !doc.keyPoints });
      },
      functions: () => setReference(true),
      angle: () => setAngle(angle === "radian" ? "degree" : "radian"),
      clear: clearInput,
      delete: backspace,
      enter: () => {
        const input = activeRef.current;
        if (input?.isConnected && input.matches("[data-row], [data-cell]")) {
          input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        } else navigateInputs("down");
      },
      up: () => navigateInputs("up"),
      down: () => navigateInputs("down"),
      left: () => moveCursor(-1),
      right: () => moveCursor(1),
      second: () => {},
      alpha: () => {},
      close: () => setKeypad(false),
    };
    commands[command]();
  };

  const moveCursor = (step: number) => {
    const input = activeRef.current;
    if (!input?.isConnected) return;
    input.focus();
    const at = Math.max(0, Math.min(input.value.length, (input.selectionStart ?? 0) + step));
    input.setSelectionRange(at, at);
  };

  const listed =
    keyPoints.length > MAX_KEY_POINTS
      ? []
      : [...keyPoints].sort((a, b) => Number(b.kind === "intersection") - Number(a.kind === "intersection"));

  const keyPointList = (className: string) =>
    doc.keyPoints && listed.length > 0 && (
                <div className={cn("border-t border-border pt-4", className)}>
                  <h2 className="text-sm font-semibold">Key points in view</h2>
                  <ul className="mt-2 -mx-2 text-sm">
                    {listed.map((point) => {
                      const color = curves.find((drawn) => drawn.id === point.rows[0])?.color ?? 0;
                      const names = point.rows.map((id) => curves.find((drawn) => drawn.id === id)?.label).join(", ");
                      return (
                        <li key={`${point.kind}-${point.rows.join()}-${point.x}`}>
                          <button
                            type="button"
                            aria-pressed={focused === point}
                            onClick={() => setFocused(focused === point ? null : point)}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-accent"
                          >
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  point.kind === "intersection" ? "var(--muted-foreground)" : `var(${CURVE_COLORS[color].token})`,
                              }}
                            />
                            <span className="text-muted-foreground">
                              {KIND_LABEL[point.kind]} {names}
                            </span>
                            <span className="ml-auto font-medium tabular-nums">
                              ({formatExact(point.x)}, {formatExact(point.y)})
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );

  return (
    <>
      <Workspace ref={rootRef} className="scroll-mt-20">
        <WorkspaceBar>
          <Segmented label="Calculator section" value={mode} onValueChange={setMode} options={MODES} />
          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            <Segmented
              label="Angle unit"
              value={angle}
              onValueChange={setAngle}
              options={[
                { value: "radian", label: "Radians" },
                { value: "degree", label: "Degrees" },
              ]}
            />
            <Button variant="outline" onClick={() => setReference(true)}>
              <SquareFunction /> Functions
            </Button>
            <Button variant={keypad ? "secondary" : "outline"} aria-pressed={keypad} onClick={() => setKeypad(!keypad)}>
              <Keyboard /> Keypad
            </Button>
            <ConfirmButton
              variant="ghost"
              title="Clear the calculator?"
              description="This removes your functions, lists and matrices."
              confirmLabel="Clear everything"
              onConfirm={() => {
                setDoc({ ...createDoc(), rows: [newRow("", [])], angle });
                setTracing(false);
                setFocused(null);
              }}
            >
              Clear
            </ConfirmButton>
          </div>
        </WorkspaceBar>

        {mode === "graph" ? (
          <div className="grid lg:grid-cols-[23rem_minmax(0,1fr)]">
            <div className="space-y-5 border-b border-border p-3 sm:p-4 lg:max-h-[41.5rem] lg:overflow-y-auto lg:border-r lg:border-b-0">
              <FunctionList
                rows={rows}
                parsed={parsed}
                labels={labels}
                sliders={sliders}
                onRowsChange={(next) => patch({ rows: next })}
                onSlidersChange={(next) => patch({ sliders: next })}
              />
              {scatter && points.length > 0 && (
                <div className="flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
                  <span>
                    {points.length} data points from {xList} and {yList}
                  </span>
                  <Button variant="outline" size="sm" onClick={() => patch({ scatter: false })}>
                    Hide points
                  </Button>
                </div>
              )}
              {keypad && <Keypad onInsert={type} onCommand={runKey} />}
              {keyPointList("hidden lg:block")}
            </div>
            <GraphView
              curves={curves}
              view={view}
              size={size}
              onSizeChange={setSize}
              onViewChange={changeView}
              onHome={() => {
                setFocused(null);
                patch({ view: null });
              }}
              onFit={() => fitView()}
              onOpenWindow={() => setWindowOpen(true)}
              tRange={range}
              angle={angle}
              piAxis={doc.piAxis}
              scatter={points}
              keyPoints={keyPoints}
              showKeyPoints={doc.keyPoints}
              onShowKeyPoints={(keyPointsOn) => patch({ keyPoints: keyPointsOn })}
              tracing={tracing}
              onTracing={setTracing}
              focused={focused}
            />
            {keyPointList("p-4 lg:hidden")}
          </div>
        ) : (
          <div className={cn(keypad && "grid lg:grid-cols-[minmax(0,1fr)_23rem]")}>
            <div className="min-w-0 p-4 sm:p-5">
              {mode === "table" && (
                <TablePanel curves={curves} angle={angle} table={doc.table} onTableChange={(table) => patch({ table })} />
              )}
              {mode === "stat" && <StatsPanel doc={doc} onChange={patch} onGraph={showStatistics} />}
              {mode === "matrix" && (
                <MatrixPanel matrices={doc.matrices} onChange={(matrices) => patch({ matrices })} />
              )}
              {mode === "distribution" && <DistributionPanel />}
            </div>
            {keypad && (
              <div className="border-t border-border p-4 lg:border-t-0 lg:border-l">
                <Keypad onInsert={type} onCommand={runKey} />
              </div>
            )}
          </div>
        )}
      </Workspace>

      {windowOpen && (
        <WindowDialog
          viewport={toViewport(view, size)}
          tRange={tRange}
          piAxis={doc.piAxis}
          onClose={() => setWindowOpen(false)}
          onApply={(settings) => {
            patch({ view: fromViewport(settings.viewport, size), tRange: settings.tRange, piAxis: settings.piAxis });
            setWindowOpen(false);
          }}
        />
      )}
      <FunctionReference
        open={reference}
        onOpenChange={setReference}
        onPick={(text) => {
          setReference(false);
          // Wait for the dialog to give focus back first.
          setTimeout(() => type(text), 150);
        }}
      />
      <ToolGuide sections={GUIDE} />
    </>
  );
}

"use client";

import { ChartLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { Field, Notice } from "@/components/shared/workspace";
import { fit, pairLists, readCells, REGRESSIONS, type Fit } from "@/lib/graphing-calculator/regression";
import { fiveNumberSummary, mean, mode, standardDeviation, sum, sumOfSquares } from "@/lib/graphing-calculator/stats";
import { LIST_NAMES, type CalcDoc, type ListName, type Point, type RegressionType } from "@/lib/graphing-calculator/types";
import { formatExact } from "@/lib/graphing-calculator/view";

const LIST_ITEMS = LIST_NAMES.map((name) => ({ value: name, label: name }));
const REGRESSION_ITEMS = (Object.keys(REGRESSIONS) as RegressionType[]).map((value) => ({
  value,
  label: `${REGRESSIONS[value].name}: ${REGRESSIONS[value].form}`,
}));
const MAX_CELLS = 999;

interface StatsPanelProps {
  doc: CalcDoc;
  onChange: (changes: Partial<CalcDoc>) => void;
  /** Draw the points, and the fitted curve when there is one. */
  onGraph: (equation?: string) => void;
}

export function StatsPanel({ doc, onChange, onGraph }: StatsPanelProps) {
  const { lists, xList, yList, regression } = doc;
  const longest = Math.max(...LIST_NAMES.map((name) => lists[name].length));
  const rowCount = Math.min(MAX_CELLS, Math.max(8, longest + 1));
  const hasData = longest > 0;

  const setCells = (startList: number, startRow: number, block: string[][]) => {
    const next = { ...lists };
    block.forEach((line, i) =>
      line.forEach((text, j) => {
        const name = LIST_NAMES[startList + j];
        const row = startRow + i;
        if (!name || row >= MAX_CELLS) return;
        const cells = next[name] === lists[name] ? [...lists[name]] : next[name];
        while (cells.length <= row) cells.push("");
        cells[row] = text;
        next[name] = cells;
      }),
    );
    for (const name of LIST_NAMES) {
      if (next[name] === lists[name]) continue;
      let end = next[name].length;
      while (end > 0 && !next[name][end - 1].trim()) end--;
      next[name] = next[name].slice(0, end);
    }
    onChange({ lists: next });
  };

  const points = pairLists(lists[xList], lists[yList]);
  const values = readCells(lists[xList]).filter(Number.isFinite);
  let result: Fit | null = null;
  let problem = "";
  if (points.length > 0) {
    try {
      result = fit(regression, points);
    } catch (error) {
      problem = error instanceof Error ? error.message : "This model can't be fitted to the data.";
    }
  }

  const listSelect = (id: string, value: ListName, apply: (name: ListName) => void) => (
    <Select items={LIST_ITEMS} value={value} onValueChange={(next) => next && apply(next as ListName)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LIST_ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Lists</h2>
          <ConfirmButton
            variant="ghost"
            size="sm"
            title="Clear all six lists?"
            description="The numbers in L1 to L6 will be removed."
            confirmLabel="Clear lists"
            when={hasData}
            disabled={!hasData}
            onConfirm={() =>
              onChange({ lists: Object.fromEntries(LIST_NAMES.map((name) => [name, []])) as unknown as CalcDoc["lists"] })
            }
          >
            Clear lists
          </ConfirmButton>
        </div>
        <div className="max-h-[30rem] overflow-auto rounded-lg border border-border">
          <table className="w-full min-w-[30rem] text-sm">
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                <th scope="col" className="w-9 px-2 py-1.5 text-right font-normal text-muted-foreground">
                  <span className="sr-only">Row</span>
                </th>
                {LIST_NAMES.map((name) => (
                  <th key={name} scope="col" className="px-2 py-1.5 text-left font-semibold">
                    {name}
                    {name === xList && <span className="ml-1 font-normal text-muted-foreground">x</span>}
                    {name === yList && <span className="ml-1 font-normal text-muted-foreground">y</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rowCount }, (_, row) => (
                <tr key={row} className="border-t border-border">
                  <th scope="row" className="px-2 text-right font-normal text-muted-foreground tabular-nums">
                    {row + 1}
                  </th>
                  {LIST_NAMES.map((name, column) => {
                    const text = lists[name][row] ?? "";
                    return (
                      <td key={name} className="border-l border-border p-0">
                        <input
                          value={text}
                          data-cell={`${row}-${column}`}
                          aria-label={`${name} row ${row + 1}`}
                          aria-invalid={text.trim() !== "" && !Number.isFinite(readCells([text])[0])}
                          onChange={(event) => setCells(column, row, [[event.target.value]])}
                          onPaste={(event) => {
                            const pasted = event.clipboardData.getData("text").trim();
                            if (!/[\n\t]/.test(pasted)) return;
                            event.preventDefault();
                            setCells(column, row, pasted.split(/\r?\n/).map((line) => line.split("\t").map((cell) => cell.trim())));
                          }}
                          onKeyDown={(event) => {
                            const move = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[event.key];
                            if (!move) return;
                            event.preventDefault();
                            event.currentTarget
                              .closest("table")
                              ?.querySelector<HTMLInputElement>(`[data-cell="${row + move}-${column}"]`)
                              ?.focus();
                          }}
                          inputMode="decimal"
                          autoComplete="off"
                          className="h-8 w-full bg-transparent px-2 font-mono outline-none focus:bg-brand/10 focus:ring-2 focus:ring-ring focus:ring-inset aria-invalid:text-pink-600 dark:aria-invalid:text-pink-400"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Paste columns straight from a spreadsheet. Fractions and expressions such as 2/3 work too.
        </p>
      </div>

      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="x values" htmlFor="stat-x">
            {listSelect("stat-x", xList, (name) => onChange({ xList: name }))}
          </Field>
          <Field label="y values" htmlFor="stat-y">
            {listSelect("stat-y", yList, (name) => onChange({ yList: name }))}
          </Field>
        </div>

        {values.length === 0 ? (
          <Notice
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCells(LIST_NAMES.indexOf("L1"), 0, [["1", "2.1"], ["2", "3.9"], ["3", "6.2"], ["4", "7.8"], ["5", "10.1"]])
                }
              >
                Use sample data
              </Button>
            }
          >
            Type numbers in {xList} to see its statistics. Add {yList} for a regression.
          </Notice>
        ) : (
          <Summary name={xList} values={values} />
        )}

        {points.length > 0 && (
          <section className="space-y-3 border-t border-border pt-4">
            <Field label="Regression" htmlFor="stat-regression">
              <Select
                items={REGRESSION_ITEMS}
                value={regression}
                onValueChange={(next) => next && onChange({ regression: next as RegressionType })}
              >
                <SelectTrigger id="stat-regression" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REGRESSION_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {problem && <Notice tone="warning">{problem}</Notice>}
            {result && (
              <>
                <p className="font-mono text-base font-medium break-words">{result.equation}</p>
                <NumberList
                  items={[
                    ...result.coefficients.map(({ name, value }) => [name, value] as [string, number]),
                    ...(result.r === undefined ? [] : [["r", result.r] as [string, number]]),
                    ["r²", result.r2],
                  ]}
                />
              </>
            )}
            <ScatterPlot points={points} predict={result?.predict} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => onGraph(result?.equation)}>
                <ChartLine /> {result ? "Show points and fit on graph" : "Show points on graph"}
              </Button>
              {result && <CopyButton text={result.equation} label="Copy equation" />}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function NumberList({ items }: { items: [string, number | string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2 border-b border-border/60 pb-1">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">{typeof value === "number" ? formatExact(value) : value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Summary({ name, values }: { name: string; values: number[] }) {
  const five = fiveNumberSummary(values);
  const modes = mode(values);
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">One-variable statistics for {name}</h2>
      <NumberList
        items={[
          ["n", values.length],
          ["Mean", mean(values)],
          ["Sum", sum(values)],
          ["Sum of x²", sumOfSquares(values)],
          ["Sample SD", values.length > 1 ? standardDeviation(values) : "none"],
          ["Population SD", standardDeviation(values, true)],
          ["Minimum", five.min],
          ["Q1", five.q1],
          ["Median", five.median],
          ["Q3", five.q3],
          ["Maximum", five.max],
          ["Mode", modes.length === 0 || modes.length === values.length || modes.length > 3 ? "none" : modes.map(formatExact).join(", ")],
        ]}
      />
    </section>
  );
}

function ScatterPlot({ points, predict }: { points: Point[]; predict?: (x: number) => number }) {
  const width = 480;
  const height = 220;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const padded = (list: number[]): [number, number] => {
    const min = Math.min(...list);
    const max = Math.max(...list);
    const pad = (max - min) * 0.08 || 1;
    return [min - pad, max + pad];
  };
  const [x0, x1] = padded(xs);
  const [y0, y1] = padded(ys);
  const px = (x: number) => ((x - x0) / (x1 - x0)) * width;
  const py = (y: number) => height - ((y - y0) / (y1 - y0)) * height;
  const line = predict
    ? Array.from({ length: 101 }, (_, i) => x0 + ((x1 - x0) * i) / 100)
        .map((x) => ({ x, y: predict(x) }))
        .filter((point) => Number.isFinite(point.y))
    : [];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full rounded-lg border border-border bg-background"
      role="img"
      aria-label={`Scatter plot of ${points.length} points${predict ? " with the fitted curve" : ""}`}
    >
      {line.length > 1 && (
        <polyline
          points={line.map((point) => `${px(point.x).toFixed(1)},${py(point.y).toFixed(1)}`).join(" ")}
          fill="none"
          stroke="var(--chart-1)"
          strokeWidth={2.5}
        />
      )}
      {points.map((point, i) => (
        <circle key={i} cx={px(point.x)} cy={py(point.y)} r={4.5} fill="var(--muted-foreground)" stroke="var(--background)" strokeWidth={1.5} />
      ))}
    </svg>
  );
}

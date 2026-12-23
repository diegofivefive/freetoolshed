"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Notice } from "@/components/shared/workspace";
import { downloadText } from "@/lib/download";
import { evaluateExpression } from "@/lib/graphing-calculator/engine";
import type { DrawnCurve } from "@/lib/graphing-calculator/render";
import { CURVE_COLORS, type AngleMode } from "@/lib/graphing-calculator/types";
import { formatExact } from "@/lib/graphing-calculator/view";

const PAGE = 25;

interface TablePanelProps {
  curves: DrawnCurve[];
  angle: AngleMode;
  table: { start: string; step: string };
  onTableChange: (table: { start: string; step: string }) => void;
}

export function TablePanel({ curves, angle, table, onTableChange }: TablePanelProps) {
  const [count, setCount] = useState(PAGE);
  const [single, setSingle] = useState("");
  const functions = curves.flatMap((drawn) => (drawn.curve.kind === "function" ? [{ ...drawn, f: drawn.curve.f }] : []));
  const start = evaluateExpression(table.start, {}, angle);
  const step = evaluateExpression(table.step, {}, angle);
  const valid = Number.isFinite(start) && Number.isFinite(step) && step !== 0;
  const singleX = evaluateExpression(single, {}, angle);
  // Rounding hides sums such as 0.1 + 0.2.
  const xs = valid ? Array.from({ length: count }, (_, i) => Number((start + i * step).toPrecision(12))) : [];

  const csv = () => {
    const head = ["x", ...functions.map((fn) => fn.label)].join(",");
    const lines = xs.map((x) => [x, ...functions.map((fn) => fn.f(x))].map((v) => (Number.isFinite(v) ? v : "")).join(","));
    downloadText([head, ...lines].join("\r\n"), "table.csv", "text/csv");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Start at x" htmlFor="table-start" className="w-28">
          <Input
            id="table-start"
            value={table.start}
            aria-invalid={!Number.isFinite(start)}
            onChange={(event) => onTableChange({ ...table, start: event.target.value })}
            className="font-mono"
          />
        </Field>
        <Field label="Step" htmlFor="table-step" className="w-28">
          <Input
            id="table-step"
            value={table.step}
            aria-invalid={!Number.isFinite(step) || step === 0}
            onChange={(event) => onTableChange({ ...table, step: event.target.value })}
            className="font-mono"
          />
        </Field>
        <Field label="Look up one x" htmlFor="table-single" className="w-36">
          <Input
            id="table-single"
            value={single}
            placeholder="2pi/3"
            onChange={(event) => setSingle(event.target.value)}
            className="font-mono"
          />
        </Field>
        <Button variant="outline" className="ml-auto" disabled={xs.length === 0 || functions.length === 0} onClick={csv}>
          <Download /> Save CSV
        </Button>
      </div>
      {!valid && <Notice tone="error">Enter a number for the start, and a step that isn&apos;t 0.</Notice>}
      {functions.length === 0 ? (
        <Notice>Add a function of x on the Graph tab, such as y = x^2, and its values appear here.</Notice>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-right">
                  <th scope="col" className="px-3 py-2 font-semibold">x</th>
                  {functions.map((fn) => (
                    <th key={fn.id} scope="col" className="px-3 py-2 font-semibold">
                      <span
                        className="mr-1.5 inline-block size-2.5 rounded-full"
                        style={{ backgroundColor: `var(${CURVE_COLORS[fn.color].token})` }}
                      />
                      {fn.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {single.trim() && (
                  <tr className="border-b border-border bg-brand/8 text-right font-medium">
                    <th scope="row" className="px-3 py-1.5 font-medium">{formatExact(singleX)}</th>
                    {functions.map((fn) => (
                      <td key={fn.id} className="px-3 py-1.5">{formatExact(fn.f(singleX))}</td>
                    ))}
                  </tr>
                )}
                {xs.map((x, i) => (
                  <tr key={i} className="border-b border-border text-right last:border-b-0">
                    <th scope="row" className="px-3 py-1.5 font-normal text-muted-foreground">{formatExact(x)}</th>
                    {functions.map((fn) => (
                      <td key={fn.id} className="px-3 py-1.5">{formatExact(fn.f(x))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {valid && (
            <Button variant="outline" onClick={() => setCount(count + PAGE)} disabled={count >= 1000}>
              Show {PAGE} more rows
            </Button>
          )}
        </>
      )}
    </div>
  );
}

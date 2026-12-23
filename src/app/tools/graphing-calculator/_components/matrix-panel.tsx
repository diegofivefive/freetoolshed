"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";
import { Notice, Stat } from "@/components/shared/workspace";
import { evaluateExpression } from "@/lib/graphing-calculator/engine";
import {
  determinant,
  inverse,
  matrixAdd,
  matrixMultiply,
  matrixSubtract,
  rref,
  scalarMultiply,
  transpose,
} from "@/lib/graphing-calculator/matrix";
import { MATRIX_NAMES, MAX_MATRIX_SIZE, type Matrix, type MatrixName } from "@/lib/graphing-calculator/types";
import { formatExact } from "@/lib/graphing-calculator/view";

type Cells = string[][];
type Operation = "multiply" | "add" | "subtract" | "scalar" | "determinant" | "inverse" | "transpose" | "rref";

const MATRIX_ITEMS = MATRIX_NAMES.map((name) => ({ value: name, label: `Matrix ${name}` }));

interface MatrixPanelProps {
  matrices: Record<MatrixName, Cells>;
  onChange: (matrices: Record<MatrixName, Cells>) => void;
}

const sizeOf = (cells: Cells | Matrix) => `${cells.length} × ${cells[0].length}`;

export function MatrixPanel({ matrices, onChange }: MatrixPanelProps) {
  const [first, setFirst] = useState<MatrixName>("A");
  const [second, setSecond] = useState<MatrixName>("B");
  const [operation, setOperation] = useState<Operation>("multiply");
  const [scalar, setScalar] = useState("2");
  const [target, setTarget] = useState<MatrixName>("C");
  const [stored, setStored] = useState("");
  const needsTwo = operation === "multiply" || operation === "add" || operation === "subtract";

  const operations: { value: Operation; label: string }[] = [
    { value: "multiply", label: `${first} × ${second}` },
    { value: "add", label: `${first} + ${second}` },
    { value: "subtract", label: `${first} − ${second}` },
    { value: "scalar", label: `k × ${first}` },
    { value: "determinant", label: `det ${first}` },
    { value: "inverse", label: `Inverse of ${first}` },
    { value: "transpose", label: `Transpose of ${first}` },
    { value: "rref", label: `rref ${first}` },
  ];

  const compute = (): Matrix | number | { error: string } => {
    const read = (name: MatrixName) => matrices[name].map((row) => row.map((text) => (text.trim() ? evaluateExpression(text) : 0)));
    const a = read(first);
    const b = needsTwo ? read(second) : a;
    for (const [name, matrix] of [[first, a], [second, b]] as const) {
      if (matrix.some((row) => row.some((value) => !Number.isFinite(value)))) {
        return { error: `Matrix ${name} has a cell that isn't a number.` };
      }
    }
    const square = a.length === a[0].length;
    const sameSize = a.length === b.length && a[0].length === b[0].length;
    if (operation === "multiply" && a[0].length !== b.length) {
      return { error: `To multiply, the columns of ${first} (${a[0].length}) have to match the rows of ${second} (${b.length}).` };
    }
    if ((operation === "add" || operation === "subtract") && !sameSize) {
      return { error: `${first} is ${sizeOf(a)} and ${second} is ${sizeOf(b)}. They have to be the same size.` };
    }
    if ((operation === "determinant" || operation === "inverse") && !square) {
      return { error: `${first} is ${sizeOf(a)}. This needs a square matrix, with as many rows as columns.` };
    }
    switch (operation) {
      case "multiply":
        return matrixMultiply(a, b);
      case "add":
        return matrixAdd(a, b);
      case "subtract":
        return matrixSubtract(a, b);
      case "scalar": {
        const k = evaluateExpression(scalar);
        return Number.isFinite(k) ? scalarMultiply(a, k) : { error: "Enter a number for k." };
      }
      case "determinant":
        return determinant(a);
      case "inverse":
        return determinant(a) === 0 ? { error: `${first} has no inverse, because its determinant is 0.` } : inverse(a);
      case "transpose":
        return transpose(a);
      case "rref":
        return rref(a);
    }
  };
  const result = compute();

  const editor = (name: MatrixName, setName: (name: MatrixName) => void, label: string) => (
    <MatrixEditor
      label={label}
      name={name}
      onNameChange={setName}
      cells={matrices[name]}
      onCellsChange={(cells) => onChange({ ...matrices, [name]: cells })}
    />
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Operation">
        {operations.map((item) => (
          <Button
            key={item.value}
            size="sm"
            variant={operation === item.value ? "default" : "outline"}
            aria-pressed={operation === item.value}
            onClick={() => {
              setOperation(item.value);
              setStored("");
            }}
          >
            {item.label}
          </Button>
        ))}
        {operation === "scalar" && (
          <label className="ml-2 flex items-center gap-2 text-sm font-medium">
            k
            <Input value={scalar} onChange={(event) => setScalar(event.target.value)} className="w-24 font-mono" />
          </label>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {editor(first, setFirst, "First matrix")}
        {needsTwo && editor(second, setSecond, "Second matrix")}
      </div>

      <section className="space-y-3 border-t border-border pt-5" aria-live="polite">
        <h2 className="text-base font-semibold">Result</h2>
        {typeof result === "number" ? (
          <Stat emphasis label={`Determinant of ${first}`} value={formatExact(result)} />
        ) : "error" in result ? (
          <Notice tone="error">{result.error}</Notice>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="border-x-2 border-foreground/70 text-sm tabular-nums">
                <tbody>
                  {result.map((row, i) => (
                    <tr key={i}>
                      {row.map((value, j) => (
                        <td key={j} className="px-3.5 py-1.5 text-right font-mono">
                          {formatExact(value)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={result.map((row) => row.join("\t")).join("\n")} label="Copy for a spreadsheet" />
              <Button
                variant="outline"
                onClick={() => {
                  onChange({ ...matrices, [target]: result.map((row) => row.map(String)) });
                  setStored(`Stored in matrix ${target}.`);
                }}
              >
                Store in
              </Button>
              <MatrixSelect label="Matrix to store in" value={target} onChange={setTarget} />
              <span className="text-sm text-muted-foreground">{stored}</span>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function MatrixSelect({ label, value, onChange }: { label: string; value: MatrixName; onChange: (name: MatrixName) => void }) {
  return (
    <Select items={MATRIX_ITEMS} value={value} onValueChange={(next) => next && onChange(next as MatrixName)}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MATRIX_ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const SIZE_ITEMS = Array.from({ length: MAX_MATRIX_SIZE }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));

function MatrixEditor({
  label,
  name,
  onNameChange,
  cells,
  onCellsChange,
}: {
  label: string;
  name: MatrixName;
  onNameChange: (name: MatrixName) => void;
  cells: Cells;
  onCellsChange: (cells: Cells) => void;
}) {
  const rows = cells.length;
  const columns = cells[0].length;
  const resize = (nextRows: number, nextColumns: number, source = cells) =>
    Array.from({ length: nextRows }, (_, i) => Array.from({ length: nextColumns }, (_, j) => source[i]?.[j] ?? "0"));

  const sizeSelect = (axis: string, value: number, apply: (size: number) => void) => (
    <Select items={SIZE_ITEMS} value={String(value)} onValueChange={(next) => next && apply(Number(next))}>
      <SelectTrigger aria-label={`${axis} in matrix ${name}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SIZE_ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <MatrixSelect label={label} value={name} onChange={onNameChange} />
        <span className="ml-1 text-sm text-muted-foreground">Rows</span>
        {sizeSelect("Rows", rows, (size) => onCellsChange(resize(size, columns)))}
        <span className="text-sm text-muted-foreground">Columns</span>
        {sizeSelect("Columns", columns, (size) => onCellsChange(resize(rows, size)))}
      </div>
      <div className="overflow-x-auto p-1">
        <div className="grid w-fit gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, 4.25rem)` }}>
          {cells.map((row, i) =>
            row.map((text, j) => (
              <Input
                key={`${i}-${j}`}
                value={text}
                aria-label={`${name} row ${i + 1} column ${j + 1}`}
                aria-invalid={text.trim() !== "" && !Number.isFinite(evaluateExpression(text))}
                onFocus={(event) => event.target.select()}
                onChange={(event) =>
                  onCellsChange(cells.map((line, r) => (r === i ? line.map((old, c) => (c === j ? event.target.value : old)) : line)))
                }
                onPaste={(event) => {
                  const pasted = event.clipboardData.getData("text").trim();
                  if (!/[\n\t]/.test(pasted)) return;
                  event.preventDefault();
                  const block = pasted.split(/\r?\n/).map((line) => line.split("\t").map((cell) => cell.trim()));
                  const width = Math.max(...block.map((line) => line.length));
                  const next = resize(
                    Math.min(MAX_MATRIX_SIZE, Math.max(rows, i + block.length)),
                    Math.min(MAX_MATRIX_SIZE, Math.max(columns, j + width)),
                  );
                  block.forEach((line, r) =>
                    line.forEach((cell, c) => {
                      if (next[i + r]?.[j + c] !== undefined) next[i + r][j + c] = cell;
                    }),
                  );
                  onCellsChange(next);
                }}
                autoComplete="off"
                className="h-9 px-2 text-center font-mono"
              />
            )),
          )}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useRef } from "react";
import { Eye, EyeOff, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { newRow, type ParsedRow } from "@/lib/graphing-calculator/rows";
import { CURVE_COLORS, MAX_ROWS, type GraphRow, type Slider } from "@/lib/graphing-calculator/types";
import { formatExact } from "@/lib/graphing-calculator/view";

const EXAMPLES: { label: string; rows: string[] }[] = [
  { label: "Parabola and line", rows: ["y = x^2 - 4", "y = x + 2"] },
  { label: "Sine wave with sliders", rows: ["y = a*sin(b*x + c)"] },
  { label: "Circle and ellipse", rows: ["x^2 + y^2 = 25", "x^2/64 + y^2/9 = 1"] },
  { label: "Inequalities", rows: ["y < 4 - x^2/4", "y >= x/2"] },
  { label: "Polar rose", rows: ["r = 6cos(3theta)"] },
  { label: "Parametric curve", rows: ["(6sin(3t), 6sin(4t))"] },
  { label: "Piecewise function", rows: ["y = x < 0 ? -x : x^2/4"] },
];

const DEFAULT_SLIDER: Slider = { value: 1, min: -10, max: 10 };

interface FunctionListProps {
  rows: GraphRow[];
  parsed: ParsedRow[];
  labels: string[];
  sliders: Record<string, Slider>;
  onRowsChange: (rows: GraphRow[]) => void;
  onSlidersChange: (sliders: Record<string, Slider>) => void;
}

export function FunctionList({ rows, parsed, labels, sliders, onRowsChange, onSlidersChange }: FunctionListProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const full = rows.length >= MAX_ROWS;
  const letters = [...new Set(parsed.flatMap((row) => row.sliders))].sort();

  const update = (id: string, changes: Partial<GraphRow>) =>
    onRowsChange(rows.map((row) => (row.id === id ? { ...row, ...changes } : row)));

  const focusRow = (index: number) =>
    requestAnimationFrame(() => {
      listRef.current?.querySelectorAll<HTMLInputElement>("input[data-row]")[index]?.focus();
    });

  const addRow = (after = rows.length - 1) => {
    if (full) return;
    onRowsChange([...rows.slice(0, after + 1), newRow("", rows), ...rows.slice(after + 1)]);
    focusRow(after + 1);
  };

  const removeRow = (index: number) => {
    onRowsChange(rows.filter((_, i) => i !== index));
    focusRow(Math.max(0, index - 1));
  };

  const addExample = (texts: string[]) => {
    const next = rows.filter((row) => row.text.trim());
    for (const text of texts) if (next.length < MAX_ROWS) next.push(newRow(text, next));
    onRowsChange(next);
  };

  return (
    <div className="space-y-4">
      <ol ref={listRef} className="space-y-2" aria-label="Functions">
        {rows.map((row, index) => {
          const { curve } = parsed[index];
          const color = `var(${CURVE_COLORS[row.color].token})`;
          const messageId = `row-message-${row.id}`;
          const isError = curve.kind === "error";
          return (
            <li key={row.id}>
              <div className="flex items-center gap-1">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Color of ${labels[index]}: ${CURVE_COLORS[row.color].name}`}
                      />
                    }
                  >
                    <span
                      className={cn("size-4 rounded-full border-2", !row.visible && "opacity-40")}
                      style={{ borderColor: color, backgroundColor: row.visible ? color : "transparent" }}
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {CURVE_COLORS.map((option, i) => (
                      <DropdownMenuItem key={option.token} onClick={() => update(row.id, { color: i })}>
                        <span className="size-3.5 rounded-full" style={{ backgroundColor: `var(${option.token})` }} />
                        {option.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Input
                  data-row
                  value={row.text}
                  onChange={(event) => update(row.id, { text: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addRow(index);
                    } else if (event.key === "Backspace" && !row.text && rows.length > 1) {
                      event.preventDefault();
                      removeRow(index);
                    } else if (event.key === "ArrowUp" && index > 0) {
                      event.preventDefault();
                      focusRow(index - 1);
                    } else if (event.key === "ArrowDown" && index < rows.length - 1) {
                      event.preventDefault();
                      focusRow(index + 1);
                    }
                  }}
                  aria-label={`Expression ${labels[index]}`}
                  aria-invalid={isError}
                  aria-describedby={messageId}
                  placeholder="y = 2x + 1"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  className="h-9 min-w-0 flex-1 font-mono"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={row.visible ? `Hide ${labels[index]}` : `Show ${labels[index]}`}
                  onClick={() => update(row.id, { visible: !row.visible })}
                >
                  {row.visible ? <Eye /> : <EyeOff className="text-muted-foreground" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${labels[index]}`}
                  onClick={() => removeRow(index)}
                >
                  <X />
                </Button>
              </div>
              <p
                id={messageId}
                className={cn("pl-9 text-sm", isError ? "text-pink-600 dark:text-pink-400" : "text-muted-foreground")}
              >
                {isError && curve.message}
                {curve.kind === "value" && `= ${formatExact(curve.value)}`}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => addRow()} disabled={full}>
          <Plus /> Add function
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" />}>Examples</DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            {EXAMPLES.map((example) => (
              <DropdownMenuItem key={example.label} onClick={() => addExample(example.rows)}>
                {example.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {full && <p className="text-sm text-muted-foreground">That is the most lines the graph can hold ({MAX_ROWS}).</p>}

      {letters.length > 0 && (
        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Sliders</h3>
          {letters.map((letter) => {
            const slider = sliders[letter] ?? DEFAULT_SLIDER;
            const set = (changes: Partial<Slider>) =>
              onSlidersChange({ ...sliders, [letter]: { ...slider, ...changes } });
            return (
              <SliderRow key={letter} letter={letter} slider={slider} onChange={set} />
            );
          })}
        </div>
      )}
    </div>
  );
}

function SliderRow({
  letter,
  slider,
  onChange,
}: {
  letter: string;
  slider: Slider;
  onChange: (changes: Partial<Slider>) => void;
}) {
  const step = Number(((slider.max - slider.min) / 200).toPrecision(1)) || 0.1;
  const number = (text: string, apply: (value: number) => void) => {
    const value = Number(text);
    if (text.trim() && Number.isFinite(value)) apply(value);
  };
  return (
    <div className="grid grid-cols-[1.25rem_4.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1">
      <span className="font-mono text-sm font-medium">{letter}</span>
      <Input
        type="number"
        step="any"
        value={slider.value}
        onChange={(event) =>
          number(event.target.value, (value) =>
            onChange({ value, min: Math.min(slider.min, value), max: Math.max(slider.max, value) }),
          )
        }
        aria-label={`Value of ${letter}`}
        className="h-8 px-2 tabular-nums"
      />
      <input
        type="range"
        min={slider.min}
        max={slider.max}
        step={step}
        value={slider.value}
        onChange={(event) => onChange({ value: Number(event.target.value) })}
        aria-label={`Slider for ${letter}, from ${slider.min} to ${slider.max}`}
        className="w-full accent-brand"
      />
    </div>
  );
}

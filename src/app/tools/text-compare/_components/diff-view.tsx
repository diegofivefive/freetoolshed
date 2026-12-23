"use client";

import { memo, useMemo, useState, type RefObject } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { foldRows, type Row, type Side } from "@/lib/text-compare/diff";
import { cn } from "@/lib/utils";

export type Layout = "split" | "unified";

/** How many rows to draw at a time. */
const PAGE = 2000;

const TONE = {
  removed: { cell: "bg-pink-500/10", mark: "bg-pink-500/30", sign: "-", name: "Removed" },
  added: { cell: "bg-emerald-500/10", mark: "bg-emerald-500/30", sign: "+", name: "Added" },
  same: { cell: "", mark: "", sign: "", name: "" },
};
type Tone = keyof typeof TONE;

function Text({ side, tone }: { side?: Side; tone: Tone }) {
  if (!side) return null;
  return side.parts.map((part, i) =>
    part.changed ? (
      <mark key={i} className={cn("rounded-xs text-foreground", TONE[tone].mark)}>
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

const NUMBER = "w-11 px-1.5 text-right align-top text-muted-foreground select-none tabular-nums";
const SIGN = "w-5 text-center align-top select-none";
const LINE = "py-px pr-2 align-top break-words whitespace-pre-wrap [overflow-wrap:anywhere]";

function Cells({ side, tone, className }: { side?: Side; tone: Tone; className?: string }) {
  const style = TONE[tone];
  if (!side) return <td colSpan={3} className={cn("bg-muted/50", className)} />;
  return (
    <>
      <td className={cn(NUMBER, style.cell, className)}>{side.line}</td>
      <td className={cn(SIGN, style.cell)}>
        <span aria-hidden="true">{style.sign}</span>
        {style.name && <span className="sr-only">{style.name}</span>}
      </td>
      <td className={cn(LINE, style.cell)}>
        <Text side={side} tone={tone} />
      </td>
    </>
  );
}

const SplitRow = memo(function SplitRow({ row, index }: { row: Row; index: number }) {
  const same = row.kind === "same";
  return (
    <tr data-row={index}>
      <Cells side={row.left} tone={same ? "same" : "removed"} />
      <Cells side={row.right} tone={same ? "same" : "added"} className="border-l border-border" />
    </tr>
  );
});

const UnifiedRow = memo(function UnifiedRow({ row, index }: { row: Row; index: number }) {
  const line = (side: Side, tone: Tone, left?: number, right?: number) => {
    const style = TONE[tone];
    return (
      <tr key={tone} data-row={index}>
        <td className={cn(NUMBER, style.cell)}>{left}</td>
        <td className={cn(NUMBER, style.cell)}>{right}</td>
        <td className={cn(SIGN, style.cell)}>
          <span aria-hidden="true">{style.sign}</span>
          {style.name && <span className="sr-only">{style.name}</span>}
        </td>
        <td className={cn(LINE, style.cell)}>
          <Text side={side} tone={tone} />
        </td>
      </tr>
    );
  };
  if (row.kind === "same") return row.right && line(row.right, "same", row.left?.line, row.right.line);
  return (
    <>
      {row.left && line(row.left, "removed", row.left.line)}
      {row.right && line(row.right, "added", undefined, row.right.line)}
    </>
  );
});

export function DiffView({
  rows,
  layout,
  fold,
  limit,
  onLimitChange,
  scrollRef,
}: {
  rows: Row[];
  layout: Layout;
  fold: boolean;
  /** Rows to draw, counted in `rows`. */
  limit: number;
  onLimitChange: (limit: number) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const [opened, setOpened] = useState<{ rows: Row[]; ids: Set<number> }>({ rows, ids: new Set() });
  const ids = opened.rows === rows ? opened.ids : null;
  const sections = useMemo(
    () => (fold ? foldRows(rows) : [{ hidden: false as const, rows }]),
    [rows, fold],
  );
  const RowView = layout === "split" ? SplitRow : UnifiedRow;

  const body: React.ReactNode[] = [];
  let index = 0;
  let drawn = 0;
  let cut = false;
  for (const section of sections) {
    if (section.hidden && !ids?.has(section.id)) {
      const { id } = section;
      body.push(
        <tr key={`fold-${id}`}>
          <td colSpan={6} className="border-y border-border bg-muted/50 p-0">
            <button
              type="button"
              onClick={() => setOpened({ rows, ids: new Set([...(ids ?? []), id]) })}
              className="flex w-full items-center justify-center gap-2 py-1 font-sans text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
            >
              <ChevronsUpDown className="size-3.5" aria-hidden="true" />
              Show {section.rows.length.toLocaleString("en-US")} unchanged lines
            </button>
          </td>
        </tr>,
      );
      index += section.rows.length;
      continue;
    }
    for (const row of section.rows) {
      if (index >= limit && drawn >= PAGE) {
        cut = true;
        break;
      }
      body.push(<RowView key={index} row={row} index={index} />);
      index++;
      drawn++;
    }
    if (cut) break;
  }

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label="Differences"
      tabIndex={0}
      className="max-h-[44rem] overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <table className="w-full table-fixed border-collapse font-mono text-xs leading-5" data-testid="diff">
        <colgroup>
          {layout === "split" ? (
            <>
              <col className="w-11" />
              <col className="w-5" />
              <col />
              <col className="w-11" />
              <col className="w-5" />
              <col />
            </>
          ) : (
            <>
              <col className="w-11" />
              <col className="w-11" />
              <col className="w-5" />
              <col />
            </>
          )}
        </colgroup>
        <tbody>{body}</tbody>
      </table>
      {cut && (
        <div className="border-t border-border p-3 text-center font-sans">
          <Button type="button" variant="outline" onClick={() => onLimitChange(index + PAGE)}>
            Show {Math.min(PAGE, rows.length - index).toLocaleString("en-US")} more of{" "}
            {(rows.length - index).toLocaleString("en-US")} lines
          </Button>
        </div>
      )}
    </div>
  );
}

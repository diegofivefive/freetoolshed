"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { JsonNode } from "@/lib/json-formatter/parse";
import { searchTree, valueText, visibleRows, type TreeRow } from "@/lib/json-formatter/tree";
import { writeJson } from "@/lib/json-formatter/write";
import { cn } from "@/lib/utils";

const PAGE = 1000;

const VALUE_COLOR: Record<JsonNode["type"], string> = {
  string: "text-emerald-700 dark:text-emerald-400",
  number: "text-brand",
  boolean: "text-amber-700 dark:text-amber-400",
  null: "text-muted-foreground italic",
  object: "text-muted-foreground",
  array: "text-muted-foreground",
};

function summary(row: TreeRow): string {
  const { node, children } = row;
  if (node.type === "object") return children === 1 ? "{ 1 name }" : `{ ${children.toLocaleString("en-US")} names }`;
  if (node.type === "array") return children === 1 ? "[ 1 item ]" : `[ ${children.toLocaleString("en-US")} items ]`;
  const text = valueText(node);
  const short = text.length > 300 ? `${text.slice(0, 300)}…` : text;
  return node.type === "string" ? JSON.stringify(short) : short;
}

export function JsonTree({ root }: { root: JsonNode }) {
  const [base, setBase] = useState<"start" | "all" | "none">("start");
  /** Branches the visitor folded or unfolded by hand. */
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [query, setQuery] = useState("");
  const [match, setMatch] = useState(0);
  const [selected, setSelected] = useState("$");
  const [limit, setLimit] = useState(PAGE);
  const scroller = useRef<HTMLDivElement>(null);

  const found = useMemo(() => searchTree(root, query.trim()), [root, query]);
  const { rows, more } = useMemo(
    () =>
      visibleRows(
        root,
        (path, depth) =>
          toggled.get(path) ??
          (found.parents.has(path) || (base === "start" ? depth < 2 : base === "all" || depth === 0)),
        limit,
      ),
    [root, toggled, found, base, limit],
  );
  const matches = useMemo(() => new Set(found.matches), [found]);
  const current = found.matches[match];
  const selectedRow = rows.find((row) => row.path === selected) ?? rows[0];

  const setAll = (next: "all" | "none") => {
    setBase(next);
    setToggled(new Map());
  };

  const goTo = (step: number) => {
    const total = found.matches.length;
    if (total === 0) return;
    const next = (match + step + total) % total;
    const path = found.matches[next];
    setMatch(next);
    setSelected(path);
    // A branch folded by hand could be hiding it.
    setToggled((map) => new Map([...map].filter(([key, open]) => open || !found.parents.has(key))));
    if (!rows.some((row) => row.path === path)) setLimit(20_000);
    setTimeout(() => {
      scroller.current
        ?.querySelector(`[data-path="${CSS.escape(path)}"]`)
        ?.scrollIntoView({ block: "nearest" });
    }, 30);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-1.5">
        <Input
          type="search"
          aria-label="Search names and values"
          placeholder="Search names and values"
          className="w-auto min-w-40 flex-1"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setMatch(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              // The first Enter goes to the first match.
              goTo(event.shiftKey ? -1 : selected === current ? 1 : 0);
            }
          }}
        />
        {query.trim() && (
          <>
            <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {found.matches.length === 0
                ? "No matches"
                : `${match + 1} of ${found.matches.length.toLocaleString("en-US")}${found.more ? "+" : ""}`}
            </span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous match" disabled={found.matches.length === 0} onClick={() => goTo(-1)}>
              <ArrowUp />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Next match" disabled={found.matches.length === 0} onClick={() => goTo(selected === current ? 1 : 0)}>
              <ArrowDown />
            </Button>
          </>
        )}
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Unfold everything" title="Unfold everything" onClick={() => setAll("all")}>
          <ChevronsUpDown />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Fold everything" title="Fold everything" onClick={() => setAll("none")}>
          <ChevronsDownUp />
        </Button>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-auto py-1 font-mono text-xs leading-6" data-testid="tree">
        <ul>
          {rows.map((row) => (
            <li
              key={row.path}
              data-path={row.path}
              className={cn(
                "flex min-w-0 items-start",
                matches.has(row.path) && "bg-marigold/25",
                row.path === selectedRow?.path && "bg-accent",
              )}
              style={{ paddingLeft: `${Math.min(row.depth, 24) * 1}rem` }}
            >
              {row.children > 0 ? (
                <button
                  type="button"
                  aria-expanded={row.open}
                  aria-label={`${row.open ? "Fold" : "Unfold"} ${row.label ?? "root"}`}
                  onClick={() => setToggled(new Map(toggled).set(row.path, !row.open))}
                  className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <ChevronRight className={cn("size-3.5 transition-transform", row.open && "rotate-90")} />
                </button>
              ) : (
                <span className="size-6 shrink-0" />
              )}
              <button
                type="button"
                aria-current={row.path === selectedRow?.path || undefined}
                onClick={() => setSelected(row.path)}
                className="min-w-0 flex-1 rounded px-1 text-left break-words outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {row.label !== null && (
                  <span className={typeof row.label === "number" ? "text-muted-foreground" : "font-medium"}>
                    {row.label === "" ? '""' : row.label}:{" "}
                  </span>
                )}
                <span className={VALUE_COLOR[row.node.type]}>{summary(row)}</span>
              </button>
            </li>
          ))}
        </ul>
        {more && (
          <div className="p-3 text-center font-sans">
            <Button type="button" variant="outline" size="sm" onClick={() => setLimit(limit + PAGE * 2)}>
              Show more
            </Button>
          </div>
        )}
      </div>

      {selectedRow && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-1.5">
          <code className="min-w-32 flex-1 text-xs break-all" data-testid="path">
            {selectedRow.path}
          </code>
          <CopyButton size="sm" label="Copy path" text={selectedRow.path} />
          <CopyButton
            size="sm"
            label="Copy value"
            text={() =>
              selectedRow.node.type === "string" ? selectedRow.node.value : writeJson(selectedRow.node, "2")
            }
          />
        </div>
      )}
    </div>
  );
}

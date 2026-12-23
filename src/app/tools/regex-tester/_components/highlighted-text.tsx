"use client";

import { useMemo, useRef, type Ref } from "react";
import type { MatchResult } from "@/lib/regex-tester/run";
import { cn } from "@/lib/utils";

/** Both layers must wrap at the same places, so they share every text style. */
const TEXT = "p-3 font-mono text-base leading-6 break-words whitespace-pre-wrap [overflow-wrap:anywhere] md:text-sm md:leading-6";

/** A textarea with the matches marked behind its text. */
export function HighlightedText({
  value,
  onValueChange,
  matches,
  current,
  textareaRef,
}: {
  value: string;
  onValueChange: (value: string) => void;
  matches: MatchResult[];
  /** Index of the match picked in the list. */
  current: number | null;
  textareaRef: Ref<HTMLTextAreaElement>;
}) {
  const layer = useRef<HTMLDivElement>(null);

  const marked = useMemo(() => {
    const parts: React.ReactNode[] = [];
    let at = 0;
    matches.forEach((match, i) => {
      // Matches belong to the text from a moment ago while a new result is on its way.
      if (match.start < at || match.start > value.length) return;
      if (match.start > at) parts.push(value.slice(at, match.start));
      const end = Math.min(match.end, value.length);
      parts.push(
        end === match.start ? (
          <mark key={i} data-match={i} className="border-l-2 border-brand bg-transparent text-transparent" />
        ) : (
          <mark
            key={i}
            data-match={i}
            className={cn(
              "rounded-xs text-transparent",
              i === current
                ? "bg-marigold/70 ring-2 ring-marigold"
                : i % 2
                  ? "bg-brand/20 dark:bg-brand/35"
                  : "bg-emerald-500/25 dark:bg-emerald-500/35",
            )}
          >
            {value.slice(match.start, end)}
          </mark>
        ),
      );
      at = end;
    });
    parts.push(value.slice(at));
    return parts;
  }, [value, matches, current]);

  return (
    <div className="relative h-64 focus-within:ring-2 focus-within:ring-ring/50 focus-within:ring-inset">
      <div
        ref={layer}
        aria-hidden="true"
        data-testid="highlights"
        className={cn("absolute inset-0 overflow-x-hidden overflow-y-scroll text-transparent select-none [scrollbar-color:transparent_transparent]", TEXT)}
      >
        {marked}
        {/* A final line break needs something after it to take up a line. */}
        {"\u200b"}
      </div>
      <textarea
        ref={textareaRef}
        aria-label="Test text"
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder="Type or paste the text to search."
        onChange={(event) => onValueChange(event.target.value)}
        onScroll={(event) => {
          if (layer.current) layer.current.scrollTop = event.currentTarget.scrollTop;
        }}
        className={cn("absolute inset-0 h-full w-full resize-none overflow-x-hidden overflow-y-scroll bg-transparent outline-none placeholder:text-muted-foreground", TEXT)}
      />
    </div>
  );
}

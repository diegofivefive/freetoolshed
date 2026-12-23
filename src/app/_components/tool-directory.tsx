"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { SectionBoard, ToolSections } from "@/app/_components/tool-sections";
import { ToolList } from "@/components/shared/tool-list";
import { TOOLS, getTool } from "@/lib/tools";
import { SEARCH_ENTRIES, searchSite } from "@/lib/site-search";
import type { Tool } from "@/types";

const TOOL_ENTRIES = SEARCH_ENTRIES.filter((entry) => entry.group === "Tools");

/** All tools by category, with a filter box. */
export function ToolDirectory() {
  const [query, setQuery] = useState("");
  const filtering = query.trim() !== "";
  const matches: Tool[] = filtering
    ? searchSite(query, TOOL_ENTRIES)
        .map((entry) => getTool(entry.href.replace("/tools/", "")))
        .filter((tool): tool is Tool => tool !== undefined)
    : [];

  return (
    <div>
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Filter ${TOOLS.length} tools`}
          aria-label="Filter tools"
          className="h-11 w-full rounded-xl border border-input bg-card pr-10 pl-11 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        {filtering && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear filter"
            className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {filtering ? (
        <div className="mt-6" aria-live="polite">
          {matches.length > 0 ? (
            <ToolList tools={matches} />
          ) : (
            <p className="py-10 text-muted-foreground">
              Nothing in the shed matches “{query}”. Try a file type, like “mp3”.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-5">
          <SectionBoard>
            <ToolSections />
          </SectionBoard>
        </div>
      )}
    </div>
  );
}

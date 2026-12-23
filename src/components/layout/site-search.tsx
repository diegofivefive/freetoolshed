"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ToolIcon } from "@/components/shared/tool-icon";
import { searchSite } from "@/lib/site-search";
import { cn } from "@/lib/utils";

/** Search button plus its dialog. Also opens with Cmd/Ctrl+K or "/". */
export function SiteSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const results = searchSite(query);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable='true']");
      const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if ((shortcut && !event.defaultPrevented) || (event.key === "/" && !typing && !event.defaultPrevented)) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    setActive(0);
    router.push(href);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      go(results[active].href);
      return;
    }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || results.length === 0) return;
    event.preventDefault();
    const next = (active + step + results.length) % results.length;
    setActive(next);
    listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search tools"
        className="flex h-9 items-center gap-2 rounded-lg border border-transparent px-2.5 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:w-56 md:border-input md:bg-card"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="hidden md:inline">Search tools</span>
        <kbd className="ml-auto hidden rounded border border-border bg-muted px-1.5 font-sans text-xs md:inline">/</kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          initialFocus={inputRef}
          className="top-[12vh] flex max-h-[70vh] max-w-xl translate-y-0 flex-col gap-0 overflow-hidden p-0"
        >
          <DialogTitle className="sr-only">Search Free Tool Shed</DialogTitle>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="size-5 shrink-0 text-brand" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="What do you need to do?"
              role="combobox"
              aria-expanded="true"
              aria-controls="site-search-results"
              aria-activedescendant={results[active] ? `site-search-${active}` : undefined}
              aria-label="Search tools, simulators and adventures"
              className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </div>
          <ul ref={listRef} id="site-search-results" role="listbox" aria-label="Results" className="overflow-y-auto p-2">
            {results.map((entry, i) => (
              <li
                key={entry.href}
                id={`site-search-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={() => go(entry.href)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2",
                  i === active && "bg-accent",
                )}
              >
                <ToolIcon icon={entry.icon} category={entry.category} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{entry.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">{entry.detail}</span>
                </span>
                {entry.group !== "Tools" && (
                  <span className="text-xs text-muted-foreground">{entry.group}</span>
                )}
              </li>
            ))}
            {results.length === 0 && (
              <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                Nothing in the shed matches “{query}”. Try a file type, like “mp3”.
              </li>
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

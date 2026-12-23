import Link from "next/link";
import type { Tool } from "@/types";
import { ToolIcon } from "@/components/shared/tool-icon";
import { cn } from "@/lib/utils";

/** Directory rows: icon, name and a few words, laid out in columns. */
export function ToolList({ tools, className }: { tools: Tool[]; className?: string }) {
  return (
    <ul className={cn("grid gap-x-4 gap-y-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4", className)}>
      {tools.map((tool) => (
        <li key={tool.slug}>
          <Link
            href={`/tools/${tool.slug}`}
            className="flex h-full items-center gap-3 rounded-lg p-2 outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ToolIcon icon={tool.icon} category={tool.category} />
            <span className="min-w-0">
              <span className="block font-medium leading-snug">{tool.name}</span>
              <span className="block text-sm leading-snug text-muted-foreground">{tool.short}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

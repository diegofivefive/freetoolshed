import { LoaderCircle } from "lucide-react";
import { Workspace } from "@/components/shared/workspace";

/** Stands in for a PDF tool while its code loads, at the size of the empty tool. */
export function ToolLoading() {
  return (
    <Workspace className="flex min-h-80 items-center justify-center" aria-busy="true">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Loading the tool</span>
    </Workspace>
  );
}

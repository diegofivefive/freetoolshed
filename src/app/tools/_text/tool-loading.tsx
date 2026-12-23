import { Workspace } from "@/components/shared/workspace";

/** Holds the tool's place while its code loads, so the page doesn't jump. */
export function ToolLoading() {
  return (
    <Workspace className="flex min-h-[38rem] items-center justify-center">
      <p role="status" className="text-sm text-muted-foreground">
        Loading the tool
      </p>
    </Workspace>
  );
}

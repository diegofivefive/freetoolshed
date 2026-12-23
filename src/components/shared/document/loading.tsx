import { Workspace } from "@/components/shared/workspace";

/** Holds the space while the tool loads, so the page doesn't jump. */
export function DocumentLoading() {
  return (
    <Workspace className="flex min-h-[70vh] items-center justify-center text-sm text-muted-foreground" aria-busy="true">
      Loading
    </Workspace>
  );
}

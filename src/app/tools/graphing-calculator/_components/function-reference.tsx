"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FUNCTION_REFERENCE } from "@/lib/graphing-calculator/engine";

interface FunctionReferenceProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (text: string) => void;
}

export function FunctionReference({ open, onOpenChange, onPick }: FunctionReferenceProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Functions</DialogTitle>
        <DialogDescription>Pick one to put it where you were typing.</DialogDescription>
        {FUNCTION_REFERENCE.map(({ group, items }) => (
          <section key={group}>
            <h3 className="text-sm font-semibold">{group}</h3>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {items.map((item) => (
                <button
                  key={item.insert}
                  type="button"
                  onClick={() => onPick(item.insert)}
                  className="flex items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="font-mono font-medium">{item.insert.replace("(", "")}</span>
                  <span className="text-muted-foreground">{item.about}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </DialogContent>
    </Dialog>
  );
}

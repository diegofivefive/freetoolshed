"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

interface ConfirmButtonProps extends Omit<ComponentProps<typeof Button>, "onClick"> {
  title: string;
  description: ReactNode;
  /** What the confirming button says, e.g. "Start new invoice". */
  confirmLabel: string;
  onConfirm: () => void;
  /** Pass false when there is nothing to lose, to skip the question. */
  when?: boolean;
}

/** A button that asks first. Use it for anything that erases the visitor's work. */
export function ConfirmButton({
  title,
  description,
  confirmLabel,
  onConfirm,
  when = true,
  children,
  ...props
}: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" {...props} onClick={() => (when ? setOpen(true) : onConfirm())}>
        {children}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="max-w-md">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Keep working
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

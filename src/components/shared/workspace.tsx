import type { ComponentProps, ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Building blocks for tool workspaces, so every tool has the same surface,
 * header, field and message styles.
 */

/** The bordered surface a tool lives on. */
export function Workspace({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("overflow-clip rounded-2xl border border-border bg-card shadow-xs", className)}
      {...props}
    />
  );
}

/** Row of actions along the top (default) or bottom of a workspace. */
export function WorkspaceBar({
  className,
  position = "top",
  ...props
}: ComponentProps<"div"> & { position?: "top" | "bottom" }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 bg-muted/60 px-3 py-2.5",
        position === "top" ? "border-b border-border" : "border-t border-border",
        className,
      )}
      {...props}
    />
  );
}

/** Main area plus a settings column that stacks under it on small screens. */
export function WorkspaceSplit({
  children,
  aside,
  className,
}: {
  children: ReactNode;
  aside: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid lg:grid-cols-[minmax(0,1fr)_20rem]", className)}>
      <div className="min-w-0 p-4 sm:p-5">{children}</div>
      <div className="space-y-5 border-t border-border p-4 sm:p-5 lg:border-t-0 lg:border-l">{aside}</div>
    </div>
  );
}

/** Label, control and optional hint. Pass htmlFor when the control has an id. */
export function Field({
  label,
  htmlFor,
  hint,
  value,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  /** Current value shown opposite the label, e.g. next to a slider. */
  value?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={htmlFor} className="font-medium">
          {label}
        </label>
        {value !== undefined && <span className="tabular-nums text-muted-foreground">{value}</span>}
      </div>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

const NOTICE = {
  info: { Icon: Info, className: "border-brand/30 bg-brand/8", icon: "text-brand" },
  success: { Icon: CircleCheck, className: "border-emerald-500/35 bg-emerald-500/10", icon: "text-emerald-600 dark:text-emerald-400" },
  warning: { Icon: TriangleAlert, className: "border-amber-500/40 bg-amber-500/10", icon: "text-amber-600 dark:text-amber-400" },
  error: { Icon: CircleAlert, className: "border-pink-500/40 bg-pink-500/10", icon: "text-pink-600 dark:text-pink-400" },
};

/** Inline message. Say what happened and what to do next. */
export function Notice({
  tone = "info",
  children,
  action,
  className,
}: {
  tone?: keyof typeof NOTICE;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const { Icon, className: toneClass, icon } = NOTICE[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm", toneClass, className)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", icon)} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

/** Progress bar. Omit `value` (0 to 1) when the amount is unknown. */
export function ProgressBar({ value, label }: { value?: number; label: string }) {
  const known = value !== undefined;
  const percent = known ? Math.round(Math.min(1, Math.max(0, value)) * 100) : undefined;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-3 text-sm">
        <span>{label}</span>
        {known && <span className="tabular-nums text-muted-foreground">{percent}%</span>}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div
          className={cn("h-full rounded-full bg-brand", known ? "transition-[width]" : "progress-indeterminate")}
          style={known ? { width: `${percent}%` } : undefined}
        />
      </div>
    </div>
  );
}

/** A number with its meaning, for result panels. */
export function Stat({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "font-heading font-semibold break-words tabular-nums",
          emphasis ? "text-3xl text-brand" : "text-xl",
        )}
      >
        {value}
      </p>
    </div>
  );
}

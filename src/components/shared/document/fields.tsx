"use client";

import { createContext, useContext, useId, useState, type ComponentProps, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/shared/workspace";
import { parseAmount } from "@/lib/document/number-input";
import { cn } from "@/lib/utils";

/** ids of controls that need attention, set by DocumentShell after a failed export. */
export const ProblemFields = createContext<ReadonlySet<string>>(new Set());

const useInvalid = (id: string) => useContext(ProblemFields).has(id) || undefined;

/** One part of the form, with its heading. */
export function FormSection({
  title,
  hint,
  actions,
  children,
}: {
  title: string;
  hint?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-3 border-b border-border p-4 last:border-b-0 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="font-heading text-base font-semibold">
          {title}
        </h2>
        {actions}
      </div>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {children}
    </section>
  );
}

/** Extra options that most people can skip. */
export function MoreOptions({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="w-fit cursor-pointer rounded-md text-sm font-medium text-brand outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {label}
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

type InputProps = Omit<ComponentProps<"input">, "id" | "value" | "onChange">;

/** Input without its own label, for table cells. Pass aria-label. */
export function TextInput({
  id,
  value,
  onChange,
  ...props
}: InputProps & { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={useInvalid(id)} {...props} />
  );
}

export function TextField({
  label,
  hint,
  fieldClassName,
  ...props
}: ComponentProps<typeof TextInput> & { label: ReactNode; hint?: ReactNode; fieldClassName?: string }) {
  return (
    <Field label={label} htmlFor={props.id} hint={hint} className={fieldClassName}>
      <TextInput {...props} />
    </Field>
  );
}

export function AreaField({
  id,
  label,
  hint,
  value,
  onChange,
  fieldClassName,
  ...props
}: Omit<ComponentProps<"textarea">, "id" | "value" | "onChange"> & {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  fieldClassName?: string;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint} className={fieldClassName}>
      <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={useInvalid(id)} {...props} />
    </Field>
  );
}

interface NumberInputProps extends InputProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  /** Decimals shown when the field isn't being edited. */
  decimals?: number;
  min?: number;
  max?: number;
  /** Show an empty field instead of 0. */
  blankZero?: boolean;
  prefix?: string;
  suffix?: string;
}

/** Accepts "1,234.50", "$40" and decimal commas, and never fights the typing. */
export function NumberInput({
  id,
  value,
  onChange,
  decimals,
  min = 0,
  max = 1e9,
  blankZero = false,
  prefix,
  suffix,
  className,
  onFocus,
  onBlur,
  ...props
}: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown =
    value === 0 && blankZero ? "" : decimals === undefined ? String(value) : value.toFixed(decimals);
  const input = (
    <Input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      value={draft ?? shown}
      placeholder={blankZero ? (0).toFixed(decimals ?? 0) : undefined}
      aria-invalid={useInvalid(id)}
      onFocus={(e) => {
        // Show the plain number and select it before the next key arrives.
        flushSync(() => setDraft(value === 0 && blankZero ? "" : String(value)));
        e.currentTarget.select();
        onFocus?.(e);
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = parseAmount(e.target.value) ?? 0;
        onChange(Math.min(max, Math.max(min, parsed)));
      }}
      // A click puts the cursor somewhere after focus, so select once more.
      onPointerDown={(e) => {
        if (document.activeElement !== e.currentTarget) e.currentTarget.dataset.entering = "true";
      }}
      onClick={(e) => {
        if (e.currentTarget.dataset.entering) e.currentTarget.select();
        delete e.currentTarget.dataset.entering;
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
      className={cn("text-right tabular-nums", prefix && "pl-8", suffix && "pr-7", className)}
      {...props}
    />
  );
  if (!prefix && !suffix) return input;
  return (
    <div className="relative">
      {prefix && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
          {prefix}
        </span>
      )}
      {input}
      {suffix && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function NumberField({
  label,
  hint,
  fieldClassName,
  ...props
}: NumberInputProps & { label: ReactNode; hint?: ReactNode; fieldClassName?: string }) {
  return (
    <Field label={label} htmlFor={props.id} hint={hint} className={fieldClassName}>
      <NumberInput {...props} />
    </Field>
  );
}

interface SelectInputProps<T extends string> {
  id: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  className?: string;
  "aria-label"?: string;
}

export function SelectInput<T extends string>({ id, value, onChange, options, className, ...props }: SelectInputProps<T>) {
  // The wrapper keeps the hidden form input out of the parent's spacing.
  return (
    <div className={cn("min-w-0", className)}>
    <Select value={value} onValueChange={(next) => next !== null && onChange(next as T)} items={[...options]}>
      <SelectTrigger id={id} className="w-full min-w-0" {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="w-auto max-w-[calc(100vw-2rem)] min-w-(--anchor-width)" alignItemWithTrigger={false} align="start">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  hint,
  fieldClassName,
  ...props
}: SelectInputProps<T> & { label: ReactNode; hint?: ReactNode; fieldClassName?: string }) {
  return (
    <Field label={label} htmlFor={props.id} hint={hint} className={fieldClassName}>
      <SelectInput {...props} />
    </Field>
  );
}

export function SwitchField({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <Switch checked={checked} onCheckedChange={onChange} aria-labelledby={id} />
      <div className="min-w-0 text-sm">
        <span id={id} className="cursor-pointer font-medium" onClick={() => onChange(!checked)}>
          {label}
        </span>
        {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

/** Accent color: a few presets and a free choice. */
export function ColorField({
  label,
  value,
  onChange,
  presets,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  presets: readonly { name: string; hex: string }[];
}) {
  const id = useId();
  const current = value.toLowerCase();
  return (
    <div className="space-y-1.5">
      <p id={id} className="text-sm font-medium">
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset.hex}
            type="button"
            title={preset.name}
            aria-label={preset.name}
            aria-pressed={current === preset.hex}
            onClick={() => onChange(preset.hex)}
            style={{ backgroundColor: preset.hex }}
            className="size-7 rounded-full ring-offset-2 ring-offset-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-2 aria-pressed:ring-foreground"
          />
        ))}
        <label className="ml-1 flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-input px-2 text-sm focus-within:ring-3 focus-within:ring-ring/50">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="size-5 cursor-pointer appearance-none rounded border-0 bg-transparent p-0 outline-none [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
          />
          Custom
        </label>
      </div>
    </div>
  );
}

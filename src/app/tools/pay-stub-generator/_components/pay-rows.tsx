"use client";

import type { Dispatch, KeyboardEvent, ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { NumberInput, SelectInput, TextInput } from "@/components/shared/document/fields";
import { ReorderHandle, updateThenFocus } from "@/components/shared/document/reorder";
import { currencyDecimals } from "@/lib/invoice/format";
import { usesHours } from "@/lib/pay-stub/calculations";
import { DEDUCTION_CATEGORIES, EARNING_TYPES } from "@/lib/pay-stub/constants";
import { rowFieldId } from "@/lib/pay-stub/schema";
import type { EarningType, PayStubAction, PayStubData } from "@/lib/pay-stub/types";

interface RowsProps {
  data: PayStubData;
  dispatch: Dispatch<PayStubAction>;
}

function Cell({ label, children, className = "sm:w-26" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`min-w-0 space-y-1 text-xs text-muted-foreground ${className}`}>
      <span className="block truncate">{label}</span>
      {children}
    </label>
  );
}

/** Shared frame: handle, name, delete, then a line of numbers. */
function Row({
  id,
  index,
  count,
  name,
  title,
  hasAmount,
  onMove,
  onRemove,
  onEnter,
  children,
  numbers,
}: {
  id: string;
  index: number;
  count: number;
  /** "earning 2" */
  name: string;
  title: string;
  hasAmount: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  onEnter: () => void;
  children: ReactNode;
  numbers: ReactNode;
}) {
  return (
    <li
      data-reorder-item
      className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-1.5 gap-y-2 rounded-lg border border-border bg-background p-2 data-[dragging]:border-brand data-[dragging]:shadow-md"
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        onEnter();
      }}
    >
      <ReorderHandle id={`${id}-move`} index={index} count={count} label={name} onMove={onMove} />
      <div className="flex min-w-0 gap-2 max-sm:flex-col">{children}</div>
      <ConfirmButton
        variant="ghost"
        size="icon"
        aria-label={`Delete ${name}`}
        title={`Delete ${name}?`}
        description={`"${title || "Untitled"}" and its amounts are removed from this pay stub.`}
        confirmLabel="Delete"
        when={hasAmount}
        onConfirm={onRemove}
      >
        <Trash2 />
      </ConfirmButton>
      <div className="col-span-3 grid grid-cols-2 gap-2 sm:col-span-2 sm:col-start-2 sm:flex sm:items-end">{numbers}</div>
    </li>
  );
}

export function EarningRows({ data, dispatch }: RowsProps) {
  const { earnings, settings } = data;
  const money = { decimals: currencyDecimals(settings.currency), blankZero: true, className: "text-foreground" };
  const add = (earningType: EarningType, afterId?: string) => {
    const id = crypto.randomUUID();
    updateThenFocus(
      () => dispatch({ type: "ADD_EARNING", payload: { id, afterId, earningType } }),
      rowFieldId("earning", id, earningType === "overtime" ? "hours" : "label"),
    );
  };
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {earnings.map((entry, index) => {
          const name = `earning ${index + 1}`;
          const field = (part: string) => rowFieldId("earning", entry.id, part);
          const update = (payload: Partial<typeof entry>) =>
            dispatch({ type: "UPDATE_EARNING", payload: { id: entry.id, ...payload } });
          const hourly = usesHours(entry, settings.payType);
          return (
            <Row
              key={entry.id}
              id={field("row")}
              index={index}
              count={earnings.length}
              name={name}
              title={entry.label}
              hasAmount={entry.currentAmount !== 0}
              onMove={(from, to) => dispatch({ type: "MOVE_EARNING", payload: { from, to } })}
              onRemove={() => dispatch({ type: "REMOVE_EARNING", payload: entry.id })}
              onEnter={() => add("other", entry.id)}
              numbers={
                <>
                  {hourly && (
                    <>
                      <Cell label="Hours" className="sm:w-18">
                        <NumberInput id={field("hours")} blankZero className="text-foreground" value={entry.hours} onChange={(hours) => update({ hours })} />
                      </Cell>
                      <Cell label="Rate" className="sm:w-22">
                        <NumberInput id={field("rate")} {...money} value={entry.rate} onChange={(rate) => update({ rate })} />
                      </Cell>
                    </>
                  )}
                  <Cell label={hourly ? "Hours × rate" : "Current"} className="sm:ml-auto sm:w-28">
                    <NumberInput
                      id={field("current")}
                      {...money}
                      readOnly={hourly && entry.hours > 0}
                      className={hourly && entry.hours > 0 ? "bg-muted text-foreground" : "text-foreground"}
                      value={entry.currentAmount}
                      onChange={(currentAmount) => update({ currentAmount })}
                    />
                  </Cell>
                  {settings.showYtd && (
                    <Cell label="Year to date" className="sm:w-28">
                      <NumberInput id={field("ytd")} {...money} value={entry.ytdAmount} onChange={(ytdAmount) => update({ ytdAmount })} />
                    </Cell>
                  )}
                </>
              }
            >
              <TextInput id={field("label")} aria-label={`Name of ${name}`} placeholder="Holiday pay, stipend" value={entry.label} onChange={(label) => update({ label })} />
              <SelectInput
                id={field("type")}
                aria-label={`Type of ${name}`}
                className="shrink-0 sm:w-32"
                options={EARNING_TYPES}
                value={entry.type}
                onChange={(type) => {
                  // Follow the type with the name, unless it was typed by hand.
                  const automatic = !entry.label || EARNING_TYPES.some((option) => option.label === entry.label);
                  const label = EARNING_TYPES.find((option) => option.value === type)?.label ?? "";
                  update({ type, ...(automatic && { label: type === "other" ? "" : label }) });
                }}
              />
            </Row>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button id="add-earning" type="button" variant="outline" onClick={() => add(earnings.length === 0 ? "regular" : "other")}>
          <Plus />
          Add earning
        </Button>
        {!earnings.some((entry) => entry.type === "overtime") && (
          <Button type="button" variant="ghost" onClick={() => add("overtime")}>
            <Plus />
            Overtime at 1.5×
          </Button>
        )}
      </div>
    </div>
  );
}

export function DeductionRows({ data, dispatch }: RowsProps) {
  const { deductions, settings } = data;
  const money = { decimals: currencyDecimals(settings.currency), blankZero: true, className: "text-foreground" };
  const add = (afterId?: string) => {
    const id = crypto.randomUUID();
    updateThenFocus(
      () => dispatch({ type: "ADD_DEDUCTION", payload: { id, afterId } }),
      rowFieldId("deduction", id, "label"),
    );
  };
  return (
    <div className="space-y-3">
      {deductions.length > 0 && (
        <ol className="space-y-2">
          {deductions.map((entry, index) => {
            const name = `deduction ${index + 1}`;
            const field = (part: string) => rowFieldId("deduction", entry.id, part);
            const update = (payload: Partial<typeof entry>) =>
              dispatch({ type: "UPDATE_DEDUCTION", payload: { id: entry.id, ...payload } });
            return (
              <Row
                key={entry.id}
                id={field("row")}
                index={index}
                count={deductions.length}
                name={name}
                title={entry.label}
                hasAmount={entry.currentAmount !== 0}
                onMove={(from, to) => dispatch({ type: "MOVE_DEDUCTION", payload: { from, to } })}
                onRemove={() => dispatch({ type: "REMOVE_DEDUCTION", payload: entry.id })}
                onEnter={() => add(entry.id)}
                numbers={
                  <>
                    <Cell label="% of gross" className="max-sm:col-span-2 sm:w-22">
                      <NumberInput id={field("percent")} max={100} blankZero suffix="%" className="text-foreground" value={entry.percent} onChange={(percent) => update({ percent })} />
                    </Cell>
                    <Cell label="Current" className="sm:ml-auto sm:w-28">
                      <NumberInput id={field("current")} {...money} value={entry.currentAmount} onChange={(currentAmount) => update({ currentAmount })} />
                    </Cell>
                    {settings.showYtd && (
                      <Cell label="Year to date" className="sm:w-28">
                        <NumberInput id={field("ytd")} {...money} value={entry.ytdAmount} onChange={(ytdAmount) => update({ ytdAmount })} />
                      </Cell>
                    )}
                  </>
                }
              >
                <TextInput id={field("label")} aria-label={`Name of ${name}`} placeholder="Union dues, pension" value={entry.label} onChange={(label) => update({ label })} />
                <SelectInput id={field("category")} aria-label={`Type of ${name}`} className="shrink-0 sm:w-28" options={DEDUCTION_CATEGORIES} value={entry.category} onChange={(category) => update({ category })} />
              </Row>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button id="add-deduction" type="button" variant="outline" onClick={() => add()}>
          <Plus />
          Add deduction
        </Button>
        <Button type="button" variant="ghost" onClick={() => dispatch({ type: "ADD_USUAL_DEDUCTIONS" })}>
          <Plus />
          Usual US deductions
        </Button>
      </div>
    </div>
  );
}

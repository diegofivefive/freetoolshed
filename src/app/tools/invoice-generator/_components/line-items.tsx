"use client";

import type { Dispatch, KeyboardEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CURRENCIES, UNIT_TYPES } from "@/lib/invoice/constants";
import { currencyDecimals, formatCurrency } from "@/lib/invoice/format";
import { itemFieldId } from "@/lib/invoice/schema";
import type { InvoiceAction, InvoiceCalculations, InvoiceData, LineItem } from "@/lib/invoice/types";
import { NumberInput, TextInput } from "@/components/shared/document/fields";
import { ReorderHandle, updateThenFocus } from "@/components/shared/document/reorder";

interface LineItemsProps {
  data: InvoiceData;
  calc: InvoiceCalculations;
  dispatch: Dispatch<InvoiceAction>;
}

export function LineItems({ data, calc, dispatch }: LineItemsProps) {
  const { lineItems, settings } = data;
  const decimals = currencyDecimals(settings.currency);
  const symbol = CURRENCIES.find((entry) => entry.code === settings.currency)?.symbol ?? "";
  const taxed = settings.taxRate > 0 || lineItems.some((item) => item.taxRate > 0);

  const add = (afterId?: string) => {
    const id = crypto.randomUUID();
    updateThenFocus(
      () => dispatch({ type: "ADD_LINE_ITEM", payload: { id, afterId } }),
      itemFieldId(id, "description"),
    );
  };
  const onEnter = (event: KeyboardEvent, id: string) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    add(id);
  };
  const setTax = (item: LineItem, rate: number) =>
    dispatch({
      type: "UPDATE_LINE_ITEM",
      payload: { id: item.id, taxEnabled: rate > 0, taxRate: rate === settings.taxRate ? 0 : rate },
    });

  return (
    <div className="space-y-3">
      <datalist id="invoice-units">
        {UNIT_TYPES.map((unit) => (
          <option key={unit.value} value={unit.value} />
        ))}
      </datalist>
      <ol className="space-y-2">
        {lineItems.map((item, index) => {
          const name = `line item ${index + 1}`;
          const id = (field: "description" | "quantity" | "price") => itemFieldId(item.id, field);
          return (
            <li
              key={item.id}
              data-reorder-item
              className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-1.5 gap-y-2 rounded-lg border border-border bg-background p-2 data-[dragging]:border-brand data-[dragging]:shadow-md"
              onKeyDown={(event) => {
                if (event.target instanceof HTMLInputElement) onEnter(event, item.id);
              }}
            >
              <ReorderHandle
                id={`item-${item.id}-move`}
                index={index}
                count={lineItems.length}
                label={name}
                onMove={(from, to) => dispatch({ type: "MOVE_LINE_ITEM", payload: { from, to } })}
              />
              <TextInput
                id={id("description")}
                aria-label={`Description, ${name}`}
                placeholder="Description of the work or product"
                value={item.description}
                onChange={(description) => dispatch({ type: "UPDATE_LINE_ITEM", payload: { id: item.id, description } })}
              />
              <ConfirmButton
                variant="ghost"
                size="icon"
                aria-label={`Delete ${name}`}
                title={`Delete ${name}?`}
                description={`"${item.description || "Untitled"}" is removed from this document.`}
                confirmLabel="Delete"
                when={item.description.trim() !== "" && item.unitPrice !== 0}
                onConfirm={() => dispatch({ type: "REMOVE_LINE_ITEM", payload: item.id })}
              >
                <Trash2 />
              </ConfirmButton>

              <div className="col-span-3 grid grid-cols-2 gap-2 sm:col-span-2 sm:col-start-2 sm:flex sm:items-end">
                <label className="min-w-0 space-y-1 text-xs text-muted-foreground sm:w-18">
                  <span className="block truncate">Quantity</span>
                  <NumberInput
                    id={id("quantity")}
                    value={item.quantity}
                    onChange={(quantity) => dispatch({ type: "UPDATE_LINE_ITEM", payload: { id: item.id, quantity } })}
                    className="text-foreground"
                  />
                </label>
                <label className="min-w-0 space-y-1 text-xs text-muted-foreground sm:w-22">
                  <span className="block truncate">Unit</span>
                  <TextInput
                    id={`item-${item.id}-unit`}
                    list="invoice-units"
                    value={item.unitType}
                    onChange={(unitType) => dispatch({ type: "UPDATE_LINE_ITEM", payload: { id: item.id, unitType } })}
                    className="text-foreground"
                  />
                </label>
                <label className="min-w-0 space-y-1 text-xs text-muted-foreground sm:w-32">
                  <span className="block truncate">Price ({symbol})</span>
                  <NumberInput
                    id={id("price")}
                    value={item.unitPrice}
                    min={-1e9}
                    decimals={decimals}
                    blankZero
                    onChange={(unitPrice) => dispatch({ type: "UPDATE_LINE_ITEM", payload: { id: item.id, unitPrice } })}
                    className="text-foreground"
                  />
                </label>
                {taxed && (
                  <label className="min-w-0 space-y-1 text-xs text-muted-foreground sm:w-18">
                    <span className="block truncate">{settings.taxLabel || "Tax"} %</span>
                    <NumberInput
                      id={`item-${item.id}-tax`}
                      value={item.taxEnabled ? item.taxRate || settings.taxRate : 0}
                      max={100}
                      onChange={(rate) => setTax(item, rate)}
                      className="text-foreground"
                    />
                  </label>
                )}
                <p className="flex min-h-8 min-w-0 flex-1 items-center justify-end text-right text-sm font-medium tabular-nums max-sm:col-span-2">
                  {formatCurrency(calc.lineItemTotals[index]?.amount ?? 0, settings.currency)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button id="add-line-item" type="button" variant="outline" onClick={() => add()}>
          <Plus />
          Add line item
        </Button>
        <p className="text-xs text-muted-foreground">Enter adds a row. Drag the handle to reorder.</p>
      </div>
    </div>
  );
}

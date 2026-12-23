"use client";

import type { Dispatch } from "react";
import { Segmented } from "@/components/ui/segmented";
import { CURRENCIES } from "@/lib/invoice/constants";
import { currencyDecimals } from "@/lib/invoice/format";
import { totalRows } from "@/lib/invoice/templates/shared";
import type { InvoiceAction, InvoiceCalculations, InvoiceData, InvoiceSettings } from "@/lib/invoice/types";
import { cn } from "@/lib/utils";
import { MoreOptions, NumberField, SwitchField, TextField } from "@/components/shared/document/fields";

export function Totals({
  data,
  calc,
  dispatch,
}: {
  data: InvoiceData;
  calc: InvoiceCalculations;
  dispatch: Dispatch<InvoiceAction>;
}) {
  const { settings } = data;
  const set = (payload: Partial<InvoiceSettings>) => dispatch({ type: "SET_SETTINGS", payload });
  const decimals = currencyDecimals(settings.currency);
  const symbol = CURRENCIES.find((entry) => entry.code === settings.currency)?.symbol ?? "";
  const { before, total, after } = totalRows({ data, calc });
  const money = { decimals, blankZero: true };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField id="tax-rate" label="Tax rate" suffix="%" max={100} blankZero value={settings.taxRate} onChange={(taxRate) => set({ taxRate })} />
          <NumberField
            id="discount"
            label={`Discount (${settings.discountType === "percentage" ? "%" : symbol})`}
            blankZero
            decimals={settings.discountType === "flat" ? decimals : undefined}
            max={settings.discountType === "percentage" ? 100 : undefined}
            value={settings.discountValue}
            onChange={(discountValue) => set({ discountValue })}
          />
          <NumberField id="shipping" label={`${settings.shippingLabel || "Shipping"} (${symbol})`} {...money} value={settings.shipping} onChange={(shipping) => set({ shipping })} />
          {(settings.documentType === "invoice" || settings.documentType === "receipt") && (
            <NumberField
              id="amount-paid"
              label={`Amount paid (${symbol})`}
              {...money}
              hint={settings.documentType === "receipt" ? "Leave empty if paid in full." : undefined}
              value={settings.amountPaid}
              onChange={(amountPaid) => set({ amountPaid })}
            />
          )}
        </div>
        <MoreOptions label="Tax, discount and fee options">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="tax-label" label="Tax name" placeholder="Tax" hint="VAT, GST, Sales tax" value={settings.taxLabel} onChange={(taxLabel) => set({ taxLabel })} />
            <TextField id="shipping-label" label="Extra fee name" placeholder="Shipping" hint="Shipping, delivery, call-out fee" value={settings.shippingLabel} onChange={(shippingLabel) => set({ shippingLabel })} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-medium">Discount as</span>
            <Segmented
              label="Discount as"
              value={settings.discountType}
              onValueChange={(discountType) => set({ discountType })}
              options={[
                { value: "percentage", label: "Percent" },
                { value: "flat", label: "Amount" },
              ]}
            />
          </div>
          <SwitchField label="Prices already include tax" hint="Shows how much tax is inside the total instead of adding it." checked={settings.pricesIncludeTax} onChange={(pricesIncludeTax) => set({ pricesIncludeTax })} />
          <SwitchField label="Take the discount off before tax" checked={settings.discountBeforeTax} onChange={(discountBeforeTax) => set({ discountBeforeTax })} />
          <SwitchField label="Tax the extra fee" checked={settings.shippingTaxable} onChange={(shippingTaxable) => set({ shippingTaxable })} />
        </MoreOptions>
      </div>
      <dl aria-label="Totals" className="h-fit space-y-1.5 rounded-lg bg-muted/60 p-3 text-sm">
        {[...before, total, ...after].map((row, i) => (
          <div key={i} className={cn("flex items-baseline justify-between gap-3", row === total && "border-t border-border pt-1.5 text-base", row.strong ? "font-semibold" : "text-muted-foreground")}>
            <dt className="min-w-0 break-words">{row.label}</dt>
            <dd className="tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

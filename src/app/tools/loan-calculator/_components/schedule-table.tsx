"use client";

import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { groupByYear, MONTH_NAMES, type Payment } from "@/lib/loan-calculator/loan";

interface ScheduleTableProps {
  payments: Payment[];
  money: (value: number) => string;
}

export function ScheduleTable({ payments, money }: ScheduleTableProps) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const years = groupByYear(payments);
  const allOpen = years.every((entry) => open.has(entry.year));

  const toggle = (year: number) => {
    const next = new Set(open);
    if (!next.delete(year)) next.add(year);
    setOpen(next);
  };

  const cells = (values: number[]) =>
    values.map((value, i) => (
      <td key={i} className="px-3 py-1.5 whitespace-nowrap">
        {money(value)}
      </td>
    ));

  return (
    <div className="space-y-3">
      <Segmented
        label="Schedule detail"
        value={allOpen ? "months" : "years"}
        onValueChange={(next) => setOpen(new Set(next === "months" ? years.map((entry) => entry.year) : []))}
        options={[
          { value: "years", label: "By year" },
          { value: "months", label: "By month" },
        ]}
      />
      <div className="max-h-[32rem] overflow-auto rounded-lg border border-border">
        <table className="w-full text-right text-sm tabular-nums">
          <thead className="sticky top-0 z-10 bg-muted">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-semibold">Period</th>
              {["Paid", "Interest", "Principal", "Balance"].map((label) => (
                <th key={label} scope="col" className="px-3 py-2 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {years.map((entry) => {
              const isOpen = open.has(entry.year);
              return (
                <Fragment key={entry.year}>
                  <tr className={cn("border-t border-border", isOpen && "bg-muted/60 font-medium")}>
                    <th scope="row" className="p-0 text-left font-medium">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggle(entry.year)}
                        className="flex w-full items-center gap-1 px-2 py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                      >
                        <ChevronRight className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-90")} />
                        {entry.year}
                      </button>
                    </th>
                    {cells([entry.paid, entry.interest, entry.principal, entry.balance])}
                  </tr>
                  {isOpen &&
                    entry.payments.map((payment) => (
                      <tr key={payment.number} className="border-t border-border/60 text-muted-foreground">
                        <th scope="row" className="py-1.5 pr-3 pl-7 text-left font-normal whitespace-nowrap">
                          {MONTH_NAMES[payment.month]} <span className="text-xs">no. {payment.number}</span>
                        </th>
                        {cells([payment.payment + payment.extra, payment.interest, payment.principal, payment.balance])}
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

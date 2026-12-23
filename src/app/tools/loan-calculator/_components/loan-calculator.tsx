"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Stat, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { downloadText } from "@/lib/download";
import {
  buildSchedule,
  formatMonths,
  MONTH_NAMES,
  readAmount,
  scheduleCsv,
  type LoanInput,
  type Payment,
} from "@/lib/loan-calculator/loan";
import { BalanceChart } from "./balance-chart";
import { ScheduleTable } from "./schedule-table";

const GUIDE: ToolGuideSection[] = [
  { title: "The basics", content: "Pick a kind of loan, then enter the price or amount, the yearly interest rate and the term. Amounts such as 350,000 or 350k both work." },
  { title: "Down payment", content: "Enter it as a percentage of the price or as an amount. The loan is the price minus the down payment." },
  { title: "Extra payments", content: "Extra money goes to the balance. The dashed line on the chart shows the loan without it, so you can see the difference." },
  { title: "Taxes and insurance", content: "These are added to the monthly cost but don't affect the loan, its interest or the schedule." },
];

type LoanType = "mortgage" | "auto" | "personal";

interface Form {
  price: string;
  down: string;
  downUnit: "percent" | "amount";
  rate: string;
  term: string;
  termUnit: "years" | "months";
  month: string;
  year: string;
  tax: string;
  insurance: string;
  other: string;
  extraMonthly: string;
  extraYearly: string;
  oneTime: string;
  oneTimeAt: string;
}

const EXTRAS = { tax: "", insurance: "", other: "", extraMonthly: "", extraYearly: "", oneTime: "", oneTimeAt: "12" };

function defaults(): Record<LoanType, Form> {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const start = { month: String(next.getMonth()), year: String(next.getFullYear()) };
  return {
    mortgage: { price: "350,000", down: "20", downUnit: "percent", rate: "6.5", term: "30", termUnit: "years", ...start, ...EXTRAS },
    auto: { price: "30,000", down: "3,000", downUnit: "amount", rate: "7", term: "60", termUnit: "months", ...start, ...EXTRAS },
    personal: { price: "10,000", down: "0", downUnit: "amount", rate: "11", term: "3", termUnit: "years", ...start, ...EXTRAS },
  };
}

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR"].map((value) => ({ value, label: value }));
const MONTH_ITEMS = MONTH_NAMES.map((label, i) => ({ value: String(i), label }));
const KEY = "freetoolshed-loan-calculator";

interface Saved {
  type: LoanType;
  currency: string;
  forms: Record<LoanType, Form>;
}

function load(): Saved {
  const base: Saved = { type: "mortgage", currency: "USD", forms: defaults() };
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Saved> | null;
    if (!data) return base;
    const forms = { ...base.forms };
    for (const type of ["mortgage", "auto", "personal"] as const) {
      const stored: Partial<Form> = data.forms?.[type] ?? {};
      const clean = Object.entries(stored).filter(([key, value]) => key in base.forms[type] && typeof value === "string");
      forms[type] = { ...forms[type], ...Object.fromEntries(clean) };
    }
    return {
      type: data.type && data.type in forms ? data.type : base.type,
      currency: CURRENCIES.some((item) => item.value === data.currency) ? (data.currency as string) : base.currency,
      forms,
    };
  } catch {
    return base;
  }
}

/** Blank optional amounts count as 0. */
const optional = (text: string) => (text.trim() ? readAmount(text) : 0);

interface Loan {
  input: LoanInput;
  down: number;
  otherCosts: { label: string; amount: number }[];
}

function readForm(form: Form, type: LoanType): Loan | { error: string } {
  const price = readAmount(form.price);
  const rate = readAmount(form.rate);
  const term = readAmount(form.term);
  const months = Math.round(form.termUnit === "years" ? term * 12 : term);
  const year = Number(form.year);
  if (!(price > 0)) return { error: `Enter ${type === "personal" ? "the amount you want to borrow" : "the price"}.` };
  if (!(rate >= 0 && rate <= 100)) return { error: "Enter a yearly interest rate from 0 to 100." };
  if (!(months >= 1 && months <= 600)) return { error: "Enter a term from 1 month to 50 years." };
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return { error: "Enter the year of the first payment, such as 2026." };
  const downValue = type === "personal" ? 0 : optional(form.down);
  const down = form.downUnit === "percent" ? (price * downValue) / 100 : downValue;
  if (!(down >= 0)) return { error: "Enter the down payment as a number, or leave it empty." };
  if (down >= price) return { error: "The down payment covers the whole price, so there is nothing to borrow." };
  const amounts = {
    extraMonthly: optional(form.extraMonthly),
    extraYearly: optional(form.extraYearly),
    oneTime: optional(form.oneTime),
  };
  const costs = type === "mortgage" ? [optional(form.tax) / 12, optional(form.insurance) / 12, optional(form.other)] : [0, 0, 0];
  if ([...Object.values(amounts), ...costs].some((value) => !(value >= 0))) {
    return { error: "Extra payments and other costs have to be numbers of 0 or more." };
  }
  const oneTimeAt = Number(form.oneTimeAt);
  if (amounts.oneTime > 0 && !(Number.isInteger(oneTimeAt) && oneTimeAt >= 1 && oneTimeAt <= months)) {
    return { error: `The one-time payment has to go with a payment number from 1 to ${months}.` };
  }
  return {
    input: {
      principal: price - down,
      annualRate: rate,
      months,
      firstPayment: { year, month: Number(form.month) },
      ...amounts,
      oneTimeAt,
    },
    down,
    otherCosts: ["Property tax", "Home insurance", "Other costs"]
      .map((label, i) => ({ label, amount: costs[i] }))
      .filter(({ amount }) => amount > 0),
  };
}

const monthOf = (payment: Payment) => `${MONTH_NAMES[payment.month]} ${payment.year}`;

export function LoanCalculator() {
  const [saved, setSaved] = useState(load);
  const { type, currency, forms } = saved;
  const form = forms[type];

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // Nothing is lost if storage is off.
    }
  }, [saved]);

  const set = (changes: Partial<Form>) =>
    setSaved({ ...saved, forms: { ...forms, [type]: { ...form, ...changes } } });

  const money = useMemo(() => {
    const exact = new Intl.NumberFormat("en-US", { style: "currency", currency });
    return (value: number) => exact.format(value);
  }, [currency]);
  const whole = useMemo(() => {
    const rounded = new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 });
    return (value: number) => rounded.format(value);
  }, [currency]);

  const loan = useMemo(() => readForm(form, type), [form, type]);
  const result = useMemo(() => {
    if ("error" in loan) return null;
    const schedule = buildSchedule(loan.input);
    const hasExtra = schedule.payments.some((payment) => payment.extra > 0);
    const plain = hasExtra ? buildSchedule({ ...loan.input, extraMonthly: 0, extraYearly: 0, oneTime: 0 }) : schedule;
    return { schedule, plain, hasExtra };
  }, [loan]);

  const text = (key: keyof Form, label: string, hint?: string, placeholder?: string) => (
    <Field label={label} htmlFor={`loan-${key}`} hint={hint}>
      <Input
        id={`loan-${key}`}
        value={form[key]}
        onChange={(event) => set({ [key]: event.target.value })}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        className="tabular-nums"
      />
    </Field>
  );

  const last = result?.schedule.payments[result.schedule.payments.length - 1];
  const extraCosts = "error" in loan ? [] : loan.otherCosts;
  const monthlyCost = result ? result.schedule.monthly + extraCosts.reduce((sum, cost) => sum + cost.amount, 0) : 0;

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented
            label="Kind of loan"
            value={type}
            onValueChange={(next) => setSaved({ ...saved, type: next })}
            options={[
              { value: "mortgage", label: "Mortgage" },
              { value: "auto", label: "Auto" },
              { value: "personal", label: "Personal" },
            ]}
          />
          <div className="flex items-center gap-2 sm:ml-auto">
            <Select
              items={CURRENCIES}
              value={currency}
              onValueChange={(next) => next && setSaved({ ...saved, currency: next })}
            >
              <SelectTrigger aria-label="Currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              onClick={() => setSaved({ ...saved, forms: { ...forms, [type]: defaults()[type] } })}
            >
              Reset example
            </Button>
          </div>
        </WorkspaceBar>

        <div className="grid lg:grid-cols-[21rem_minmax(0,1fr)]">
          <form
            className="space-y-4 border-b border-border p-4 sm:p-5 lg:border-r lg:border-b-0"
            onSubmit={(event) => event.preventDefault()}
          >
            {text("price", type === "mortgage" ? "Home price" : type === "auto" ? "Vehicle price" : "Amount to borrow")}
            {type !== "personal" && (
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">{text("down", type === "auto" ? "Down payment and trade-in" : "Down payment")}</div>
                <Segmented
                  label="Down payment unit"
                  value={form.downUnit}
                  onValueChange={(downUnit) => {
                    // Keep the same down payment when the unit changes.
                    const price = readAmount(form.price);
                    const down = readAmount(form.down);
                    const value = downUnit === "percent" ? (down / price) * 100 : (down * price) / 100;
                    const changed = downUnit !== form.downUnit && Number.isFinite(value);
                    set({ downUnit, down: changed ? String(Number(value.toFixed(2))) : form.down });
                  }}
                  options={[
                    { value: "percent", label: "%" },
                    { value: "amount", label: "Amount" },
                  ]}
                />
              </div>
            )}
            {text("rate", "Interest rate, % per year")}
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">{text("term", "Term")}</div>
              <Segmented
                label="Term unit"
                value={form.termUnit}
                onValueChange={(termUnit) => {
                  const term = readAmount(form.term);
                  const value = termUnit === "years" ? term / 12 : term * 12;
                  const changed = termUnit !== form.termUnit && Number.isFinite(value);
                  set({ termUnit, term: changed ? String(Number(value.toFixed(2))) : form.term });
                }}
                options={[
                  { value: "years", label: "Years" },
                  { value: "months", label: "Months" },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="First payment" htmlFor="loan-month">
                <Select items={MONTH_ITEMS} value={form.month} onValueChange={(month) => month && set({ month })}>
                  <SelectTrigger id="loan-month" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {text("year", "Year")}
            </div>

            <fieldset className="space-y-4 border-t border-border pt-4">
              <legend className="sr-only">Extra payments</legend>
              <h2 className="text-sm font-semibold" aria-hidden="true">
                Extra payments
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {text("extraMonthly", "Every month", undefined, "0")}
                {text("extraYearly", "Once a year", undefined, "0")}
                {text("oneTime", "One time", undefined, "0")}
                {text("oneTimeAt", "With payment no.")}
              </div>
            </fieldset>

            {type === "mortgage" && (
              <fieldset className="space-y-4 border-t border-border pt-4">
                <legend className="sr-only">Other housing costs</legend>
                <h2 className="text-sm font-semibold" aria-hidden="true">
                  Other housing costs
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  {text("tax", "Tax per year", undefined, "0")}
                  {text("insurance", "Insurance per year", undefined, "0")}
                </div>
                {text("other", "Other per month", "Such as association fees or mortgage insurance.", "0")}
              </fieldset>
            )}
          </form>

          <div className="min-w-0 space-y-6 p-4 sm:p-5">
            {"error" in loan ? (
              <Notice tone="error">{loan.error}</Notice>
            ) : (
              result &&
              last && (
                <>
                  <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Stat emphasis label="Monthly payment" value={money(result.schedule.monthly)} />
                    <Stat label="Loan amount" value={money(loan.input.principal)} />
                    <Stat label="Total interest" value={money(result.schedule.totalInterest)} />
                    <Stat label="Paid off in" value={monthOf(last)} />
                  </div>

                  {extraCosts.length > 0 && (
                    <p className="text-sm text-muted-foreground">
                      With {extraCosts.map((cost) => `${cost.label.toLowerCase()} (${money(cost.amount)})`).join(", ")}, the
                      monthly cost is <strong className="font-semibold text-foreground">{money(monthlyCost)}</strong>.
                    </p>
                  )}
                  {result.hasExtra && (
                    <Notice tone="success">
                      Extra payments save an estimated{" "}
                      <strong>{money(result.plain.totalInterest - result.schedule.totalInterest)}</strong> in interest
                      {result.plain.payments.length > result.schedule.payments.length && (
                        <>
                          {" "}
                          and end the loan{" "}
                          <strong>{formatMonths(result.plain.payments.length - result.schedule.payments.length)}</strong> sooner
                        </>
                      )}
                      .
                    </Notice>
                  )}

                  <BalanceChart
                    principal={loan.input.principal}
                    payments={result.schedule.payments}
                    plain={result.hasExtra ? result.plain.payments : null}
                    money={whole}
                  />

                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-semibold">Payment schedule</h2>
                      <Button
                        variant="outline"
                        onClick={() => downloadText(scheduleCsv(result.schedule.payments), "loan-schedule.csv", "text/csv")}
                      >
                        <Download /> Save CSV
                      </Button>
                    </div>
                    <ScheduleTable payments={result.schedule.payments} money={money} />
                  </section>
                  <p className="text-sm text-muted-foreground">
                    These are estimates for a fixed-rate loan. Your lender&apos;s figures can differ.
                  </p>
                </>
              )
            )}
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

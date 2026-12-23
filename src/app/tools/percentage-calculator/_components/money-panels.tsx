"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Field, Notice, Stat } from "@/components/shared/workspace";
import { discount, pricing, readNumber, show, showMoney, tip, type PriceKnown } from "@/lib/percentage-calculator/percent";

function NumberField({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={value.trim() !== "" && Number.isNaN(readNumber(value))}
        inputMode="decimal"
        autoComplete="off"
        className="h-9 text-base tabular-nums md:text-base"
      />
    </Field>
  );
}

function Panel({ inputs, children }: { inputs: ReactNode; children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-4 border-b border-border p-4 sm:p-6 lg:border-r lg:border-b-0">{inputs}</div>
      <div className="min-w-0 space-y-5 p-4 sm:p-6" aria-live="polite">
        {children}
      </div>
    </div>
  );
}

function Working({ lines }: { lines: string[] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold">Working</h2>
      <ol className="mt-1 text-sm leading-relaxed text-muted-foreground tabular-nums">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </div>
  );
}

/** Blank optional numbers count as 0. */
const optional = (text: string) => (text.trim() ? readNumber(text) : 0);

export function DiscountPanel() {
  const [price, setPrice] = useState("120");
  const [first, setFirst] = useState("25");
  const [second, setSecond] = useState("");
  const [tax, setTax] = useState("");
  const values = [readNumber(price), optional(first), optional(second), optional(tax)];
  const [p, d1, d2, t] = values;
  const problem = values.some(Number.isNaN)
    ? "Enter the price and the discount as numbers."
    : values.some((value) => value < 0)
      ? "These numbers have to be 0 or more."
      : d1 > 100 || d2 > 100
        ? "A discount can't be more than 100%."
        : "";
  const result = problem ? null : discount(p, [d1, d2], t);
  const afterFirst = p * (1 - d1 / 100);

  return (
    <Panel
      inputs={
        <>
          <NumberField id="discount-price" label="Price" value={price} onChange={setPrice} />
          <NumberField id="discount-first" label="Discount, %" value={first} onChange={setFirst} />
          <div className="flex flex-wrap gap-1.5">
            {["10", "15", "20", "25", "30", "50"].map((value) => (
              <Button key={value} type="button" size="sm" variant={first === value ? "secondary" : "outline"} onClick={() => setFirst(value)}>
                {value}%
              </Button>
            ))}
          </div>
          <NumberField id="discount-second" label="Second discount, %" value={second} onChange={setSecond} hint="Optional, such as a coupon on top of a sale." />
          <NumberField id="discount-tax" label="Sales tax, %" value={tax} onChange={setTax} hint="Optional. Added after the discounts." />
        </>
      }
    >
      {result ? (
        <>
          <div className="grid gap-5 sm:grid-cols-3">
            <Stat emphasis label="You pay" value={showMoney(result.total)} />
            <Stat label="You save" value={showMoney(result.saved)} />
            {d2 > 0 && <Stat label="Combined discount" value={`${show(result.effective, 2)}%`} />}
            {t > 0 && <Stat label="Tax" value={showMoney(result.tax)} />}
          </div>
          <Working
            lines={[
              `${show(p)} × (1 − ${show(d1 / 100)}) = ${showMoney(afterFirst)}`,
              ...(d2 > 0 ? [`${showMoney(afterFirst)} × (1 − ${show(d2 / 100)}) = ${showMoney(result.beforeTax)}`] : []),
              ...(t > 0 ? [`${showMoney(result.beforeTax)} × (1 + ${show(t / 100)}) = ${showMoney(result.total)}`] : []),
            ]}
          />
        </>
      ) : (
        <Notice tone="error">{problem}</Notice>
      )}
    </Panel>
  );
}

export function TipPanel() {
  const [bill, setBill] = useState("64.50");
  const [percent, setPercent] = useState("18");
  const [people, setPeople] = useState("2");
  const [round, setRound] = useState(false);
  const b = readNumber(bill);
  const p = optional(percent);
  const n = readNumber(people);
  const problem = !(b >= 0)
    ? "Enter the bill as a number."
    : !(p >= 0)
      ? "Enter the tip as a percentage of 0 or more."
      : !(Number.isInteger(n) && n >= 1 && n <= 1000)
        ? "Enter a whole number of people, 1 or more."
        : "";
  const result = problem ? null : tip(b, p, n, round);

  return (
    <Panel
      inputs={
        <>
          <NumberField id="tip-bill" label="Bill" value={bill} onChange={setBill} />
          <NumberField id="tip-percent" label="Tip, %" value={percent} onChange={setPercent} />
          <div className="flex flex-wrap gap-1.5">
            {["10", "15", "18", "20", "25"].map((value) => (
              <Button key={value} type="button" size="sm" variant={percent === value ? "secondary" : "outline"} onClick={() => setPercent(value)}>
                {value}%
              </Button>
            ))}
          </div>
          <NumberField id="tip-people" label="People" value={people} onChange={setPeople} />
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <Switch checked={round} onCheckedChange={setRound} />
            Round each share up to a whole amount
          </label>
        </>
      }
    >
      {result ? (
        <>
          <div className="grid gap-5 sm:grid-cols-3">
            <Stat emphasis label={n === 1 ? "Total to pay" : "Each person pays"} value={showMoney(result.perPerson)} />
            <Stat label="Tip" value={showMoney(result.tip)} />
            <Stat label="Total with tip" value={showMoney(result.total)} />
          </div>
          <Working
            lines={[
              `${showMoney(b)} × ${show(p / 100)} = ${showMoney((b * p) / 100)} tip`,
              `${showMoney(b)} + ${showMoney((b * p) / 100)} = ${showMoney(b + (b * p) / 100)}`,
              ...(n > 1 ? [`${showMoney(b + (b * p) / 100)} ÷ ${n} = ${showMoney(result.perPerson)} each, rounded up`] : []),
            ]}
          />
          {Math.abs(result.tipPercent - p) >= 0.05 && (
            <p className="text-sm text-muted-foreground">After rounding, the tip comes to {show(result.tipPercent, 1)}%.</p>
          )}
        </>
      ) : (
        <Notice tone="error">{problem}</Notice>
      )}
    </Panel>
  );
}

const KNOWN: Record<PriceKnown, string> = { price: "Selling price", markup: "Markup, %", margin: "Margin, %" };

export function PricingPanel() {
  const [cost, setCost] = useState("80");
  const [known, setKnown] = useState<PriceKnown>("price");
  const [value, setValue] = useState("100");
  const c = readNumber(cost);
  const v = readNumber(value);
  const result = Number.isNaN(c) || Number.isNaN(v) ? { error: "Enter both boxes as numbers." } : pricing(c, known, v);

  return (
    <Panel
      inputs={
        <>
          <NumberField id="pricing-cost" label="Cost" value={cost} onChange={setCost} hint="What you pay for the item." />
          <div className="space-y-1.5">
            <p className="text-sm font-medium">What else do you know?</p>
            <Segmented
              label="What else do you know?"
              value={known}
              onValueChange={(next) => {
                // Carry the current answer over, so switching never changes the result.
                if (!("error" in result)) setValue(String(Number(result[next].toFixed(4))));
                setKnown(next);
              }}
              options={[
                { value: "price", label: "Price" },
                { value: "markup", label: "Markup" },
                { value: "margin", label: "Margin" },
              ]}
            />
          </div>
          <NumberField id="pricing-value" label={KNOWN[known]} value={value} onChange={setValue} />
        </>
      }
    >
      {"error" in result ? (
        <Notice tone="error">{result.error}</Notice>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-4">
            <Stat emphasis={known !== "price"} label="Selling price" value={showMoney(result.price)} />
            <Stat label="Profit" value={showMoney(result.profit)} />
            <Stat emphasis={known === "price"} label="Markup" value={`${show(result.markup, 2)}%`} />
            <Stat emphasis={known === "price"} label="Margin" value={`${show(result.margin, 2)}%`} />
          </div>
          <Working
            lines={[
              ...(known === "markup" ? [`Price: ${showMoney(c)} × (1 + ${show(v / 100)}) = ${showMoney(result.price)}`] : []),
              ...(known === "margin" ? [`Price: ${showMoney(c)} ÷ (1 − ${show(v / 100)}) = ${showMoney(result.price)}`] : []),
              `Profit: ${showMoney(result.price)} − ${showMoney(c)} = ${showMoney(result.profit)}`,
              `Markup: ${showMoney(result.profit)} ÷ cost ${showMoney(c)} × 100 = ${show(result.markup, 2)}%`,
              `Margin: ${showMoney(result.profit)} ÷ price ${showMoney(result.price)} × 100 = ${show(result.margin, 2)}%`,
            ]}
          />
        </>
      )}
    </Panel>
  );
}

"use client";

import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Workspace, WorkspaceBar } from "@/components/shared/workspace";
import {
  adjust,
  change,
  difference,
  original,
  percentOf,
  readNumber,
  show,
  whatPercent,
  wholeFrom,
  type Outcome,
} from "@/lib/percentage-calculator/percent";
import { DiscountPanel, PricingPanel, TipPanel } from "./money-panels";

const GUIDE: ToolGuideSection[] = [
  { title: "Fill in a sentence", content: "Every line is its own question. Type in the blanks and the answer appears at the end of the line, with the steps below it." },
  { title: "Up, down and back again", content: "Use the last sentences to raise or lower a number by a percentage, or to find what it was before the change." },
  { title: "Discount and tip", content: "Discounts are taken one after the other and tax is added last. Tips are split so that the shares always cover the bill." },
  { title: "Markup and margin", content: "Enter the cost, then the price, the markup or the margin. The other figures follow." },
];

type Tab = "percent" | "discount" | "tip" | "pricing";

export function PercentageCalculator() {
  const [tab, setTab] = useState<Tab>("percent");
  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented
            label="What to work out"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: "percent", label: "Percentages" },
              { value: "discount", label: "Discount" },
              { value: "tip", label: "Tip" },
              { value: "pricing", label: "Markup and margin" },
            ]}
          />
        </WorkspaceBar>
        {/* Kept mounted, so switching tabs never loses what was typed. */}
        <div hidden={tab !== "percent"}>
          <Questions />
        </div>
        <div hidden={tab !== "discount"}>
          <DiscountPanel />
        </div>
        <div hidden={tab !== "tip"}>
          <TipPanel />
        </div>
        <div hidden={tab !== "pricing"}>
          <PricingPanel />
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function Questions() {
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [before, setBefore] = useState<"up" | "down">("up");
  return (
    <div className="divide-y divide-border">
      <Question
        initial={["15", "80"]}
        labels={["Percentage", "Number"]}
        solve={percentOf}
        sentence={(a, b) => <>What is {a} % of {b} ?</>}
      />
      <Question
        initial={["12", "80"]}
        labels={["Part", "Whole"]}
        solve={whatPercent}
        sentence={(a, b) => <>{a} is what percent of {b} ?</>}
      />
      <Question
        initial={["12", "15"]}
        labels={["Part", "Percentage"]}
        solve={wholeFrom}
        sentence={(a, b) => <>{a} is {b} % of what number?</>}
      />
      <Question
        initial={["80", "100"]}
        labels={["Old number", "New number"]}
        solve={change}
        sentence={(a, b) => <>What is the percentage change from {a} to {b} ?</>}
      />
      <Question
        initial={["80", "25"]}
        labels={["Number", "Percentage"]}
        solve={(a, b) => adjust(a, b, direction)}
        sentence={(a, b) => (
          <>
            What is {a} <Direction value={direction} onChange={setDirection} labels={["increased", "decreased"]} /> by {b} % ?
          </>
        )}
      />
      <Question
        initial={["100", "25"]}
        labels={["Number now", "Percentage"]}
        solve={(a, b) => original(a, b, before)}
        sentence={(a, b) => (
          <>
            {a} is the result of {b} % <Direction value={before} onChange={setBefore} labels={["added", "taken off"]} />. What
            was the original?
          </>
        )}
      />
      <Question
        initial={["40", "60"]}
        labels={["First number", "Second number"]}
        solve={difference}
        sentence={(a, b) => <>What is the percentage difference between {a} and {b} ?</>}
      />
    </div>
  );
}

function Direction({
  value,
  onChange,
  labels,
}: {
  value: "up" | "down";
  onChange: (value: "up" | "down") => void;
  labels: [string, string];
}) {
  return (
    <Segmented
      label="Direction"
      value={value}
      onValueChange={onChange}
      options={[
        { value: "up", label: labels[0] },
        { value: "down", label: labels[1] },
      ]}
    />
  );
}

function Question({
  initial,
  labels,
  solve,
  sentence,
}: {
  initial: [string, string];
  labels: [string, string];
  solve: (a: number, b: number) => Outcome;
  sentence: (a: ReactNode, b: ReactNode) => ReactNode;
}) {
  const [texts, setTexts] = useState(initial);
  const [a, b] = texts.map(readNumber);
  const empty = texts.some((text) => !text.trim());
  const unreadable = !empty && (Number.isNaN(a) || Number.isNaN(b));
  const outcome = empty || unreadable ? null : solve(a, b);

  const blank = (index: 0 | 1) => (
    <Input
      aria-label={labels[index]}
      aria-invalid={texts[index].trim() !== "" && Number.isNaN(index ? b : a)}
      value={texts[index]}
      onChange={(event) => setTexts(index ? [texts[0], event.target.value] : [event.target.value, texts[1]])}
      onFocus={(event) => event.target.select()}
      inputMode="decimal"
      autoComplete="off"
      className="h-9 w-24 text-center text-base font-semibold tabular-nums md:text-base"
    />
  );

  return (
    <div className="grid gap-x-8 gap-y-3 p-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-base">{sentence(blank(0), blank(1))}</div>
      <div className="flex min-h-14 items-start justify-between gap-3" aria-live="polite">
        {outcome && "value" in outcome ? (
          <>
            <div className="min-w-0">
              <p className="font-heading text-2xl font-semibold break-words text-brand tabular-nums">
                {show(outcome.value)}
                {outcome.unit === "percent" && "%"}
                {outcome.note && <span className="ml-2 font-sans text-sm font-normal text-muted-foreground">{outcome.note}</span>}
              </p>
              <ol className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                {outcome.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <CopyButton iconOnly variant="ghost" label="Copy answer" text={`${Number(outcome.value.toPrecision(12))}${outcome.unit === "percent" ? "%" : ""}`} />
          </>
        ) : (
          <p className={unreadable || outcome ? "text-sm text-pink-600 dark:text-pink-400" : "text-sm text-muted-foreground"}>
            {outcome && "error" in outcome ? outcome.error : unreadable ? "Use plain numbers, such as 80 or 12.5." : "Fill in both blanks."}
          </p>
        )}
      </div>
    </div>
  );
}

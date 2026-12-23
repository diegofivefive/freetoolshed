"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Stat, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import {
  addWorkdays,
  ageOn,
  countDays,
  difference,
  formatDate,
  parseHolidays,
  parseIso,
  shift,
  toDayNumber,
  toIso,
  today,
  addMonths,
  WEEKDAYS,
  type CivilDate,
  type Span,
  type WorkWeek,
} from "@/lib/date-calculator/dates";

const GUIDE: ToolGuideSection[] = [
  { title: "Days between", content: "Set two dates in either order. Tick the box to count the last day as well, for example for days of leave or a hotel booking counted in days." },
  { title: "Add or subtract", content: "Years and months are applied first, then weeks and days. If the target month is too short, the date moves to its last day." },
  { title: "Business days", content: "Choose your weekend days, and list holidays one per line, such as 2026-12-25. A name after the date is fine." },
  { title: "Age", content: "Enter a date of birth. Change the second date to find an age in the past or future." },
];

type Tab = "between" | "shift" | "business" | "age";

const plural = (count: number, unit: string) => `${count.toLocaleString("en-US")} ${unit}${Math.abs(count) === 1 ? "" : "s"}`;
const listParts = (parts: [number, string][]) => {
  const shown = parts.filter(([count]) => count > 0).map(([count, unit]) => plural(count, unit));
  return shown.length === 0 ? "0 days" : shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
};

function DateField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex gap-2">
        <Input id={id} type="date" min="0001-01-01" max="9999-12-31" value={value} onChange={(event) => onChange(event.target.value)} className="h-9 min-w-0 flex-1 tabular-nums" />
        <Button type="button" variant="outline" className="h-9" onClick={() => onChange(toIso(today()))}>
          Today
        </Button>
      </div>
    </Field>
  );
}

function Panel({ inputs, children }: { inputs: ReactNode; children: ReactNode }) {
  return (
    <div className="grid lg:min-h-[26rem] lg:grid-cols-[23rem_minmax(0,1fr)]">
      <div className="space-y-4 border-b border-border p-4 sm:p-6 lg:border-r lg:border-b-0">{inputs}</div>
      <div className="min-w-0 space-y-5 p-4 sm:p-6" aria-live="polite">
        {children}
      </div>
    </div>
  );
}

function Headline({ label, children, copy }: { label: ReactNode; children: ReactNode; copy: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-heading text-3xl font-semibold break-words text-brand tabular-nums sm:text-4xl">{children}</p>
      </div>
      <CopyButton text={copy} label="Copy" />
    </div>
  );
}

const MISSING = "Enter a full date in both boxes.";

export function DateCalculator() {
  const [tab, setTab] = useState<Tab>("between");
  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented
            label="What to work out"
            value={tab}
            onValueChange={setTab}
            options={[
              { value: "between", label: "Days between" },
              { value: "shift", label: "Add or subtract" },
              { value: "business", label: "Business days" },
              { value: "age", label: "Age" },
            ]}
          />
        </WorkspaceBar>
        <div hidden={tab !== "between"}>
          <Between />
        </div>
        <div hidden={tab !== "shift"}>
          <Shift />
        </div>
        <div hidden={tab !== "business"}>
          <Business />
        </div>
        <div hidden={tab !== "age"}>
          <AgePanel />
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

const NO_WEEK: WorkWeek = { weekend: [0, 6], holidays: new Set() };

/** The two dates in order. */
function ordered(a: CivilDate, b: CivilDate): [CivilDate, CivilDate] {
  return toDayNumber(a) <= toDayNumber(b) ? [a, b] : [b, a];
}

function Between() {
  const [from, setFrom] = useState(() => toIso(today()));
  const [to, setTo] = useState(() => toIso(addMonths(today(), 3)));
  const [includeEnd, setIncludeEnd] = useState(false);
  const a = parseIso(from);
  const b = parseIso(to);
  let body: ReactNode = <Notice>{MISSING}</Notice>;
  if (a && b) {
    const [first, last] = ordered(a, b);
    const count = countDays(first, last, includeEnd, NO_WEEK);
    const end = includeEnd ? shift(last, { years: 0, months: 0, weeks: 0, days: 1 }, 1).date : last;
    const parts = difference(first, end);
    const headline = plural(count.total, "day");
    body = (
      <>
        <Headline label={`${formatDate(first)} to ${formatDate(last)}`} copy={headline}>
          {headline}
        </Headline>
        <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
          <Stat label="In years, months and days" value={listParts([[parts.years, "year"], [parts.months, "month"], [parts.days, "day"]])} />
          <Stat label="In weeks" value={listParts([[Math.floor(count.total / 7), "week"], [count.total % 7, "day"]])} />
          <Stat label="Monday to Friday" value={plural(count.workdays, "day")} />
          <Stat label="Saturdays and Sundays" value={plural(count.weekendDays, "day")} />
        </div>
        {toDayNumber(a) > toDayNumber(b) && <p className="text-sm text-muted-foreground">The second date is earlier, so they were swapped.</p>}
      </>
    );
  }
  return (
    <Panel
      inputs={
        <>
          <DateField id="between-from" label="From" value={from} onChange={setFrom} />
          <DateField id="between-to" label="To" value={to} onChange={setTo} />
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <Switch checked={includeEnd} onCheckedChange={setIncludeEnd} />
            Count the last day too
          </label>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFrom(to);
              setTo(from);
            }}
          >
            <ArrowLeftRight /> Swap dates
          </Button>
        </>
      }
    >
      {body}
    </Panel>
  );
}

const readCount = (text: string, max: number) => {
  if (!text.trim()) return 0;
  const value = Number(text.replace(/,/g, ""));
  return Number.isInteger(value) && value >= 0 && value <= max ? value : NaN;
};

function Shift() {
  const [start, setStart] = useState(() => toIso(today()));
  const [direction, setDirection] = useState<"add" | "subtract">("add");
  const [texts, setTexts] = useState({ years: "", months: "", weeks: "", days: "30" });
  const date = parseIso(start);
  const span = Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, readCount(text, 100000)])) as unknown as Span;
  const valid = Object.values(span).every((value) => !Number.isNaN(value));
  const result = date && valid ? shift(date, span, direction === "add" ? 1 : -1) : null;
  const inRange = result && result.date.year >= 1 && result.date.year <= 9999;

  return (
    <Panel
      inputs={
        <>
          <DateField id="shift-start" label="Start date" value={start} onChange={setStart} />
          <Segmented
            label="Direction"
            value={direction}
            onValueChange={setDirection}
            options={[
              { value: "add", label: "Add" },
              { value: "subtract", label: "Subtract" },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            {(["years", "months", "weeks", "days"] as const).map((unit) => (
              <Field key={unit} label={unit[0].toUpperCase() + unit.slice(1)} htmlFor={`shift-${unit}`}>
                <Input
                  id={`shift-${unit}`}
                  value={texts[unit]}
                  placeholder="0"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={Number.isNaN(span[unit])}
                  onChange={(event) => setTexts({ ...texts, [unit]: event.target.value })}
                  className="h-9 tabular-nums"
                />
              </Field>
            ))}
          </div>
        </>
      }
    >
      {!date ? (
        <Notice>Enter a full start date.</Notice>
      ) : !valid ? (
        <Notice tone="error">Use whole numbers from 0 to 100,000.</Notice>
      ) : !result || !inRange ? (
        <Notice tone="error">The result is outside the years 1 to 9999. Use a smaller number.</Notice>
      ) : (
        <>
          <Headline
            label={`${listParts([[span.years, "year"], [span.months, "month"], [span.weeks, "week"], [span.days, "day"]])} ${direction === "add" ? "after" : "before"} ${formatDate(date)}`}
            copy={formatDate(result.date)}
          >
            {formatDate(result.date)}
          </Headline>
          {result.clamped && (
            <Notice>That month has no day {date.day}, so the last day of the month was used{span.weeks || span.days ? " before adding the weeks and days" : ""}.</Notice>
          )}
          <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
            <Stat label="Total days moved" value={plural(Math.abs(toDayNumber(result.date) - toDayNumber(date)), "day")} />
            <Stat label="As YYYY-MM-DD" value={toIso(result.date)} />
          </div>
        </>
      )}
    </Panel>
  );
}

function Business() {
  const [mode, setMode] = useState<"count" | "add">("count");
  const [from, setFrom] = useState(() => toIso(today()));
  const [to, setTo] = useState(() => toIso(addMonths(today(), 1)));
  const [includeEnd, setIncludeEnd] = useState(true);
  const [count, setCount] = useState("10");
  const [direction, setDirection] = useState<"after" | "before">("after");
  const [weekend, setWeekend] = useState<number[]>([0, 6]);
  const [holidayText, setHolidayText] = useState("");
  const { days: holidays, problems } = parseHolidays(holidayText);
  const week: WorkWeek = { weekend, holidays };
  const a = parseIso(from);
  const b = parseIso(to);
  const amount = readCount(count, 20000);

  const results = (): ReactNode => {
    if (mode === "count") {
      if (!a || !b) return <Notice>{MISSING}</Notice>;
      const [first, last] = ordered(a, b);
      const result = countDays(first, last, includeEnd, week);
      const headline = plural(result.workdays, "business day");
      return (
        <>
          <Headline label={`${formatDate(first)} to ${formatDate(last)}`} copy={headline}>
            {headline}
          </Headline>
          <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-3">
            <Stat label="All days" value={result.total.toLocaleString("en-US")} />
            <Stat label="Weekend days" value={result.weekendDays.toLocaleString("en-US")} />
            <Stat label="Holidays on working days" value={result.holidays} />
          </div>
        </>
      );
    }
    if (!a) return <Notice>Enter a full start date.</Notice>;
    if (Number.isNaN(amount)) return <Notice tone="error">Enter a whole number of business days, up to 20,000.</Notice>;
    const date = addWorkdays(a, direction === "after" ? amount : -amount, week);
    if (!date) return <Notice tone="error">Every day is marked as a weekend. Leave at least one working day.</Notice>;
    return (
      <>
        <Headline label={`${plural(amount, "business day")} ${direction} ${formatDate(a)}`} copy={formatDate(date)}>
          {formatDate(date)}
        </Headline>
        <div className="border-t border-border pt-5">
          <Stat label="Calendar days" value={Math.abs(toDayNumber(date) - toDayNumber(a)).toLocaleString("en-US")} />
        </div>
      </>
    );
  };

  return (
    <Panel
      inputs={
        <>
          <Segmented
            label="Business day question"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "count", label: "Count them" },
              { value: "add", label: "Find a date" },
            ]}
          />
          <DateField id="business-from" label={mode === "count" ? "From" : "Start date"} value={from} onChange={setFrom} />
          {mode === "count" ? (
            <>
              <DateField id="business-to" label="To" value={to} onChange={setTo} />
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <Switch checked={includeEnd} onCheckedChange={setIncludeEnd} />
                Count the last day too
              </label>
            </>
          ) : (
            <div className="flex items-end gap-2">
              <Field label="Business days" htmlFor="business-count" className="min-w-0 flex-1">
                <Input id="business-count" value={count} inputMode="numeric" autoComplete="off" onChange={(event) => setCount(event.target.value)} className="h-9 tabular-nums" />
              </Field>
              <Segmented
                label="Direction"
                value={direction}
                onValueChange={setDirection}
                options={[
                  { value: "after", label: "After" },
                  { value: "before", label: "Before" },
                ]}
              />
            </div>
          )}
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Weekend days</legend>
            <div className="flex flex-wrap gap-1 pt-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                const off = weekend.includes(day);
                return (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={off ? "secondary" : "outline"}
                    aria-pressed={off}
                    aria-label={WEEKDAYS[day]}
                    onClick={() => setWeekend(off ? weekend.filter((other) => other !== day) : [...weekend, day])}
                    className="px-2 aria-pressed:border-brand aria-pressed:text-brand"
                  >
                    {WEEKDAYS[day].slice(0, 3)}
                  </Button>
                );
              })}
            </div>
          </fieldset>
          <Field label="Holidays" htmlFor="business-holidays" hint="Optional. One per line, as YYYY-MM-DD or month/day/year.">
            <Textarea
              id="business-holidays"
              value={holidayText}
              onChange={(event) => setHolidayText(event.target.value)}
              placeholder={`${today().year}-12-25 Christmas`}
              spellCheck={false}
              className="min-h-24 font-mono"
            />
          </Field>
          {problems.length > 0 && (
            <Notice tone="error">
              Not a date: {problems.slice(0, 3).join(", ")}
              {problems.length > 3 && ` and ${problems.length - 3} more`}. Write it like 2026-12-25.
            </Notice>
          )}
        </>
      }
    >
      {results()}
    </Panel>
  );
}

function AgePanel() {
  const [birth, setBirth] = useState("");
  const [on, setOn] = useState(() => toIso(today()));
  const a = parseIso(birth);
  const b = parseIso(on);
  const age = a && b ? ageOn(a, b) : null;
  const headline = age ? listParts([[age.years, "year"], [age.months, "month"], [age.days, "day"]]) : "";
  return (
    <Panel
      inputs={
        <>
          <Field label="Date of birth" htmlFor="age-birth">
            <Input id="age-birth" type="date" min="0001-01-01" max="9999-12-31" value={birth} onChange={(event) => setBirth(event.target.value)} className="h-9 tabular-nums" />
          </Field>
          <DateField id="age-on" label="Age on" value={on} onChange={setOn} />
        </>
      }
    >
      {!a ? (
        <Notice>Enter a date of birth to see the exact age.</Notice>
      ) : !b ? (
        <Notice>Enter the date you want the age on.</Notice>
      ) : !age ? (
        <Notice tone="error">The date of birth is after the second date. Check the years.</Notice>
      ) : (
        <>
          <Headline label={`Born ${formatDate(a)}`} copy={headline}>
            {headline}
          </Headline>
          <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
            <Stat label="In days" value={age.totalDays.toLocaleString("en-US")} />
            <Stat label="In weeks" value={listParts([[Math.floor(age.totalDays / 7), "week"], [age.totalDays % 7, "day"]])} />
            <Stat label={`Turns ${age.turning} on`} value={formatDate(age.nextBirthday)} />
            <Stat label="Next birthday" value={age.daysToBirthday === 0 ? "Today" : `In ${plural(age.daysToBirthday, "day")}`} />
          </div>
        </>
      )}
    </Panel>
  );
}

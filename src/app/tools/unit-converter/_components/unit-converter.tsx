"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, Download, History, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace } from "@/components/shared/workspace";
import { downloadText } from "@/lib/download";
import { cn } from "@/lib/utils";
import { CATEGORIES, getCategory, getUnit } from "@/lib/unit-converter/categories";
import { convert, convertLines, formatValue, getFormula, getWarning, plain } from "@/lib/unit-converter/engine";
import { parseInput } from "@/lib/unit-converter/parse";
import { addRecent, loadSavedState, samePair, saveState, toggleFavorite } from "@/lib/unit-converter/storage";
import type { CategoryId, Precision, UnitDefinition, UnitPair } from "@/lib/unit-converter/types";
import { UnitPicker } from "./unit-picker";

const GUIDE: ToolGuideSection[] = [
  {
    title: "Type it the way you would say it",
    content:
      "The value box takes decimals, fractions (1/2, 1 3/4), scientific notation (1e3) and mixed amounts (5 ft 3 in, 7 lb 8 oz, 1h 30m). You can also type a whole question, such as 5 miles to km, and both units are set for you.",
  },
  {
    title: "Pick units",
    content:
      "Open either unit and start typing a name or symbol. The list shows the open category first, and a search looks through every category.",
  },
  {
    title: "Favorites and recents",
    content:
      "Press the star to keep the current pair. Favorites and your last few pairs appear under the result and are stored only in this browser.",
  },
  {
    title: "Many values at once",
    content:
      "Choose Many values and paste a column from a spreadsheet, one value per line. Copy the results back or save them as a CSV file.",
  },
];

const PRECISIONS: Record<string, string> = {
  auto: "Automatic",
  s3: "3 significant digits",
  s4: "4 significant digits",
  s6: "6 significant digits",
  s10: "10 significant digits",
  s15: "15 significant digits",
  d0: "Whole numbers",
  d1: "1 decimal place",
  d2: "2 decimal places",
  d3: "3 decimal places",
  d4: "4 decimal places",
  d6: "6 decimal places",
};

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((entry) => [entry.id, entry.label]));
const GROUPS = [
  { id: "everyday", label: "Everyday" },
  { id: "engineering", label: "Engineering and science" },
] as const;

function mustGetUnit(id: string): UnitDefinition {
  return getUnit(id) ?? CATEGORIES[0].units[0];
}

export function UnitConverter() {
  const [saved] = useState(loadSavedState);
  const [pair, setPair] = useState<UnitPair>(saved.current ?? { from: "foot", to: "meter" });
  const [text, setText] = useState("1");
  const [favorites, setFavorites] = useState(saved.favorites);
  const [recents, setRecents] = useState(saved.recents);
  const [precision, setPrecision] = useState<Precision>(
    saved.precision in PRECISIONS ? (saved.precision as Precision) : "auto",
  );
  const [view, setView] = useState<"all" | "many">("all");
  const [lines, setLines] = useState("");

  const from = mustGetUnit(pair.from);
  const to = mustGetUnit(pair.to);
  const category = getCategory(from.category);
  const parsed = parseInput(text, from.category);
  const value = parsed.ok ? parsed.value : undefined;
  const result = value === undefined ? undefined : convert(value, from, to);
  const warning = value === undefined ? undefined : getWarning(value, from);
  const isFavorite = favorites.some((item) => samePair(item, pair));

  useEffect(() => {
    saveState({ current: pair, favorites, recents, precision });
  }, [pair, favorites, recents, precision]);

  // A pair counts as recent once it has been left alone for a moment.
  useEffect(() => {
    if (value === undefined) return;
    const timer = setTimeout(() => setRecents((list) => addRecent(list, pair)), 1500);
    return () => clearTimeout(timer);
  }, [pair, value]);

  /** Units written in the box no longer apply once the unit is chosen by hand. */
  const dropUnitsFromText = () => {
    if (parsed.ok && parsed.from) setText(plain(parsed.value, "s15"));
  };

  const changeText = (next: string) => {
    setText(next);
    const read = parseInput(next, from.category);
    if (!read.ok || !read.from) return;
    const nextFrom = read.from;
    const sameCategory = nextFrom.category === from.category;
    let nextTo = read.to?.id ?? (sameCategory ? pair.to : getCategory(nextFrom.category).defaults[1]);
    if (!read.to && nextTo === nextFrom.id) {
      nextTo = getCategory(nextFrom.category).defaults.find((id) => id !== nextFrom.id) ?? nextTo;
    }
    setPair({ from: nextFrom.id, to: nextTo });
  };

  const changeCategory = (id: CategoryId) => {
    if (id === category.id) return;
    const [nextFrom, nextTo] = getCategory(id).defaults;
    dropUnitsFromText();
    setPair({ from: nextFrom, to: nextTo });
  };

  const changeUnit = (side: "from" | "to", unit: UnitDefinition) => {
    if (side === "from") dropUnitsFromText();
    const other = side === "from" ? to : from;
    if (unit.category !== from.category) {
      const partner = getCategory(unit.category).defaults.find((id) => id !== unit.id) ?? unit.id;
      if (side === "to") dropUnitsFromText();
      setPair(side === "from" ? { from: unit.id, to: partner } : { from: partner, to: unit.id });
      return;
    }
    if (unit.id === other.id) {
      setPair({ from: pair.to, to: pair.from });
      return;
    }
    setPair(side === "from" ? { from: unit.id, to: pair.to } : { from: pair.from, to: unit.id });
  };

  const swap = () => {
    dropUnitsFromText();
    setPair({ from: pair.to, to: pair.from });
  };

  const openPair = (next: UnitPair) => {
    dropUnitsFromText();
    setPair(next);
  };

  const rows = view === "many" ? convertLines(lines, from, to) : [];
  const unreadable = rows.filter((row) => row.result === undefined).length;

  return (
    <>
      <Workspace className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <nav aria-label="Unit categories" className="hidden border-r border-border bg-muted/40 p-3 lg:block">
          {GROUPS.map((group) => (
            <div key={group.id} className="mb-3 last:mb-0">
              <p className="px-2 pb-1 text-xs text-muted-foreground">{group.label}</p>
              {CATEGORIES.filter((entry) => entry.group === group.id).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  aria-current={entry.id === category.id ? "true" : undefined}
                  onClick={() => changeCategory(entry.id)}
                  className="block w-full cursor-pointer rounded-md px-2 py-1 text-left text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-primary aria-[current]:font-medium aria-[current]:text-primary-foreground"
                >
                  {entry.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="min-w-0">
          <div className="border-b border-border p-4 lg:hidden">
            <Field label="Category">
              <Select
                items={CATEGORY_LABELS}
                value={category.id}
                onValueChange={(id) => id && changeCategory(id as CategoryId)}
              >
                <SelectTrigger className="h-10 w-full" aria-label="Category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GROUPS.map((group) => (
                    <SelectGroup key={group.id}>
                      <SelectLabel>{group.label}</SelectLabel>
                      {CATEGORIES.filter((entry) => entry.group === group.id).map((entry) => (
                        <SelectItem key={entry.id} value={entry.id}>
                          {entry.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="p-4 sm:p-6">
            <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div className="space-y-2">
                <label htmlFor="uc-value" className="block text-sm font-medium">
                  From
                </label>
                <Input
                  id="uc-value"
                  value={text}
                  onChange={(event) => changeText(event.target.value)}
                  onFocus={(event) => event.target.select()}
                  inputMode="text"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={!parsed.ok && !parsed.empty}
                  aria-describedby="uc-hint"
                  className="h-16 px-3 font-heading text-3xl font-semibold tabular-nums md:text-3xl"
                />
                <UnitPicker label="From" value={from} category={category.id} onChange={(unit) => changeUnit("from", unit)} />
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                aria-label="Swap units"
                title="Swap units"
                onClick={swap}
                className="justify-self-center max-md:rotate-90 md:mt-10"
              >
                <ArrowLeftRight />
              </Button>

              <div className="space-y-2">
                <p className="text-sm font-medium">To</p>
                <output
                  htmlFor="uc-value"
                  aria-live="polite"
                  className={cn(
                    "flex min-h-16 items-center rounded-lg bg-brand/8 px-3 font-heading font-semibold break-all text-brand tabular-nums",
                    result !== undefined && formatValue(result, precision).length > 14 ? "text-xl" : "text-3xl",
                  )}
                >
                  {result === undefined ? "–" : formatValue(result, precision)}
                </output>
                <UnitPicker label="To" value={to} category={category.id} onChange={(unit) => changeUnit("to", unit)} />
              </div>
            </div>

            <p id="uc-hint" className="mt-3 min-h-5 text-sm text-muted-foreground">
              {!parsed.ok && !parsed.empty ? (
                <span className="text-pink-600 dark:text-pink-400">{parsed.message}</span>
              ) : parsed.ok && parsed.compound ? (
                <>
                  Read as {formatValue(parsed.value)} {from.symbol}. {getFormula(from, to)}
                </>
              ) : (
                <>
                  {getFormula(from, to)}
                  <span className="hidden sm:inline">
                    . You can also type 5 ft 3 in, 1/2, or 5 miles to km.
                  </span>
                </>
              )}
            </p>
            {warning && (
              <Notice tone="warning" className="mt-3">
                {warning}
              </Notice>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <CopyButton
                key={`${pair.from}-${pair.to}`}
                variant="default"
                label="Copy result"
                disabled={result === undefined || !Number.isFinite(result)}
                text={() => (result === undefined ? "" : plain(result, precision))}
              />
              <Button
                type="button"
                variant="outline"
                aria-pressed={isFavorite}
                onClick={() => setFavorites((list) => toggleFavorite(list, pair))}
              >
                <Star className={cn(isFavorite && "fill-marigold text-marigold")} />
                {isFavorite ? "Favorite" : "Add to favorites"}
              </Button>
              <Select items={PRECISIONS} value={precision} onValueChange={(next) => next && setPrecision(next as Precision)}>
                <SelectTrigger className="sm:ml-auto" aria-label="Precision">
                  <SelectValue>{(id: string) => `Precision: ${PRECISIONS[id].toLowerCase()}`}</SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="end" className="min-w-52">
                  {Object.entries(PRECISIONS).map(([id, label]) => (
                    <SelectItem key={id} value={id}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(favorites.length > 0 || recents.length > 0) && (
              <div className="mt-5 space-y-3">
                <PairList
                  title="Favorites"
                  icon={<Star className="size-3.5" aria-hidden="true" />}
                  pairs={favorites}
                  current={pair}
                  onOpen={openPair}
                  onRemove={(item) => setFavorites((list) => list.filter((entry) => !samePair(entry, item)))}
                />
                <PairList
                  title="Recent"
                  icon={<History className="size-3.5" aria-hidden="true" />}
                  pairs={recents.filter((item) => !favorites.some((favorite) => samePair(favorite, item)))}
                  current={pair}
                  onOpen={openPair}
                  onRemove={(item) => setRecents((list) => list.filter((entry) => !samePair(entry, item)))}
                />
              </div>
            )}
          </div>

          <div className="border-t border-border p-4 sm:p-6">
            <Segmented
              label="Show"
              value={view}
              onValueChange={setView}
              options={[
                { value: "all", label: `All ${category.label.toLowerCase()} units` },
                { value: "many", label: "Many values" },
              ]}
              className="max-w-full"
            />

            {view === "all" ? (
              <div className="mt-4 grid gap-x-8 sm:grid-cols-2">
                {category.units.map((unit) => {
                  const converted = value === undefined ? undefined : convert(value, from, unit);
                  return (
                    <div
                      key={unit.id}
                      className={cn(
                        "group flex items-center gap-2 border-b border-border py-1",
                        unit.id === to.id && "bg-brand/8",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => changeUnit("to", unit)}
                        disabled={unit.id === from.id}
                        title={unit.id === from.id ? undefined : `Convert to ${unit.name}`}
                        className="flex min-w-0 flex-1 cursor-pointer items-baseline gap-3 rounded-md px-2 py-1 text-left text-sm outline-none enabled:hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default"
                      >
                        <span className="min-w-0 flex-1 text-muted-foreground group-hover:text-inherit">{unit.name}</span>
                        <span className="text-right font-medium break-all tabular-nums">
                          {converted === undefined ? "–" : formatValue(converted, precision)}
                          <span className="ml-1.5 font-normal text-muted-foreground">{unit.symbol}</span>
                        </span>
                      </button>
                      <CopyButton
                        iconOnly
                        variant="ghost"
                        size="icon-sm"
                        label={`Copy ${unit.name} value`}
                        disabled={converted === undefined || !Number.isFinite(converted)}
                        text={() => (converted === undefined ? "" : plain(converted, precision))}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                <Field
                  label={`Values in ${from.name.toLowerCase()}`}
                  htmlFor="uc-lines"
                  hint="One per line. A line can carry its own unit, such as 5 ft 3 in."
                >
                  <Textarea
                    id="uc-lines"
                    value={lines}
                    onChange={(event) => setLines(event.target.value)}
                    placeholder={"12\n15.5\n1/2"}
                    className="h-72 resize-y font-mono"
                    spellCheck={false}
                  />
                </Field>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">In {to.name.toLowerCase()}</p>
                  <div className="h-72 overflow-auto rounded-lg border border-border">
                    {rows.length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground">Results appear here as you type or paste.</p>
                    ) : (
                      <table className="w-full text-sm">
                        <tbody>
                          {rows.map((row, i) => (
                            <tr key={i} className="border-b border-border last:border-b-0">
                              <td className="px-3 py-1.5 text-muted-foreground">{row.input}</td>
                              <td className="px-3 py-1.5 text-right font-medium tabular-nums">
                                {row.result === undefined ? (
                                  <span className="font-normal text-pink-600 dark:text-pink-400">Can&apos;t read this</span>
                                ) : (
                                  `${formatValue(row.result, precision)} ${to.symbol}`
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <CopyButton
                      label="Copy results"
                      disabled={rows.length === 0}
                      text={() =>
                        rows.map((row) => (row.result === undefined ? "" : plain(row.result, precision))).join("\n")
                      }
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={rows.length === 0}
                      onClick={() =>
                        downloadText(
                          [
                            `"${from.name}","${to.name}"`,
                            ...rows.map(
                              (row) =>
                                `"${row.input.replace(/"/g, '""')}",${row.result === undefined ? "" : plain(row.result, precision)}`,
                            ),
                          ].join("\r\n"),
                          `${from.id}-to-${to.id}.csv`,
                          "text/csv",
                        )
                      }
                    >
                      <Download /> CSV
                    </Button>
                    {unreadable > 0 && (
                      <span className="text-sm text-muted-foreground">
                        {unreadable} {unreadable === 1 ? "line" : "lines"} skipped
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}

function PairList({
  title,
  icon,
  pairs,
  current,
  onOpen,
  onRemove,
}: {
  title: string;
  icon: React.ReactNode;
  pairs: UnitPair[];
  current: UnitPair;
  onOpen: (pair: UnitPair) => void;
  onRemove: (pair: UnitPair) => void;
}) {
  if (pairs.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <h3 className="mr-1 inline-flex w-22 items-center gap-1.5 text-sm text-muted-foreground">
        {icon}
        {title}
      </h3>
      {pairs.map((item) => {
        const from = mustGetUnit(item.from);
        const to = mustGetUnit(item.to);
        const name = `${from.name} to ${to.name}`;
        return (
          <span
            key={`${item.from}-${item.to}`}
            className={cn(
              "inline-flex items-center rounded-full border border-border text-sm",
              samePair(item, current) && "border-brand/50 bg-brand/8",
            )}
          >
            <button
              type="button"
              title={name}
              aria-label={name}
              onClick={() => onOpen(item)}
              className="cursor-pointer rounded-full py-0.5 pr-1 pl-2.5 outline-none hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {from.symbol} → {to.symbol}
            </button>
            <button
              type="button"
              aria-label={`Remove ${name}`}
              onClick={() => onRemove(item)}
              className="mr-1 cursor-pointer rounded-full p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X className="size-3" />
            </button>
          </span>
        );
      })}
    </div>
  );
}

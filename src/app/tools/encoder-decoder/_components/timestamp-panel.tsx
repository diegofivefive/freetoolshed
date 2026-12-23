"use client";

import { useMemo, useState } from "react";
import { CopyButton } from "@/components/shared/copy-button";
import { Field, Notice } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isoInZone,
  parseTimestamp,
  relativeTime,
  UNIT_NAMES,
  zonedToTime,
  zoneOffset,
  type TimeUnit,
  type ZonedTime,
} from "@/lib/encoder-decoder/timestamp";
import { Picker } from "../../_text/picker";

const UNITS: { value: TimeUnit | "auto"; label: string }[] = [
  { value: "auto", label: "Detect unit" },
  { value: "s", label: "Seconds" },
  { value: "ms", label: "Milliseconds" },
  { value: "us", label: "Microseconds" },
  { value: "ns", label: "Nanoseconds" },
];

const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const ZONES = [...new Set(["UTC", HERE, ...Intl.supportedValuesOf("timeZone")])];

/** The value a date-and-time field takes, on the clock of a zone. */
function fieldValue(time: number, zone: string): string {
  return new Date(time + zoneOffset(time, zone) * 60_000).toISOString().slice(0, 19);
}

function Rows({ rows }: { rows: [label: string, value: string][] }) {
  return (
    <dl className="divide-y divide-border rounded-lg border border-border">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center gap-3 py-1 pr-1 pl-3">
          <dt className="w-28 shrink-0 text-sm text-muted-foreground">{label}</dt>
          <dd className="min-w-0 flex-1 text-sm break-words tabular-nums">{value}</dd>
          <CopyButton iconOnly variant="ghost" size="icon-sm" label={`Copy ${label}`} text={value} />
        </div>
      ))}
    </dl>
  );
}

export function TimestampPanel({ now }: { now: number }) {
  const [zone, setZone] = useState(HERE);
  const [stamp, setStamp] = useState(() => String(Math.floor(now / 1000)));
  const [unit, setUnit] = useState<TimeUnit | "auto">("auto");
  const [local, setLocal] = useState(() => fieldValue(now, HERE));

  const fromStamp = useMemo(() => {
    if (!stamp.trim()) return null;
    try {
      return { ...parseTimestamp(stamp, unit), error: undefined };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "That isn't a timestamp." };
    }
  }, [stamp, unit]);

  const fromDate = useMemo((): ZonedTime | null => {
    try {
      return zonedToTime(local, zone);
    } catch {
      return null;
    }
  }, [local, zone]);

  const readable = useMemo(
    () => new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "long", timeZone: zone }),
    [zone],
  );
  const seconds = Math.floor(now / 1000);

  return (
    <div className="space-y-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Field label="Time zone" htmlFor="ts-zone" className="w-full sm:w-72">
          <select
            id="ts-zone"
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            className="h-8 w-full rounded-lg border border-input bg-card px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          >
            {ZONES.map((name) => (
              <option key={name} value={name}>
                {name.replace(/_/g, " ")}
                {name === HERE ? " (yours)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">
            Now: <span className="font-medium text-foreground tabular-nums">{seconds}</span>
          </p>
          <CopyButton iconOnly variant="ghost" size="icon-sm" label="Copy the current timestamp" text={String(seconds)} />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setStamp(String(seconds));
              setLocal(fieldValue(now, zone));
            }}
          >
            Use now
          </Button>
        </div>
      </div>

      <div className="grid gap-8 border-t border-border pt-5 lg:grid-cols-2">
        <section className="min-w-0 space-y-4">
          <h2 className="font-sans font-semibold">Timestamp to date</h2>
          <div className="flex gap-2">
            <Input
              aria-label="Unix timestamp"
              inputMode="decimal"
              className="font-mono"
              value={stamp}
              aria-invalid={fromStamp?.error !== undefined}
              onChange={(event) => setStamp(event.target.value)}
            />
            <Picker label="Unit" className="w-36 shrink-0" value={unit} options={UNITS} onValueChange={setUnit} />
          </div>
          {fromStamp?.error !== undefined && <Notice tone="error">{fromStamp.error}</Notice>}
          {fromStamp && fromStamp.error === undefined && (
            <div data-testid="stamp-result" className="space-y-2">
              <Rows
                rows={[
                  ["Date", readable.format(fromStamp.time)],
                  ["ISO 8601", isoInZone(fromStamp.time, zone)],
                  ["UTC", isoInZone(fromStamp.time, "UTC")],
                  ["Relative", relativeTime(fromStamp.time, now)],
                ]}
              />
              <p className="text-xs text-muted-foreground">Read as {UNIT_NAMES[fromStamp.unit]} since 1 January 1970.</p>
            </div>
          )}
        </section>

        <section className="min-w-0 space-y-4">
          <h2 className="font-sans font-semibold">Date to timestamp</h2>
          <Input
            type="datetime-local"
            step={1}
            aria-label={`Date and time in ${zone}`}
            value={local}
            onChange={(event) => setLocal(event.target.value)}
          />
          {fromDate ? (
            <div data-testid="date-result" className="space-y-2">
              <Rows
                rows={[
                  ["Seconds", String(Math.floor(fromDate.time / 1000))],
                  ["Milliseconds", String(fromDate.time)],
                  ["ISO 8601", isoInZone(fromDate.time, zone)],
                  ["UTC", isoInZone(fromDate.time, "UTC")],
                ]}
              />
              {fromDate.note && (
                <Notice tone="warning">
                  {fromDate.note === "skipped"
                    ? "Clocks went forward here, so this time never happened. It was moved ahead by the length of the gap."
                    : "Clocks went back here, so this time happened twice. The first one is used."}
                </Notice>
              )}
            </div>
          ) : (
            <Notice tone="error">Enter a complete date and time.</Notice>
          )}
        </section>
      </div>
    </div>
  );
}

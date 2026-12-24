"use client";

import { useState, useSyncExternalStore } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/shared/workspace";
import { downloadBlob, downloadText } from "@/lib/download";
import { restartGpx, restartZumo, townSlug } from "@/lib/usa-48-loop/plan";
import { readStart, subscribeStart, writeStart } from "@/lib/usa-48-loop/start-store";
import { LOOP_TOWNS } from "./route-data";

const BASE = "/downloads/adventures/usa-48-state-motorcycle-loop";

const FILES = [
  {
    file: "48-state-moto-loop-daily-tracks.gpx",
    label: "Daily tracks (GPX)",
    size: "1.4 MB",
    desc: "The exact calculated line, one track per day, plus waypoints for each signature road and overnight town. Best for OsmAnd, Kurviger, Gaia or any app that follows a track.",
  },
  {
    file: "48-state-moto-loop-daily-routes.gpx",
    label: "Daily routes, light (GPX)",
    size: "52 KB",
    desc: "About 25 points per day, for planners that recalculate between points, such as Kurviger set to curvy roads.",
  },
  {
    file: "48-state-moto-loop-zumo-xt.zip",
    label: "Garmin zūmo XT trips (ZIP)",
    size: "340 KB",
    desc: "Seven weekly GPX files inside a Garmin/GPX folder. Each day is one trip: only its start and end are via points, with 61–95 silent shaping points pinning every turn, and the exact line as a reference track.",
  },
];

const OPTIONS = LOOP_TOWNS.map((town, i) => ({ town, day: i + 1 })).sort((a, b) => {
  const state = a.town.slice(-2).localeCompare(b.town.slice(-2));
  return state || a.town.localeCompare(b.town);
});

async function saveFrom(file: string, start: number): Promise<void> {
  const response = await fetch(`${BASE}/${file}`);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  const name = file.replace("moto-loop", `moto-loop-from-${townSlug(LOOP_TOWNS[start - 1])}`);
  if (file.endsWith(".gpx")) {
    downloadText(restartGpx(await response.text(), start), name, "application/gpx+xml");
    return;
  }
  const { strFromU8, strToU8, unzipSync, zipSync } = await import("fflate");
  const weeks: Record<string, string> = {};
  for (const [path, data] of Object.entries(unzipSync(new Uint8Array(await response.arrayBuffer())))) {
    if (path.endsWith(".gpx")) weeks[path] = strFromU8(data);
  }
  const zip = zipSync(
    Object.fromEntries(Object.entries(restartZumo(weeks, start)).map(([path, gpx]) => [path, strToU8(gpx)])),
  );
  downloadBlob(new Blob([zip as Uint8Array<ArrayBuffer>], { type: "application/zip" }), name);
}

export function RouteDownloads() {
  const start = useSyncExternalStore(subscribeStart, readStart, () => 1);
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState(false);
  const town = LOOP_TOWNS[start - 1];

  const save = async (file: string) => {
    setBusy(file);
    setFailed(false);
    try {
      await saveFrom(file, start);
    } catch {
      setFailed(true);
    }
    setBusy("");
  };

  return (
    <>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        Free to use for your own trip. All three files carry the same route. Pick
        another starting town and the days are renumbered from there.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor="loop-start" className="text-sm font-medium">
          Start and finish in
        </label>
        <select
          id="loop-start"
          value={start}
          onChange={(e) => writeStart(Number(e.target.value))}
          className="h-9 rounded-md border border-border bg-background px-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:text-sm"
        >
          {OPTIONS.map((o) => (
            <option key={o.day} value={o.day}>
              {o.town}
              {o.day === 1 ? " (original start)" : ""}
            </option>
          ))}
        </select>
      </div>
      <ul className="mt-4 grid max-w-5xl gap-3 md:grid-cols-3">
        {FILES.map((f) => (
          <li key={f.file} className="flex flex-col rounded-lg border border-border bg-card p-4">
            <p className="text-sm font-semibold">{f.label}</p>
            <p className="mt-1 flex-1 text-sm text-muted-foreground">{f.desc}</p>
            {start === 1 ? (
              <Button
                variant="outline"
                className="mt-3 self-start"
                nativeButton={false}
                render={<a href={`${BASE}/${f.file}`} download />}
              >
                <Download />
                Download ({f.size})
              </Button>
            ) : (
              <Button
                variant="outline"
                className="mt-3 h-auto min-h-8 self-start py-1.5 text-left whitespace-normal"
                disabled={busy !== ""}
                onClick={() => void save(f.file)}
              >
                {busy === f.file ? <LoaderCircle className="animate-spin" /> : <Download />}
                Download from {town}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {failed && (
        <Notice tone="error" className="mt-3 max-w-5xl">
          That file couldn&apos;t be made. Check your connection and try again.
        </Notice>
      )}
    </>
  );
}

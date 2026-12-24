/**
 * The 48-state loop ridden from a different overnight town. The roads never change:
 * the loop is closed, so a new start only renumbers and reorders its days.
 * Days are identified by their number in the published files (1 = leaving El Dorado, KS).
 */
export const DAY_COUNT = 46;

/** The number a published day gets when the ride starts with day `start`. */
export function dayNumber(day: number, start: number): number {
  return ((day - start + DAY_COUNT) % DAY_COUNT) + 1;
}

const pad = (n: number) => String(n).padStart(2, "0");

interface NumberedBlock {
  day: number;
  xml: string;
}

function inOrder(blocks: NumberedBlock[]): string {
  return [...blocks].sort((a, b) => a.day - b.day).map((b) => b.xml).join("");
}

/** Renumber the daily tracks or daily routes file (`Day 1: …` tracks or routes, `Night 1: …` towns). */
export function restartGpx(gpx: string, start: number): string {
  const nights: NumberedBlock[] = [];
  const days: NumberedBlock[] = [];
  const rest = gpx
    .replace(/<wpt [^>]*><name>Night (\d+):[\s\S]*?<\/wpt>\n?/g, (xml, n: string) => {
      const day = dayNumber(Number(n), start);
      nights.push({ day, xml: xml.replace(/<name>Night \d+:/, `<name>Night ${day}:`) });
      return nights.length === 1 ? "\u0000N" : "";
    })
    .replace(/<(trk|rte)><name>Day (\d+):[\s\S]*?<\/\1>\n?/g, (xml, _tag: string, n: string) => {
      const day = dayNumber(Number(n), start);
      days.push({ day, xml: xml.replace(/<name>Day \d+:/, `<name>Day ${day}:`) });
      return days.length === 1 ? "\u0000D" : "";
    });
  if (days.length !== DAY_COUNT) throw new Error(`Expected ${DAY_COUNT} days, found ${days.length}`);
  return rest.replace("\u0000N", () => inOrder(nights)).replace("\u0000D", () => inOrder(days));
}

/** Renumber the weekly zūmo files and regroup them into weeks from the new start. */
export function restartZumo(files: Record<string, string>, start: number): Record<string, string> {
  const trips: NumberedBlock[] = [];
  const tracks: NumberedBlock[] = [];
  let head = "";
  let tail = "";
  for (const gpx of Object.values(files)) {
    const first = gpx.search(/<(rte|trk)>/);
    head = gpx.slice(0, first);
    tail = gpx.slice(gpx.lastIndexOf("</gpx>"));
    for (const [xml, tag, n] of gpx.matchAll(/<(rte|trk)><name>D(\d+) [\s\S]*?<\/\1>\n?/g)) {
      const day = dayNumber(Number(n), start);
      // Every name in a day carries its number: the trip, the track and each shaping point.
      const renamed = xml.replaceAll(`<name>D${n}`, `<name>D${pad(day)}`);
      (tag === "rte" ? trips : tracks).push({ day, xml: renamed });
    }
  }
  if (trips.length !== DAY_COUNT || tracks.length !== DAY_COUNT) {
    throw new Error(`Expected ${DAY_COUNT} trips and tracks, found ${trips.length} and ${tracks.length}`);
  }
  const out: Record<string, string> = {};
  for (let from = 1; from <= DAY_COUNT; from += 7) {
    const to = Math.min(from + 6, DAY_COUNT);
    const week = (b: NumberedBlock) => b.day >= from && b.day <= to;
    out[`Garmin/GPX/Week ${(from + 6) / 7} - D${pad(from)}-D${pad(to)}.gpx`] =
      head + inOrder(trips.filter(week)) + inOrder(tracks.filter(week)) + tail;
  }
  return out;
}

/** "Dickinson, ND" becomes "dickinson-nd". */
export function townSlug(town: string): string {
  return town.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

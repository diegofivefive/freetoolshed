import { Download } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { ROUTE_TOTALS, SIGNATURE_ROADS } from "./route-data";

// Road facts here were checked when the route was built (December 2026):
// Big Sur's Highway 1 reopened at Regent's Slide on January 14, 2026 (Caltrans);
// Beartooth Highway and Chief Joseph Scenic Byway were open May 22 to
// October 12 in 2026 (NPS). Re-check both before relying on them.

const DOWNLOAD_BASE = "/downloads/adventures/usa-48-state-motorcycle-loop";

export const DOWNLOADS: { file: string; label: string; size: string; desc: string }[] = [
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

const SEASON: { when: string; what: string }[] = [
  {
    when: "Days 6–8 · Lake Superior",
    what: "Cool on the shore in mid-May, often 40s–50s °F. Pack heated gear.",
  },
  {
    when: "Days 12–13 · Vermont, New Hampshire, Maine",
    what: "Smugglers' Notch (VT-108) closes in winter, so check that it has reopened; VT-100 into Stowe is the fallback.",
  },
  {
    when: "Days 16–21 · Appalachia",
    what: "Late May is ideal for WV-150, Back of the Dragon, the Blue Ridge Parkway and the Tail of the Dragon. Check the Parkway for closed sections.",
  },
  {
    when: "Days 22–26 · Gulf states",
    what: "Warm and humid by early June. Hurricane season starts June 1, but early-June storms are uncommon.",
  },
  {
    when: "Days 34–35 · Las Vegas and Death Valley",
    what: "Mid-June highs of 100–115 °F. Ride Mt Charleston early and cross Death Valley at dawn, or swap in US-95 to Tonopah and US-6 to Bishop.",
  },
  {
    when: "Day 42 · Beartooth Highway",
    what: "Normally open late May to mid-October (2026: May 22 to October 12). Snow squalls still happen at 10,947 ft in June.",
  },
  {
    when: "Day 44 · Black Hills",
    what: "Done in late June, well before the Sturgis rally (the first ~10 days of August), when the Needles Highway is packed.",
  },
];

export function SeoContent() {
  return (
    <div className="mt-12 space-y-10">
      <Separator />

      <section id="downloads">
        <h2 className="text-xl font-semibold">Download the Route</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Free to use for your own trip. All three files carry the same route.
        </p>
        <ul className="mt-4 grid max-w-5xl gap-3 md:grid-cols-3">
          {DOWNLOADS.map((d) => (
            <li key={d.file} className="flex flex-col rounded-lg border border-border bg-card p-4">
              <p className="text-sm font-semibold">{d.label}</p>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{d.desc}</p>
              <a
                href={`${DOWNLOAD_BASE}/${d.file}`}
                download
                className="mt-3 inline-flex items-center gap-1.5 self-start rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&_svg]:size-4"
              >
                <Download />
                Download ({d.size})
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">About the 48-State Motorcycle Loop</h2>
        <div className="mt-4 max-w-3xl space-y-4 text-muted-foreground">
          <p>
            This is a single loop through all 48 contiguous states, starting
            and finishing in El Dorado, Kansas, just east of Wichita. Instead of
            chasing state lines, it picks one road in each state that riders
            travel for: the Tail of the Dragon in Tennessee, the Million Dollar
            Highway in Colorado, the Beartooth Highway in Montana, Big Sur in
            California, the Kancamagus in New Hampshire, the Sandhills of
            Nebraska and 42 more. It then links them in the most efficient order
            on back roads.
          </p>
          <p>
            The result is {ROUTE_TOTALS.miles.toLocaleString("en-US")} miles
            over {ROUTE_TOTALS.ridingDays} riding days, ridden counter-clockwise:
            the Ozarks and Great Lakes first, then New England, Appalachia, the
            Gulf, Texas, the Southwest, the Pacific coast and the northern
            Rockies, finishing through the Black Hills, the Nebraska Sandhills
            and the Kansas Flint Hills.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">When to Ride It</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Planned for a start in early May. Shifting it a week either way still
          works; these are the stretches where timing matters most.
        </p>
        <ul className="mt-4 grid max-w-4xl gap-3 sm:grid-cols-2">
          {SEASON.map((s) => (
            <li key={s.when} className="rounded-lg border border-border p-3">
              <p className="text-sm font-medium">{s.when}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.what}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">The 48 Signature Roads</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          One road per state, in riding order.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b-2 border-foreground text-left">
                <th className="py-2 pr-3 font-semibold">Day</th>
                <th className="py-2 pr-3 font-semibold">State</th>
                <th className="py-2 pr-3 font-semibold">Road</th>
                <th className="py-2 pr-3 font-semibold">Notes</th>
                <th className="py-2 text-right font-semibold">Miles</th>
              </tr>
            </thead>
            <tbody>
              {SIGNATURE_ROADS.map((r) => (
                <tr key={r.state} className="border-b border-border align-top">
                  <td className="py-2 pr-3 tabular-nums">{r.day}</td>
                  <td className="py-2 pr-3 font-medium">{r.state}</td>
                  <td className="py-2 pr-3 font-medium">{r.name}</td>
                  <td className="py-2 pr-3 text-muted-foreground">{r.note}</td>
                  <td className="py-2 text-right tabular-nums">{r.miles}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Riding It With a Garmin zūmo XT</h2>
        <div className="mt-4 max-w-3xl space-y-4 text-muted-foreground">
          <p>
            The zūmo XT can&apos;t follow a GPX line on its own: it turns every
            route into a trip and calculates its own roads between the points.
            The zūmo download is built for that. Each day has just two via
            points (start and end), so there are no &quot;arriving&quot; alerts
            during the day, and dense shaping points just past each turn keep it
            on the planned roads.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Set <strong className="text-foreground">Settings › Navigation › Off-Route Recalculation</strong>{" "}
              to Off or Prompted, and clear the rider alerts you don&apos;t want
              under Settings › Driver Assistance › Rider Alerts.
            </li>
            <li>
              Start each trip at that day&apos;s start town. If the zūmo asks for
              the next destination, pick the first one listed: choosing the end
              point makes it ignore the planned roads.
            </li>
            <li>
              The zūmo sorts Trip Planner by departure date and time, not by
              name, so imported days can appear in any order. Their names start
              with D01, D02 and so on, so you can find each day quickly.
            </li>
            <li>
              Show the day&apos;s reference track on the map. If the
              zūmo&apos;s line and the track ever split, that&apos;s where it
              has picked its own road.
            </li>
          </ul>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">How the Route Was Planned</h2>
        <div className="mt-4 max-w-3xl space-y-4 text-muted-foreground">
          <p>
            The roads come from OpenStreetMap, routed with Valhalla&apos;s
            motorcycle profile. Signature roads were routed with a strong
            preference for curves and a strong avoidance of highways. The
            connecting stretches used a milder setting, because chasing curves
            between states added hundreds of miles (one early version went from
            Carmel to the Oregon coast by way of Sonora Pass).
          </p>
          <p>
            The visiting order was solved as a traveling-salesman problem, then
            checked against the seasons. Every mile was scanned for
            unpaved surfaces, and the loop was checked to stay inside the United
            States. Days were split to stay between about 300 and 390 miles and
            under about 9 hours, ending in towns large enough to have lodging
            and fuel, with rest days placed at the better towns along the way.
          </p>
          <p className="text-sm">
            Road data ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              className="underline underline-offset-4 hover:text-foreground"
            >
              OpenStreetMap contributors
            </a>
            . Routing by Valhalla. Always check road and weather conditions
            before you ride.
          </p>
        </div>
      </section>

    </div>
  );
}

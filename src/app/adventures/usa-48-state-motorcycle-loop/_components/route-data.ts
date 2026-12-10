// Generated from the route build (see _sim/README.md). One signature road per state, in riding order.
export interface SignatureRoad {
  state: string;
  name: string;
  note: string;
  miles: number;
  day: number;
}

export const ROUTE_TOTALS = {miles: 15415, hours: 326, interstateMiles: 691, ridingDays: 46, restDays: 7} as const;

export const SIGNATURE_ROADS: SignatureRoad[] = [
  {state: "OK", name: "Talimena Scenic Drive", note: "54 mi of ridge-top sweepers on OK-1 / AR-88. No services along it.", miles: 63, day: 2},
  {state: "AR", name: "Pig Trail (AR-23)", note: "Tight, tree-tunnel twisties through the Ozark NF.", miles: 88, day: 2},
  {state: "MO", name: "Ozark Riverways (MO-19)", note: "Twisting Ozark highway over the Current and Jacks Fork rivers.", miles: 66, day: 3},
  {state: "IL", name: "Great River Road (IL-100)", note: "Mississippi bluffs and Piasa Bird. Pere Marquette State Park at the end.", miles: 20, day: 4},
  {state: "IA", name: "Loess Hills Scenic Byway", note: "Rare wind-built hills; the byway's paved spine follows county roads.", miles: 73, day: 5},
  {state: "MN", name: "North Shore Scenic Drive (Old Hwy 61)", note: "Lake Superior shoreline. Can be 20F colder than inland.", miles: 33, day: 7},
  {state: "WI", name: "Lake Superior Byway (WI-13)", note: "Bayfield peninsula: forest, orchards, lake views.", miles: 107, day: 7},
  {state: "MI", name: "Tunnel of Trees (M-119)", note: "20 mi of narrow lane with 137 curves under a hardwood canopy. Slow and narrow, no centerline.", miles: 14, day: 8},
  {state: "PA", name: "US-6 Northern Tier", note: "Endless Mountains; Pine Creek Gorge (PA Grand Canyon) next to Wellsboro.", miles: 43, day: 10},
  {state: "NY", name: "Upper Delaware Scenic Byway (NY-97)", note: "Hawk's Nest cliffside curves above the Delaware.", miles: 74, day: 11},
  {state: "CT", name: "Litchfield Hills (US-7)", note: "Housatonic River valley; covered bridge at West Cornwall.", miles: 46, day: 11},
  {state: "MA", name: "Mohawk Trail (MA-2)", note: "Hairpin turn above North Adams; Berkshires views.", miles: 40, day: 12},
  {state: "VT", name: "VT-100 + Smugglers' Notch (VT-108)", note: "Vermont's spine road; the Notch is a tight, boulder-lined pass (closed in winter).", miles: 68, day: 12},
  {state: "ME", name: "Rangeley Lakes / Height of Land (ME-17)", note: "Height of Land overlook; moose country, especially at dusk.", miles: 39, day: 13},
  {state: "NH", name: "Kancamagus Highway (NH-112)", note: "34 mi through the White Mountains, no services. Kancamagus Pass at 2,855 ft.", miles: 37, day: 13},
  {state: "RI", name: "Ocean Drive, Newport", note: "10 mi past the mansions and Brenton Point.", miles: 17, day: 14},
  {state: "NJ", name: "Delaware River Scenic Byway (NJ-29)", note: "River road under bluffs; cross to PA-32 River Road if you want more of it.", miles: 19, day: 15},
  {state: "DE", name: "Brandywine Valley Scenic Byway", note: "Short and gentle (Delaware is small): Kennett Pike and Montchanin Road past the du Pont estates.", miles: 11, day: 15},
  {state: "MD", name: "Historic National Road (US-40 Alt)", note: "Western MD mountains; Casselman Bridge in Grantsville.", miles: 27, day: 16},
  {state: "WV", name: "Highland Scenic Highway (WV-150)", note: "43 mi at 4,000+ ft with overlooks and no commercial traffic. Not plowed in winter.", miles: 52, day: 16},
  {state: "OH", name: "Triple Nickel (OH-555)", note: "Rollercoaster crests and blind hairpins, with posted warnings to match.", miles: 46, day: 17},
  {state: "IN", name: "Brown County Hills (IN-135/IN-46)", note: "Hilly hardwoods. Popular weekend bike roads near Brown County State Park.", miles: 24, day: 18},
  {state: "KY", name: "Red River Gorge Scenic Byway", note: "KY-715 past Sky Bridge. Nada Tunnel is reached by gravel Tunnel Ridge Rd, so the route skips it.", miles: 24, day: 19},
  {state: "VA", name: "Back of the Dragon (VA-16)", note: "32 mi, ~440 curves over three mountains.", miles: 37, day: 19},
  {state: "NC", name: "Blue Ridge Parkway (NC)", note: "Highest stretch of the Parkway (Richland Balsam 6,053 ft). 45 mph limit, no trucks. Check NPS for closed sections.", miles: 173, day: 20},
  {state: "TN", name: "Tail of the Dragon (US-129) + Foothills Parkway", note: "318 curves in 11 mi at Deals Gap. Heavy patrols and photographers; ride your own pace.", miles: 61, day: 20},
  {state: "SC", name: "Cherokee Foothills Scenic Highway (SC-11) + Caesars Head (US-276)", note: "Blue Ridge escarpment; US-276 switchbacks up to Caesars Head.", miles: 102, day: 21},
  {state: "GA", name: "Six Gap / Richard B. Russell Scenic Hwy (GA-348)", note: "Part of the Six Gap loop: Hogpen Gap's steep hairpins.", miles: 30, day: 21},
  {state: "AL", name: "Lookout Mountain Parkway + Little River Canyon", note: "Canyon Rim Parkway (AL-176) overlooks and Mentone's mountain-top towns.", miles: 33, day: 22},
  {state: "FL", name: "Big Bend Scenic Byway (US-98 coastal)", note: "Gulf-front marsh and oyster towns. Flat, but Florida's best riding near the route.", miles: 51, day: 23},
  {state: "MS", name: "Natchez Trace Parkway", note: "No commercial traffic, 50 mph, no stop signs. Strictly enforced speed limit.", miles: 107, day: 25},
  {state: "LA", name: "Tunica Hills (LA-66)", note: "Rolling loess-bluff roads around St. Francisville; plantation country. Gentle, but a real change from the flat Delta.", miles: 57, day: 25},
  {state: "TX", name: "Twisted Sisters (RR 335/336/337)", note: "Hill Country classic. Fuel at Leakey, Camp Wood, Vanderpool; Lone Star Motorcycle Museum in Vanderpool.", miles: 61, day: 28},
  {state: "NM", name: "Enchanted Circle", note: "84-mi loop with Bobcat Pass (9,820 ft) and US-64 canyon.", miles: 92, day: 30},
  {state: "CO", name: "Million Dollar Highway (US-550)", note: "Red Mountain, Molas & Coal Bank passes. No guardrails on the drop-offs.", miles: 74, day: 31},
  {state: "UT", name: "Scenic Byway 12", note: "The Hogback ridge between Boulder and Escalante; Bryce Canyon at the end.", miles: 112, day: 32},
  {state: "AZ", name: "Oak Creek Canyon / Jerome (AZ-89A)", note: "Switchbacks down Oak Creek Canyon, red rocks, then Mingus Mountain above Jerome.", miles: 99, day: 33},
  {state: "NV", name: "Mount Charleston (NV-157/158/156)", note: "Climbs to ~8,000 ft, 20-30F cooler than Vegas. Good escape from desert heat.", miles: 44, day: 34},
  {state: "CA", name: "Big Sur (CA-1)", note: "Fully reopened Jan 2026 after the Regent's Slide closure. Check Caltrans QuickMap before going.", miles: 99, day: 36},
  {state: "OR", name: "Southern Oregon Coast (US-101)", note: "Samuel H. Boardman corridor. Watch for coastal fog and RV traffic.", miles: 98, day: 38},
  {state: "WA", name: "Columbia River Gorge (WA-14)", note: "Quieter north-bank side of the Gorge. Maryhill Loops Road is next to the end point.", miles: 98, day: 39},
  {state: "ID", name: "Lolo Pass (US-12)", note: "'Winding road next 99 miles' sign. Fill up in Kooskia/Lowell; almost no services.", miles: 129, day: 40},
  {state: "MT", name: "Beartooth Highway (US-212)", note: "Open roughly late May to mid-October (2026: May 22 to Oct 12). Snow possible any month at 10,947 ft.", miles: 66, day: 42},
  {state: "WY", name: "Chief Joseph Scenic Byway (WY-296)", note: "Dead Indian Pass switchbacks and overlook.", miles: 50, day: 42},
  {state: "ND", name: "Enchanted Highway + Medora", note: "Giant scrap-metal sculptures along 32 mi of paved county road; Painted Canyon overlook at Medora.", miles: 80, day: 44},
  {state: "SD", name: "Needles Highway + Iron Mountain Road", note: "Tunnels sized for bikes, pigtail bridges, Rushmore framed in tunnels. Custer State Park entry fee. Sturgis Rally is the first ~10 days of August.", miles: 52, day: 44},
  {state: "NE", name: "Sandhills Journey Scenic Byway (NE-2)", note: "Most of the 272-mile byway, Alliance to Broken Bow, across the largest area of stabilized sand dunes in the Western Hemisphere. Fuel is sparse: fill up in Alliance, Thedford and Broken Bow.", miles: 196, day: 45},
  {state: "KS", name: "Flint Hills Scenic Byway (K-177)", note: "Paved tallgrass-prairie byway; Tallgrass Prairie Preserve on the way.", miles: 50, day: 46},
];

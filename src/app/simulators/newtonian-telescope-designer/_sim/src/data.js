// Equipment and targets. Lengths in mm, pixels in micrometres, weights in kg, target sizes in arcminutes.
"use strict";

var DATA = (function () {
  /** name, focal length, apparent field, barrel (inches), field stop (0 = worked out from the field), weight */
  function line(brand, rows) {
    return rows.map(function (r) {
      return { id: (brand + " " + r[0] + " " + r[1]).toLowerCase().replace(/[^a-z0-9.]+/g, "-"), brand: brand, name: r[0], f: r[1], afov: r[2], barrel: r[3], stop: r[4] || 0, kg: r[5] || 0.2, kind: "eyepiece" };
    });
  }
  // Field stops are the maker's published figures where we have them (all Tele Vue, several others). A 0 is worked out from the apparent field.
  var EYEPIECES = [].concat(
    line("Plössl", [["Standard", 40, 43, 1.25, 27, 0.18], ["Standard", 32, 50, 1.25, 27, 0.15], ["Standard", 25, 50, 1.25, 0, 0.1], ["Standard", 20, 50, 1.25, 0, 0.09], ["Standard", 15, 50, 1.25, 0, 0.07], ["Standard", 10, 50, 1.25, 0, 0.06], ["Standard", 6, 50, 1.25, 0, 0.05]]),
    line("Zoom", [["8–24 zoom at 24", 24, 42, 1.25, 0, 0.3], ["8–24 zoom at 16", 16, 50, 1.25, 0, 0.3], ["8–24 zoom at 8", 8, 60, 1.25, 0, 0.3]]),
    line("Tele Vue", [
      ["Ethos", 21, 100, 2, 36.2, 1.02], ["Ethos", 17, 100, 2, 29.6, 0.7], ["Ethos", 13, 100, 1.25, 22.3, 0.59], ["Ethos", 10, 100, 1.25, 17.7, 0.5], ["Ethos", 8, 100, 1.25, 13.9, 0.43], ["Ethos", 6, 100, 1.25, 10.4, 0.44], ["Ethos SX", 4.7, 110, 1.25, 8.94, 0.59], ["Ethos SX", 3.7, 110, 1.25, 7.04, 0.5],
      ["Nagler", 31, 82, 2, 42, 1.0], ["Nagler", 22, 82, 2, 31.1, 0.68], ["Nagler", 17, 82, 2, 24.3, 0.73], ["Nagler", 16, 82, 1.25, 22.1, 0.2], ["Nagler", 13, 82, 1.25, 17.6, 0.18], ["Nagler", 11, 82, 1.25, 14.9, 0.19], ["Nagler", 9, 82, 1.25, 12.4, 0.19], ["Nagler", 7, 82, 1.25, 9.7, 0.23], ["Nagler", 5, 82, 1.25, 7, 0.22], ["Nagler", 3.5, 82, 1.25, 4.8, 0.24],
      ["Delos", 17.3, 72, 1.25, 21.2, 0.41], ["Delos", 14, 72, 1.25, 17.3, 0.41], ["Delos", 12, 72, 1.25, 15, 0.41], ["Delos", 10, 72, 1.25, 12.7, 0.41], ["Delos", 8, 72, 1.25, 9.9, 0.45], ["Delos", 6, 72, 1.25, 7.6, 0.45], ["Delos", 4.5, 72, 1.25, 5.6, 0.5], ["Delos", 3.5, 72, 1.25, 4.4, 0.5],
      ["Panoptic", 41, 68, 2, 46, 0.95], ["Panoptic", 35, 68, 2, 38.7, 0.73], ["Panoptic", 27, 68, 2, 30.5, 0.47], ["Panoptic", 24, 68, 1.25, 27, 0.23], ["Panoptic", 19, 68, 1.25, 21.3, 0.19],
      ["DeLite", 18.2, 62, 1.25, 19.1, 0.22], ["DeLite", 13, 62, 1.25, 13.8, 0.22], ["DeLite", 9, 62, 1.25, 9.6, 0.21], ["DeLite", 7, 62, 1.25, 7.5, 0.21], ["DeLite", 5, 62, 1.25, 5.3, 0.21], ["DeLite", 3, 62, 1.25, 3.2, 0.22],
      ["Plössl", 55, 50, 2, 46, 0.51]]),
    line("Explore Scientific", [
      ["100°", 25, 100, 2, 41, 1.1], ["100°", 20, 100, 2, 0, 0.9], ["100°", 14, 100, 2, 0, 0.8], ["100°", 9, 100, 2, 0, 0.7], ["100°", 5.5, 100, 2, 0, 0.7],
      ["82°", 30, 82, 2, 0, 1.0], ["82°", 24, 82, 2, 0, 0.7], ["82°", 18, 82, 2, 0, 0.4], ["82°", 14, 82, 1.25, 18.9, 0.27], ["82°", 11, 82, 1.25, 0, 0.25], ["82°", 8.8, 82, 1.25, 0, 0.25], ["82°", 6.7, 82, 1.25, 0, 0.25], ["82°", 4.7, 82, 1.25, 0, 0.25],
      ["68°", 40, 68, 2, 45.5, 1.02], ["68°", 34, 68, 2, 38.6, 0.7], ["68°", 28, 68, 2, 31.8, 0.48], ["68°", 24, 68, 1.25, 27, 0.33], ["68°", 20, 68, 1.25, 22.8, 0.27], ["68°", 16, 68, 1.25, 18.2, 0.17]]),
    line("Pentax", [["XW", 40, 70, 2, 46, 0.7], ["XW", 30, 70, 2, 0, 0.74], ["XW", 20, 70, 1.25, 0, 0.36], ["XW", 14, 70, 1.25, 0, 0.37], ["XW", 10, 70, 1.25, 0, 0.39], ["XW", 7, 70, 1.25, 0, 0.39], ["XW", 5, 70, 1.25, 0, 0.39], ["XW", 3.5, 70, 1.25, 0, 0.4]]),
    line("Baader", [["Hyperion", 24, 68, 1.25, 27, 0.33], ["Hyperion", 17, 68, 1.25, 0, 0.39], ["Hyperion", 13, 68, 1.25, 0, 0.39], ["Hyperion", 10, 68, 1.25, 0, 0.39], ["Hyperion", 8, 68, 1.25, 0, 0.39], ["Hyperion", 5, 68, 1.25, 0, 0.4]]),
    line("Celestron", [["X-Cel LX", 25, 60, 1.25, 25, 0.18], ["X-Cel LX", 18, 60, 1.25, 0, 0.18], ["X-Cel LX", 12, 60, 1.25, 0, 0.18], ["X-Cel LX", 9, 60, 1.25, 0, 0.18], ["X-Cel LX", 7, 60, 1.25, 7, 0.18], ["X-Cel LX", 5, 60, 1.25, 0, 0.18]])
  );

  // back: sensor's depth behind the front of the camera or its adapter. rn: read noise at a gain suited to that use. qe: typical peak.
  function cam(id, name, group, w, h, px, back, rn, qe, kg, mono) {
    return { id: id, name: name, group: group, w: w, h: h, px: px, back: back, rn: rn, qe: qe, kg: kg, mono: !!mono, kind: "camera" };
  }
  var CAMERAS = [
    cam("asi2600", "ASI2600MC (IMX571 color)", "Deep-sky cameras", 23.5, 15.7, 3.76, 17.5, 1.5, 0.8, 0.7),
    cam("asi2600m", "ASI2600MM (IMX571 mono)", "Deep-sky cameras", 23.5, 15.7, 3.76, 17.5, 1.5, 0.91, 0.7, true),
    cam("asi533", "ASI533MC (IMX533 color)", "Deep-sky cameras", 11.3, 11.3, 3.76, 17.5, 1.5, 0.8, 0.47),
    cam("asi533m", "ASI533MM (IMX533 mono)", "Deep-sky cameras", 11.3, 11.3, 3.76, 17.5, 1.5, 0.85, 0.47, true),
    cam("asi6200", "ASI6200MC (IMX455 color)", "Deep-sky cameras", 36, 24, 3.76, 17.5, 1.5, 0.8, 0.7),
    cam("asi2400", "ASI2400MC (IMX410 color)", "Deep-sky cameras", 36, 24, 5.94, 17.5, 1.6, 0.8, 0.7),
    cam("asi294", "ASI294MC (IMX294 color)", "Deep-sky cameras", 19.1, 13, 4.63, 17.5, 1.8, 0.75, 0.41),
    cam("asi1600", "ASI1600MM (mono)", "Deep-sky cameras", 17.7, 13.4, 3.8, 17.5, 1.7, 0.6, 0.41, true),
    cam("asi183", "ASI183MC (IMX183 color)", "Deep-sky cameras", 13.2, 8.8, 2.4, 17.5, 2, 0.8, 0.41),
    cam("asi585", "ASI585MC (IMX585 color)", "Planet cameras", 11.2, 6.3, 2.9, 17.5, 1, 0.91, 0.12),
    cam("asi678", "ASI678MC (IMX678 color)", "Planet cameras", 7.7, 4.3, 2, 12.5, 1, 0.8, 0.13),
    cam("asi662", "ASI662MC (IMX662 color)", "Planet cameras", 5.6, 3.2, 2.9, 12.5, 1, 0.85, 0.13),
    cam("asi462", "ASI462MC (IMX462 color)", "Planet cameras", 5.6, 3.2, 2.9, 12.5, 1, 0.85, 0.13),
    cam("asi174", "ASI174MM (IMX174 mono)", "Planet cameras", 11.3, 7.1, 5.86, 17.5, 3.5, 0.77, 0.14, true),
    cam("asi120", "ASI120MC-S (starter)", "Planet cameras", 4.8, 3.6, 3.75, 12.5, 4, 0.6, 0.1),
    cam("ff24", "Full frame, 24 MP (Sony A7 III, Nikon Z6, Canon R6 II)", "Mirrorless and DSLR", 36, 24, 5.95, 55, 2.5, 0.55, 0.75),
    cam("ff45", "Full frame, 45 MP (Canon R5, Nikon Z7)", "Mirrorless and DSLR", 36, 24, 4.35, 55, 2.5, 0.55, 0.75),
    cam("ff61", "Full frame, 61 MP (Sony A7R IV, V)", "Mirrorless and DSLR", 36, 24, 3.76, 55, 2.5, 0.6, 0.75),
    cam("apsc24", "APS-C, 24 MP (Nikon D5300, Sony a6400)", "Mirrorless and DSLR", 23.5, 15.6, 3.92, 55, 2.5, 0.5, 0.55),
    cam("apsccanon", "APS-C Canon, 32 MP (90D, R7)", "Mirrorless and DSLR", 22.3, 14.9, 3.2, 55, 2.5, 0.5, 0.65),
    cam("mft20", "Micro Four Thirds, 20 MP (OM-1, G9)", "Mirrorless and DSLR", 17.4, 13, 3.33, 55, 2.5, 0.55, 0.55),
  ];

  // body: how far the Barlow's top stands above the focuser. depth: how far its lens hangs below.
  var BARLOWS = [
    { id: "none", name: "None", factor: 1 },
    { id: "b15", name: "1.5×", factor: 1.5, body: 10, depth: 25, kg: 0.05 },
    { id: "b2s", name: "2× short", factor: 2, body: 20, depth: 45, kg: 0.12 },
    { id: "b2", name: "2×", factor: 2, body: 35, depth: 75, kg: 0.2 },
    { id: "b225", name: "2.25×", factor: 2.25, body: 25, depth: 40, kg: 0.12 },
    { id: "b25", name: "2.5×", factor: 2.5, body: 30, depth: 50, kg: 0.15 },
    { id: "b3", name: "3×", factor: 3, body: 35, depth: 70, kg: 0.18 },
    { id: "t25", name: "2.5× telecentric", factor: 2.5, telecentric: true, kg: 0.18 },
    { id: "t4", name: "4× telecentric", factor: 4, telecentric: true, kg: 0.55 },
    { id: "t5", name: "5× telecentric", factor: 5, telecentric: true, kg: 0.23 },
  ];
  // back: sensor distance the corrector is made for. circle: size it corrects. shift: how far it pushes focus out.
  // eyepieceNeed less shift: inward travel an eyepiece needs. 19 mm for the 1.15x is Tele Vue's figure for the Paracorr (about 3/4 inch).
  // The 0.75x follows the Starizona Nexus, which leaves the focus where it was.
  var CORRECTORS = [
    { id: "none", name: "None", factor: 0 },
    { id: "cc1", name: "1.0× corrector, 55 mm spacing", factor: 1, back: 55, circle: 40, shift: 0, eyepieceNeed: 15, minN: 3.5, kg: 0.25 },
    { id: "cc115", name: "1.15× corrector (Paracorr type)", factor: 1.15, back: 56, circle: 40, shift: 7, eyepieceNeed: 26, minN: 3, kg: 0.5 },
    { id: "cc095", name: "0.95× corrector, 55 mm spacing", factor: 0.95, back: 55, circle: 30, shift: -3, eyepieceNeed: 15, minN: 4, kg: 0.35 },
    { id: "cc075", name: "0.75× reducer and corrector (Nexus type)", factor: 0.75, back: 55, circle: 28, shift: 0, eyepieceNeed: 15, minN: 3.5, kg: 0.34 },
  ];
  // height: base to top of the drawtube, racked in. Typical figures for the type; measure yours.
  var FOCUSERS = [
    { id: "low2", name: "2-inch low-profile Crayford", bore: 50.8, height: 37, travel: 38, kg: 0.65 },
    { id: "std2", name: "2-inch standard Crayford", bore: 50.8, height: 70, travel: 45, kg: 0.8 },
    { id: "rp2", name: "2-inch rack and pinion", bore: 50.8, height: 80, travel: 50, kg: 1.0 },
    { id: "photo2", name: "2-inch short, for imaging", bore: 50.8, height: 45, travel: 30, kg: 0.9 },
    { id: "hel2", name: "2-inch helical", bore: 50.8, height: 25, travel: 15, kg: 0.3 },
    { id: "low125", name: "1.25-inch low-profile", bore: 31.75, height: 40, travel: 30, kg: 0.25 },
    { id: "rp125", name: "1.25-inch rack and pinion", bore: 31.75, height: 60, travel: 45, kg: 0.35 },
    { id: "big3", name: "3-inch rack and pinion", bore: 76.2, height: 75, travel: 50, kg: 1.6 },
  ];
  var GLASS = [
    { id: "boro", name: "Borosilicate", density: 2.23 }, { id: "plate", name: "Plate glass", density: 2.5 },
    { id: "quartz", name: "Quartz", density: 2.2 }, { id: "zero", name: "Glass-ceramic", density: 2.53 },
  ];
  var TUBES = [
    { id: "card", name: "Cardboard forming tube", density: 0.7, wall: 6, solid: true },
    { id: "steel", name: "Rolled steel", density: 7.85, wall: 0.8, solid: true },
    { id: "alu", name: "Aluminum", density: 2.7, wall: 1.6, solid: true },
    { id: "ply", name: "Plywood", density: 0.65, wall: 9, solid: true },
    { id: "cf", name: "Carbon fiber", density: 1.55, wall: 2, solid: true },
    { id: "truss", name: "Truss poles", density: 0, wall: 10, solid: false },
  ];
  var SECONDARIES = [25.4, 31, 35, 38.6, 42, 47, 50, 54, 58, 63, 70, 75, 82, 88, 100, 110, 125, 140, 160];

  // error: share of the sky's motion left over. A platform is taken to run within 1% of the right speed.
  var MOUNTS = [
    { id: "none", name: "No tracking (Dobsonian)", error: 1, max: 30 },
    { id: "platform", name: "Equatorial platform", error: 0.01, max: 180 },
    { id: "eq", name: "Tracking mount, guided", error: 0, max: 600 },
  ];

  /** Starting designs. Anything left out keeps its default. */
  var PRESETS = [
    { id: "dob8", name: "8-inch f/6 Dobsonian", note: "The classic first big telescope", aperture: 203.2, ratio: 6, secondary: 47, tubeId: 230, tube: "steel", focuser: "std2", focusAbove: 22, frontLen: 170, backLen: 90, thickness: 30, eyepieces: ["explore-scientific-68-28", "tele-vue-nagler-13", "tele-vue-delos-8", "tele-vue-nagler-5"], eyepiece: "explore-scientific-68-28", camera: "asi585", target: "m31" },
    { id: "trav6", name: "6-inch f/8 planet scope", note: "Small shadow, forgiving, easy to make", aperture: 152.4, ratio: 8, secondary: 31, tubeId: 184, tube: "card", focuser: "low125", focusAbove: 16, frontLen: 160, backLen: 90, thickness: 25, eyepieces: ["pl-ssl-standard-32", "pl-ssl-standard-15", "pentax-xw-7", "pentax-xw-5"], eyepiece: "pentax-xw-5", camera: "asi662", target: "jupiter" },
    { id: "table130", name: "130 mm f/5 tabletop", note: "Small, light and wide", aperture: 130, ratio: 5, secondary: 38.6, tubeId: 156, tube: "steel", focuser: "rp125", focusAbove: 14, frontLen: 120, backLen: 70, thickness: 19, eyepieces: ["pl-ssl-standard-32", "celestron-x-cel-lx-12", "celestron-x-cel-lx-5"], eyepiece: "pl-ssl-standard-32", camera: "asi662", target: "m45" },
    { id: "astro8", mount: "eq", name: "8-inch f/4 astrograph", note: "Fast, for wide photos. Eyepieces need a 20 mm extension tube.", aperture: 203.2, ratio: 4, secondary: 70, tubeId: 232, tube: "cf", focuser: "photo2", focusAbove: 62, frontLen: 190, backLen: 90, thickness: 25, corrector: "cc1", eyepieces: ["tele-vue-panoptic-24", "tele-vue-nagler-9", "tele-vue-nagler-5"], eyepiece: "tele-vue-panoptic-24", camera: "asi2600", target: "m42", mode: "camera" },
    { id: "dob12", name: "12-inch f/5 Dobsonian", note: "Deep sky without a ladder", aperture: 304.8, ratio: 5, secondary: 70, tubeId: 355, tube: "steel", focuser: "std2", focusAbove: 30, frontLen: 220, backLen: 110, thickness: 38, corrector: "cc115", eyepieces: ["tele-vue-nagler-31", "tele-vue-ethos-13", "tele-vue-ethos-8", "tele-vue-delos-6"], eyepiece: "tele-vue-ethos-13", camera: "asi585", target: "m13" },
    { id: "truss16", name: "16-inch f/4.5 truss", note: "Big mirror that fits in a car", aperture: 406.4, ratio: 4.5, secondary: 82, tubeId: 450, tube: "truss", focuser: "low2", focusAbove: 28, frontLen: 170, backLen: 120, thickness: 42, corrector: "cc115", eyepieces: ["tele-vue-ethos-21", "tele-vue-ethos-13", "tele-vue-ethos-8", "tele-vue-delos-4.5"], eyepiece: "tele-vue-ethos-13", camera: "asi585", target: "m51" },
    { id: "fast20", name: "20-inch f/3.3 truss", note: "Seated viewing, very demanding", aperture: 508, ratio: 3.3, secondary: 125, tubeId: 555, tube: "truss", focuser: "low2", focusAbove: 28, frontLen: 180, backLen: 130, thickness: 38, corrector: "cc115", eyepieces: ["tele-vue-ethos-21", "tele-vue-ethos-10", "tele-vue-ethos-6", "tele-vue-delos-4.5"], eyepiece: "tele-vue-ethos-10", camera: "asi585", target: "m57" },
  ];

  // kind: galaxy, nebula, planetary, globular, cluster, remnant, moon, planet. size in arcminutes, pa = angle of the long axis, north through east.
  function dso(id, name, kind, ra, dec, mag, w, h, pa, frame, text) {
    return { id: id, name: name, kind: kind, ra: ra, dec: dec, mag: mag, w: w, h: h, pa: pa, frame: frame, text: text };
  }
  var TARGETS = [
    { id: "moon", name: "The Moon", kind: "moon", arcsec: 1865, mag: -10, text: "Best near the line between day and night, where shadows show the relief. Every telescope shows more than you can take in." },
    { id: "jupiter", name: "Jupiter", kind: "planet", arcsec: 44, mag: -2.5, text: "Two dark belts show in anything. Steady air matters more than size for the finer detail." },
    { id: "saturn", name: "Saturn", kind: "planet", arcsec: 19, mag: 0.6, text: "The rings show from about 30×. The dark gap in them, the Cassini Division, needs steady air and about 100×." },
    { id: "mars", name: "Mars", kind: "planet", arcsec: 20, mag: -2, text: "Shown at a good approach. Most of the time it is less than half this wide." },
    dso("m31", "Andromeda Galaxy (M31)", "galaxy", 10.6847, 41.269, 3.4, 190, 60, 35, 200, "Six times wider than the full Moon. Most telescopes show only the bright middle, so low power wins."),
    dso("m42", "Orion Nebula (M42)", "nebula", 83.8221, -5.3911, 4, 65, 60, 0, 90, "The brightest nebula in northern skies, with four young stars, the Trapezium, at its heart."),
    dso("m45", "Pleiades (M45)", "cluster", 56.75, 24.1167, 1.6, 110, 110, 0, 130, "Needs a wide field: about two degrees to frame it with some sky around it."),
    dso("m13", "Hercules Cluster (M13)", "globular", 250.4235, 36.4613, 5.8, 20, 20, 0, 34, "A ball of several hundred thousand stars. A 4-inch hints at stars, and an 8-inch shows them across the cluster."),
    dso("m51", "Whirlpool Galaxy (M51)", "galaxy", 202.4696, 47.1952, 8.4, 11.2, 6.9, 163, 24, "Two glowing cores are easy. The spiral arms need a dark sky and usually 10 inches or more."),
    dso("m57", "Ring Nebula (M57)", "planetary", 283.3962, 33.0291, 8.8, 1.4, 1.0, 60, 8, "Tiny and bright, so it takes magnification well. A clear smoke ring at 100× and up."),
    dso("m27", "Dumbbell Nebula (M27)", "planetary", 299.9016, 22.7212, 7.5, 8, 5.7, 30, 22, "Large and bright for its kind. The apple-core shape shows in small telescopes."),
    dso("m81", "Bode's Galaxy and the Cigar (M81, M82)", "galaxy", 148.8882, 69.0653, 6.9, 26.9, 14.1, 157, 70, "Two bright galaxies in one low-power view."),
    dso("m101", "Pinwheel Galaxy (M101)", "galaxy", 210.8024, 54.3488, 7.9, 28.8, 26.9, 0, 40, "Its light is spread thin. A fine test of how dark your sky is."),
    dso("m104", "Sombrero Galaxy (M104)", "galaxy", 189.9976, -11.6231, 8, 8.7, 3.5, 90, 18, "Bright and nearly edge-on. The dark lane shows from about 8 inches."),
    dso("m33", "Triangulum Galaxy (M33)", "galaxy", 23.4621, 30.6599, 5.7, 70.8, 41.7, 23, 90, "Bright on paper, faint in fact. Low power and a dark sky are everything."),
    dso("m8", "Lagoon Nebula (M8)", "nebula", 270.92, -24.38, 5, 90, 40, 90, 110, "A bright cloud split by a dark lane, with a star cluster on one side."),
    dso("m16", "Eagle Nebula (M16)", "nebula", 274.7, -13.8067, 6, 35, 28, 0, 45, "Home of the Pillars of Creation. Easy to photograph, hard to see."),
    dso("m1", "Crab Nebula (M1)", "remnant", 83.6331, 22.0145, 8.4, 6, 4, 125, 14, "The remains of a star seen to explode in the year 1054. An oval mist in most telescopes."),
    dso("ngc7000", "North America Nebula", "nebula", 314.75, 44.33, 4, 120, 100, 0, 180, "Bigger than most telescopes can frame. A challenge for the eye, a favorite with cameras."),
    dso("veil", "Eastern Veil Nebula (NGC 6992)", "remnant", 314.0, 31.72, 7, 60, 8, 160, 90, "An arc from an old exploded star. An OIII filter brings it out by eye."),
    dso("ngc869", "Double Cluster", "cluster", 34.98, 57.14, 3.7, 60, 30, 90, 80, "Two star clusters side by side. Lovely at about 30×."),
    dso("ngc891", "Silver Sliver Galaxy (NGC 891)", "galaxy", 35.6392, 42.3491, 9.9, 13.5, 2.5, 22, 22, "Edge-on like our own Milky Way seen from outside. Wants a dark sky and 8 inches or more."),
    dso("b33", "Horsehead Nebula", "nebula", 85.2458, -2.4583, 7.3, 60, 10, 0, 60, "A dark shape against a very faint glow. Easy for a camera, one of the hardest things to see by eye."),
    dso("m87", "Virgo galaxies around M86 and M84", "galaxy", 186.75, 12.95, 8.9, 8.9, 5.8, 130, 75, "Markarian's Chain, a curved line of galaxies. Count how many your design shows."),
  ];

  // The Horsehead is a dark notch, so what counts is how little it differs from the glow around it. The brightness is set so that
  // it matches observers: about 8 inches at the very least under a dark sky, and 16 for a fair chance.
  TARGETS.forEach(function (t) { if (t.id === "b33") t.see = { mag: 11.3, w: 6, h: 4 }; });

  var SKIES = [
    [21.9, "Remote dark site", 1], [21.6, "Dark site", 2], [21.3, "Rural", 3], [20.8, "Edge of the country", 4],
    [19.8, "Outer suburbs", 5], [18.9, "Suburbs", 6], [18.4, "Bright suburbs", 7], [17.8, "City", 8], [17, "City center", 9],
  ];

  return { MOUNTS: MOUNTS, EYEPIECES: EYEPIECES, CAMERAS: CAMERAS, BARLOWS: BARLOWS, CORRECTORS: CORRECTORS, FOCUSERS: FOCUSERS, GLASS: GLASS, TUBES: TUBES,
    SECONDARIES: SECONDARIES, PRESETS: PRESETS, TARGETS: TARGETS, SKIES: SKIES };
})();

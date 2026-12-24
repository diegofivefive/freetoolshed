// The seven eclipses and the places offered for each. Besselian elements: Eclipse Predictions by
// Fred Espenak, www.EclipseWise.com. Times t are hours of Terrestrial Time from t0.
"use strict";
var ECLIPSES = (function () {
  var list = [
    {
      id: "2027", name: "August 2, 2027", kind: "total", date: [2027, 7, 2], t0: 10, dT: 72.8,
      x: [-0.01977, 0.54471, -0.00004, -0.00001], y: [0.16007, -0.21116, -0.00012, 0], d: [17.7625, -0.0102],
      l1: [0.53062, 0.00001, -0.00001], l2: [-0.01546, 0.00001, -0.00001], mu: [328.4225, 15.0021], f1: 0.0046064, f2: 0.0045834,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2027Aug02Tprime.html",
      where: "Southern Spain, North Africa, Egypt, Saudi Arabia, Yemen and Somalia", look: { seed: 27, activity: 0.45, tilt: 12 },
      check: { lat: 25.5033, lon: 33.1833, ut: "10:06:37.4", dur: 382.64, width: 257.7 },
      places: [
        ["Tarifa, Spain", 36.0139, -5.606, "Europe/Madrid"], ["Luxor, Egypt", 25.6872, 32.6396, "Africa/Cairo"], ["Siwa Oasis, Egypt", 29.2032, 25.5195, "Africa/Cairo"],
        ["Cádiz, Spain", 36.5271, -6.2886, "Europe/Madrid"],
        ["Málaga, Spain", 36.7213, -4.4214, "Europe/Madrid"], ["Tangier, Morocco", 35.7595, -5.834, "Africa/Casablanca"],
        ["Oran, Algeria", 35.6971, -0.6308, "Africa/Algiers"], ["Sfax, Tunisia", 34.7406, 10.7603, "Africa/Tunis"],
        ["Benghazi, Libya", 32.1167, 20.0667, "Africa/Tripoli"], ["Jeddah, Saudi Arabia", 21.4858, 39.1925, "Asia/Riyadh"],
        ["Madrid, Spain (partial)", 40.4168, -3.7038, "Europe/Madrid"], ["London, UK (partial)", 51.5074, -0.1278, "Europe/London"]
      ]
    },
    {
      id: "2017", name: "August 21, 2017", kind: "total", date: [2017, 7, 21], t0: 18, dT: 68.8,
      x: [-0.12958, 0.54064, -0.00003, -0.00001], y: [0.48542, -0.14164, -0.00009, 0], d: [11.867, -0.0136],
      l1: [0.54211, 0.00012, -0.00001], l2: [-0.00403, 0.00012, -0.00001], mu: [89.2454, 15.0039], f1: 0.0046222, f2: 0.0045992,
      page: "https://www.eclipsewise.com/solar/SEprime/2001-2100/SE2017Aug21Tprime.html",
      where: "The United States from Oregon to South Carolina", look: { seed: 17, activity: 0.15, tilt: 18 },
      check: { lat: 36.9667, lon: -87.67, ut: "18:25:31.5", dur: 160.12, width: 114.7 },
      places: [
        ["Madras, Oregon", 44.6335, -121.1295, "America/Los_Angeles"], ["Idaho Falls, Idaho", 43.4917, -112.034, "America/Boise"],
        ["Casper, Wyoming", 42.8501, -106.3252, "America/Denver"], ["Carbondale, Illinois", 37.7273, -89.2168, "America/Chicago"],
        ["Hopkinsville, Kentucky", 36.8656, -87.4886, "America/Chicago"], ["Nashville, Tennessee", 36.1627, -86.7816, "America/Chicago"],
        ["Columbia, South Carolina", 34.0007, -81.0348, "America/New_York"], ["New York (partial)", 40.7128, -74.006, "America/New_York"],
        ["Los Angeles (partial)", 34.0522, -118.2437, "America/Los_Angeles"]
      ]
    },
    {
      id: "2024", name: "April 8, 2024", kind: "total", date: [2024, 3, 8], t0: 18, dT: 71.5,
      x: [-0.31825, 0.51171, 0.00003, -0.00001], y: [0.21976, 0.27096, -0.00006, 0], d: [7.5862, 0.0148],
      l1: [0.53583, 0.00006, -0.00001], l2: [-0.01027, 0.00006, -0.00001], mu: [89.5912, 15.0041], f1: 0.0046683, f2: 0.004645,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2024Apr08Tprime.html",
      where: "Mexico, the United States from Texas to Maine, and eastern Canada", look: { seed: 24, activity: 0.95, tilt: -26 },
      check: { lat: 25.29, lon: -104.1383, ut: "18:17:17.9", dur: 268.13, width: 197.5 },
      places: [
        ["Mazatlán, Mexico", 23.2494, -106.4111, "America/Mazatlan"], ["Torreón, Mexico", 25.5428, -103.4068, "America/Monterrey"],
        ["Dallas, Texas", 32.7767, -96.797, "America/Chicago"], ["Russellville, Arkansas", 35.2784, -93.1338, "America/Chicago"],
        ["Carbondale, Illinois", 37.7273, -89.2168, "America/Chicago"], ["Indianapolis, Indiana", 39.7684, -86.1581, "America/Indiana/Indianapolis"],
        ["Cleveland, Ohio", 41.4993, -81.6944, "America/New_York"], ["Burlington, Vermont", 44.4759, -73.2121, "America/New_York"],
        ["Houlton, Maine", 46.1262, -67.8402, "America/New_York"], ["New York (partial)", 40.7128, -74.006, "America/New_York"]
      ]
    },
    {
      id: "2026", name: "August 12, 2026", kind: "total", date: [2026, 7, 12], t0: 18, dT: 72.4,
      x: [0.47551, 0.51892, -0.00008, -0.00001], y: [0.77118, -0.23017, -0.00012, 0], d: [14.7967, -0.0121],
      l1: [0.53797, 0.00009, -0.00001], l2: [-0.00814, 0.00009, -0.00001], mu: [88.7478, 15.0031], f1: 0.0046141, f2: 0.0045911,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2026Aug12Tprime.html",
      where: "Greenland, Iceland and northern Spain", look: { seed: 26, activity: 0.6, tilt: 16 },
      check: { lat: 65.2233, lon: -25.2283, ut: "17:45:53.3", dur: 138.21, width: 294 },
      places: [
        ["Reykjavík, Iceland", 64.1466, -21.9426, "Atlantic/Reykjavik"], ["A Coruña, Spain", 43.3623, -8.4115, "Europe/Madrid"],
        ["Oviedo, Spain", 43.3619, -5.8494, "Europe/Madrid"], ["León, Spain", 42.5987, -5.5671, "Europe/Madrid"],
        ["Burgos, Spain", 42.3439, -3.6969, "Europe/Madrid"], ["Zaragoza, Spain", 41.6488, -0.8891, "Europe/Madrid"],
        ["Palma, Spain", 39.5696, 2.6502, "Europe/Madrid"], ["Madrid, Spain (partial)", 40.4168, -3.7038, "Europe/Madrid"],
        ["London, UK (partial)", 51.5074, -0.1278, "Europe/London"]
      ]
    },
    {
      id: "2028a", name: "January 26, 2028", kind: "annular", date: [2028, 0, 26], t0: 15, dT: 73,
      x: [-0.20528, 0.47426, -0.00004, -0.00001], y: [0.34028, 0.17386, 0.0001, 0], d: [-18.7283, 0.0101],
      l1: [0.57414, 0.00004, -0.00001], l2: [0.02784, 0.00004, -0.00001], mu: [41.8913, 14.999], f1: 0.0047501, f2: 0.0047264,
      page: "https://www.eclipsewise.com/solar/SEprime/2001-2100/SE2028Jan26Aprime.html",
      where: "Ecuador, Peru, Brazil, French Guiana, Portugal and Spain", look: { seed: 281, activity: 0.4, tilt: -8 },
      check: { lat: 2.96, lon: -51.56, ut: "15:07:45.8", dur: 627.09, width: 323 },
      places: [
        ["Seville, Spain", 37.3891, -5.9845, "Europe/Madrid"], ["Saint-Georges, French Guiana", 3.8931, -51.8033, "America/Cayenne"],
        ["Cayenne, French Guiana (partial)", 4.9224, -52.3135, "America/Cayenne"], ["Málaga, Spain", 36.7213, -4.4214, "Europe/Madrid"], ["Valencia, Spain", 39.4699, -0.3763, "Europe/Madrid"],
        ["New York (partial)", 40.7128, -74.006, "America/New_York"], ["Miami (partial)", 25.7617, -80.1918, "America/New_York"]
      ]
    },
    {
      id: "2028b", name: "July 22, 2028", kind: "total", date: [2028, 6, 22], t0: 3, dT: 73.2,
      x: [-0.15441, 0.54499, -0.00002, -0.00001], y: [-0.58642, -0.17461, -0.0001, 0], d: [20.1823, -0.008],
      l1: [0.53526, -0.00009, -0.00001], l2: [-0.01085, -0.00009, -0.00001], mu: [223.3787, 15.001], f1: 0.0046016, f2: 0.0045786,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2028Jul22Tprime.html",
      where: "Australia from the Kimberley to Sydney, and New Zealand's South Island", look: { seed: 282, activity: 0.35, tilt: 5 },
      check: { lat: -15.5783, lon: 126.7067, ut: "02:55:26.4", dur: 309.72, width: 230.2 },
      places: [
        ["Sydney, Australia", -33.8688, 151.2093, "Australia/Sydney"], ["Wyndham, Australia", -15.4825, 128.1228, "Australia/Perth"],
        ["Tennant Creek, Australia", -19.6484, 134.19, "Australia/Darwin"], ["Dubbo, Australia", -32.2569, 148.6011, "Australia/Sydney"],
        ["Dunedin, New Zealand", -45.8788, 170.5028, "Pacific/Auckland"], ["Melbourne (partial)", -37.8136, 144.9631, "Australia/Melbourne"],
        ["Perth (partial)", -31.9523, 115.8613, "Australia/Perth"]
      ]
    },
    {
      id: "2029", name: "January 14, 2029", kind: "partial", date: [2029, 0, 14], t0: 17, dT: 73.4,
      x: [-0.40744, 0.50815, -0.00004, -0.00001], y: [0.98105, 0.14553, 0.00009, 0], d: [-21.163, 0.0072],
      l1: [0.56268, 0.00012, -0.00001], l2: [0.01644, 0.00012, -0.00001], mu: [72.6929, 14.9976], f1: 0.0047541, f2: 0.0047304,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2029Jan14Pprime.html",
      where: "North America and Central America", look: { seed: 29, activity: 0.5, tilt: 8 },
      view: [47, -97, 1.6],
      check: { lat: 63.7, lon: -114.2, where: "northern Canada", gamma: 1.0553, ut: "17:12:34.1", mag: 0.8714 },
      places: [
        ["Seattle, Washington", 47.6062, -122.3321, "America/Los_Angeles"], ["San Francisco, California", 37.7749, -122.4194, "America/Los_Angeles"],
        ["Los Angeles, California", 34.0522, -118.2437, "America/Los_Angeles"], ["Denver, Colorado", 39.7392, -104.9903, "America/Denver"],
        ["Chicago, Illinois", 41.8781, -87.6298, "America/Chicago"], ["Dallas, Texas", 32.7767, -96.797, "America/Chicago"],
        ["New York, New York", 40.7128, -74.006, "America/New_York"], ["Calgary, Canada", 51.0447, -114.0719, "America/Edmonton"],
        ["Yellowknife, Canada", 62.454, -114.3718, "America/Edmonton"], ["Winnipeg, Canada", 49.8951, -97.1384, "America/Winnipeg"],
        ["Toronto, Canada", 43.6532, -79.3832, "America/Toronto"], ["Mexico City, Mexico", 19.4326, -99.1332, "America/Mexico_City"]
      ]
    }
  ];
  return { list: list, byId: function (id) { return list.find(function (e) { return e.id === id; }); } };
})();

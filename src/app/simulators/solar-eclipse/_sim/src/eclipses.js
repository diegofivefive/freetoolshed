// The eclipses and the places offered for each. Besselian elements: Eclipse Predictions by
// Fred Espenak, www.EclipseWise.com. Times t are hours of Terrestrial Time from t0.
"use strict";
var ECLIPSES = (function () {
  var list = [
    {
      id: "2027", area: "Spain to Egypt", name: "August 2, 2027", kind: "total", date: [2027, 7, 2], t0: 10, dT: 72.8,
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
      id: "2017", area: "United States", name: "August 21, 2017", kind: "total", date: [2017, 7, 21], t0: 18, dT: 68.8,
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
      id: "2024", area: "Mexico, US, Canada", name: "April 8, 2024", kind: "total", date: [2024, 3, 8], t0: 18, dT: 71.5,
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
      id: "2026", area: "Iceland, Spain", name: "August 12, 2026", kind: "total", date: [2026, 7, 12], t0: 18, dT: 72.4,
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
      id: "2028a", area: "South America, Spain", name: "January 26, 2028", kind: "annular", date: [2028, 0, 26], t0: 15, dT: 73,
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
      id: "2028b", area: "Australia, New Zealand", name: "July 22, 2028", kind: "total", date: [2028, 6, 22], t0: 3, dT: 73.2,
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
      id: "2029", area: "North America", name: "January 14, 2029", kind: "partial", date: [2029, 0, 14], t0: 17, dT: 73.4,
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
    },
    {
      id: "2027a", area: "Argentina to Nigeria", name: "February 6, 2027", kind: "annular", date: [2027, 1, 6], t0: 16, dT: 72.6,
      x: [0.11168, 0.46649, -0.00003, -0.00001], y: [-0.27329, 0.20318, 0.0001, 0], d: [-15.548, 0.0124],
      l1: [0.57195, -0.00007, -0.00001], l2: [0.02566, -0.00006, -0.00001], mu: [56.4931, 15.0005], f1: 0.0047426, f2: 0.004719,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2027Feb06Aprime.html",
      where: "Chile, Argentina, Uruguay, Ivory Coast, Ghana, Togo, Benin and Nigeria", look: { seed: 271, activity: 0.45, tilt: -14 },
      check: { lat: -31.3033, lon: -48.4667, ut: "15:59:35.1", dur: 470.92, width: 281.5 },
      places: [
        ["Mar del Plata, Argentina", -38.0055, -57.5426, "America/Argentina/Buenos_Aires"], ["Accra, Ghana", 5.6037, -0.187, "Africa/Accra"],
        ["Quellón, Chile", -43.118, -73.6165, "America/Santiago"], ["Esquel, Argentina", -42.9115, -71.3195, "America/Argentina/Buenos_Aires"],
        ["Las Grutas, Argentina", -40.81, -65.09, "America/Argentina/Buenos_Aires"], ["Viedma, Argentina", -40.8135, -62.9967, "America/Argentina/Buenos_Aires"],
        ["Bahía Blanca, Argentina", -38.7183, -62.2663, "America/Argentina/Buenos_Aires"], ["La Paloma, Uruguay", -34.6627, -54.1644, "America/Montevideo"],
        ["Abidjan, Ivory Coast", 5.36, -4.0083, "Africa/Abidjan"], ["Lomé, Togo", 6.1319, 1.2228, "Africa/Lome"],
        ["Cotonou, Benin", 6.3703, 2.3912, "Africa/Porto-Novo"], ["Lagos, Nigeria", 6.5244, 3.3792, "Africa/Lagos"],
        ["Buenos Aires (partial)", -34.6037, -58.3816, "America/Argentina/Buenos_Aires"]
      ]
    },
    {
      id: "2030", area: "South Africa, Australia", name: "November 25, 2030", kind: "total", date: [2030, 10, 25], t0: 7, dT: 74.2,
      x: [0.04415, 0.57878, 0.00002, -0.00001], y: [-0.39266, -0.05519, 0.00017, 0], d: [-20.761, -0.008],
      l1: [0.53823, -0.00004, -0.00001], l2: [-0.00789, -0.00004, -0.00001], mu: [288.2746, 14.9984], f1: 0.0047361, f2: 0.0047125,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2030Nov25Tprime.html",
      where: "Namibia, Botswana, South Africa, Lesotho and Australia", look: { seed: 30, activity: 0.25, tilt: 16 },
      check: { lat: -43.61, lon: 71.2283, ut: "06:50:22.7", dur: 223.53, width: 169.3 },
      places: [
        ["Durban, South Africa", -29.8587, 31.0218, "Africa/Johannesburg"], ["Windhoek, Namibia", -22.5609, 17.0658, "Africa/Windhoek"],
        ["Tsabong, Botswana", -26.02, 22.4, "Africa/Gaborone"], ["Vryburg, South Africa", -26.9566, 24.7284, "Africa/Johannesburg"],
        ["Welkom, South Africa", -27.9774, 26.7351, "Africa/Johannesburg"], ["Streaky Bay, Australia", -32.7964, 134.2114, "Australia/Adelaide"],
        ["Tibooburra, Australia", -29.4337, 142.0102, "Australia/Sydney"], ["Cunnamulla, Australia", -28.0671, 145.6815, "Australia/Brisbane"],
        ["Miles, Australia", -26.6583, 150.1844, "Australia/Brisbane"], ["Johannesburg (partial)", -26.2041, 28.0473, "Africa/Johannesburg"],
        ["Sydney (partial)", -33.8688, 151.2093, "Australia/Sydney"]
      ]
    },
    {
      id: "2033", area: "Alaska", name: "March 30, 2033", kind: "total", date: [2033, 2, 30], t0: 18, dT: 75.3,
      x: [-0.31885, 0.55542, 0.00002, -0.00001], y: [0.92467, 0.17566, -0.00008, 0], d: [4.0937, 0.0157],
      l1: [0.53496, 0.00003, -0.00001], l2: [-0.01114, 0.00003, -0.00001], mu: [88.9281, 15.0045], f1: 0.0046807, f2: 0.0046574,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2033Mar30Tprime.html",
      where: "Eastern Russia and Alaska", look: { seed: 33, activity: 0.3, tilt: -26 },
      check: { lat: 71.315, lon: -155.835, ut: "18:01:20.4", dur: 156.99, width: 781.2 },
      places: [
        ["Utqiagvik, Alaska", 71.2906, -156.7886, "America/Anchorage"], ["Nome, Alaska", 64.5011, -165.4064, "America/Nome"],
        ["Kotzebue, Alaska", 66.8983, -162.5966, "America/Anchorage"], ["Shishmaref, Alaska", 66.2567, -166.0719, "America/Nome"],
        ["Gambell, Alaska", 63.7797, -171.7411, "America/Nome"], ["Prudhoe Bay, Alaska", 70.2002, -148.4597, "America/Anchorage"],
        ["Provideniya, Russia", 64.4235, -173.2258, "Asia/Anadyr"], ["Fairbanks (partial)", 64.8378, -147.7164, "America/Anchorage"],
        ["Anchorage (partial)", 61.2181, -149.9003, "America/Anchorage"], ["Seattle (partial)", 47.6062, -122.3321, "America/Los_Angeles"]
      ]
    },
    {
      id: "2045", area: "California to Florida", far: true, name: "August 12, 2045", kind: "total", date: [2045, 7, 12], t0: 18, dT: 81.6,
      x: [0.24066, 0.53322, -0.00005, -0.00001], y: [0.12409, -0.23881, -0.0001, 0], d: [14.674, -0.0121],
      l1: [0.53096, 0, -0.00001], l2: [-0.01512, 0, -0.00001], mu: [88.7605, 15.0032], f1: 0.0046137, f2: 0.0045907,
      page: "https://eclipsewise.com/solar/SEprime/2001-2100/SE2045Aug12Tprime.html",
      where: "The United States from California to Florida, the Caribbean and Brazil", look: { seed: 45, activity: 0.5, tilt: 15 },
      check: { lat: 25.91, lon: -78.5683, ut: "17:41:17.5", dur: 365.71, width: 255.6 },
      places: [
        ["Orlando, Florida", 28.5384, -81.3789, "America/New_York"], ["Redding, California", 40.5865, -122.3917, "America/Los_Angeles"],
        ["Reno, Nevada", 39.5296, -119.8138, "America/Los_Angeles"], ["Provo, Utah", 40.2338, -111.6585, "America/Denver"],
        ["Grand Junction, Colorado", 39.0639, -108.5506, "America/Denver"], ["Colorado Springs, Colorado", 38.8339, -104.8214, "America/Denver"],
        ["Dodge City, Kansas", 37.7528, -100.0171, "America/Chicago"], ["Tulsa, Oklahoma", 36.154, -95.9928, "America/Chicago"],
        ["Little Rock, Arkansas", 34.7465, -92.2896, "America/Chicago"], ["Tallahassee, Florida", 30.4383, -84.2807, "America/New_York"],
        ["Miami, Florida", 25.7617, -80.1918, "America/New_York"], ["Nassau, Bahamas", 25.0443, -77.3504, "America/Nassau"],
        ["Santo Domingo, Dominican Republic", 18.4861, -69.9312, "America/Santo_Domingo"], ["Recife, Brazil", -8.0476, -34.877, "America/Recife"],
        ["Los Angeles (partial)", 34.0522, -118.2437, "America/Los_Angeles"], ["New York (partial)", 40.7128, -74.006, "America/New_York"]
      ]
    }
  ];
  return { list: list, byId: function (id) { return list.find(function (e) { return e.id === id; }); } };
})();

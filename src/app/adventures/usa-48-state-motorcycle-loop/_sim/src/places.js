// Big cities for the "Nearest to a big city" list: [name, [longitude, latitude]].
window.CITIES = [
  ["Albuquerque, NM", [-106.65, 35.08]], ["Atlanta, GA", [-84.39, 33.75]], ["Austin, TX", [-97.74, 30.27]],
  ["Baltimore, MD", [-76.61, 39.29]], ["Billings, MT", [-108.50, 45.78]], ["Birmingham, AL", [-86.80, 33.52]],
  ["Boise, ID", [-116.20, 43.62]], ["Boston, MA", [-71.06, 42.36]], ["Buffalo, NY", [-78.88, 42.89]],
  ["Charleston, SC", [-79.93, 32.78]], ["Charlotte, NC", [-80.84, 35.23]], ["Cheyenne, WY", [-104.82, 41.14]],
  ["Chicago, IL", [-87.63, 41.88]], ["Cincinnati, OH", [-84.51, 39.10]], ["Cleveland, OH", [-81.69, 41.50]],
  ["Columbus, OH", [-83.00, 39.96]], ["Dallas, TX", [-96.80, 32.78]], ["Denver, CO", [-104.99, 39.74]],
  ["Des Moines, IA", [-93.61, 41.59]], ["Detroit, MI", [-83.05, 42.33]], ["El Paso, TX", [-106.49, 31.76]],
  ["Fargo, ND", [-96.79, 46.88]], ["Hartford, CT", [-72.68, 41.76]], ["Houston, TX", [-95.37, 29.76]],
  ["Indianapolis, IN", [-86.16, 39.77]], ["Jacksonville, FL", [-81.66, 30.33]], ["Kansas City, MO", [-94.58, 39.10]],
  ["Las Vegas, NV", [-115.14, 36.17]], ["Little Rock, AR", [-92.29, 34.75]], ["Los Angeles, CA", [-118.24, 34.05]],
  ["Louisville, KY", [-85.76, 38.25]], ["Memphis, TN", [-90.05, 35.15]], ["Miami, FL", [-80.19, 25.76]],
  ["Milwaukee, WI", [-87.91, 43.04]], ["Minneapolis, MN", [-93.27, 44.98]], ["Nashville, TN", [-86.78, 36.16]],
  ["New Orleans, LA", [-90.07, 29.95]], ["New York, NY", [-74.01, 40.71]], ["Oklahoma City, OK", [-97.52, 35.47]],
  ["Omaha, NE", [-95.93, 41.26]], ["Orlando, FL", [-81.38, 28.54]], ["Philadelphia, PA", [-75.17, 39.95]],
  ["Phoenix, AZ", [-112.07, 33.45]], ["Pittsburgh, PA", [-80.00, 40.44]], ["Portland, ME", [-70.26, 43.66]],
  ["Portland, OR", [-122.68, 45.52]], ["Providence, RI", [-71.41, 41.82]], ["Raleigh, NC", [-78.64, 35.78]],
  ["Rapid City, SD", [-103.23, 44.08]], ["Reno, NV", [-119.81, 39.53]], ["Richmond, VA", [-77.44, 37.54]],
  ["Sacramento, CA", [-121.49, 38.58]], ["Salt Lake City, UT", [-111.89, 40.76]], ["San Antonio, TX", [-98.49, 29.42]],
  ["San Diego, CA", [-117.16, 32.72]], ["San Francisco, CA", [-122.42, 37.77]], ["Seattle, WA", [-122.33, 47.61]],
  ["Sioux Falls, SD", [-96.73, 43.54]], ["Spokane, WA", [-117.43, 47.66]], ["St. Louis, MO", [-90.20, 38.63]],
  ["Tampa, FL", [-82.46, 27.95]], ["Tucson, AZ", [-110.97, 32.22]], ["Tulsa, OK", [-95.99, 36.15]],
  ["Washington, DC", [-77.04, 38.91]], ["Wichita, KS", [-97.34, 37.69]]
];

// Roads that shut or go untended in winter, with the published day that rides them and rough
// month-and-day limits (508 = May 8). Dates move with the snow every year, so the wording stays loose.
// Checked December 2026: NPS (Yellowstone, Beartooth), US Forest Service (WV-150), news of VT-108 openings.
window.SEASONS = [
  { day: 12, name: "Smugglers' Notch", open: 508, close: 1110, usual: "it usually reopens between mid-April and mid-May and closes in November" },
  { day: 16, name: "the Highland Scenic Highway", open: 501, close: 1031, usual: "it isn't plowed from November to April" },
  { day: 20, name: "the Blue Ridge Parkway", open: 401, close: 1115, usual: "its high sections often close for snow and ice in winter" },
  { day: 42, name: "the Beartooth Highway and Yellowstone", open: 525, close: 1010, usual: "the Beartooth is usually open from late May to mid-October" },
  { day: 44, name: "the Needles Highway", open: 410, close: 1115, usual: "it usually closes for the winter" }
];

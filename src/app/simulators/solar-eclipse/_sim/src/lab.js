// Experiments: the instructions, and a demo of each drawn from the Sun's shape at the moment on the timeline.
"use strict";
var LAB = (function () {
  var D = Math.PI / 180, SUN = 0.0093; // the Sun's image is this fraction of the distance
  var LIST = [
    { id: "pinhole", name: "Crescent Suns", level: "Easy", gear: ["A colander, or card with small holes", "Pale ground or paper"], when: "Any time in the partial phases", jump: "deep",
      p: "Every small gap projects its own picture of the Sun. As the Moon covers the Sun, each spot of light turns into a crescent.", t: "The image is about 1/107 of the hole-to-ground distance. Blur equals the hole's own width, so a hole much smaller than the image gives a sharp but dim crescent. The image is upside down.",
      steps: ["Hold the colander so its shadow falls on pale ground.", "Move it farther away for larger crescents, or use smaller holes for sharper ones.", "Look under a leafy tree too. The gaps between leaves do the same.", "Punch holes in card to spell a name or the date, and photograph the result."], warn: "Look at the ground, never through the holes at the Sun.", src: ["NPR, eclipse light and shadows", "https://www.npr.org/sections/solar-eclipse/2024/04/06/1243056499/solar-eclipse-light-colors-shadows-vision-visual-effects"] },
    { id: "shadows", name: "Razor-sharp shadows", level: "Easy", gear: ["Your own shadow, a comb or a leaf"], when: "The last 10 minutes before totality", jump: "thin",
      p: "Shadows normally have soft edges because the Sun is a wide disc. When only a thin sliver is left, edges sharpen, and you may see single hairs in your shadow.", t: "Penumbral blur is the object's height times the Sun's apparent width. A crescent is thin across but still long end to end, so only edges that run along the crescent sharpen.",
      steps: ["Stand so your head's shadow falls on smooth, pale ground.", "Turn your head or a comb slowly. Find the angle where the shadow is sharpest.", "Turn it a quarter turn. It blurs again.", "Photograph the same shadow an hour earlier for comparison."], warn: "Keep your back to the Sun.", src: ["NPR, citing the European Space Agency", "https://www.npr.org/sections/solar-eclipse/2024/04/06/1243056499/solar-eclipse-light-colors-shadows-vision-visual-effects"] },
    { id: "colors", name: "Reds go dark", level: "Easy", gear: ["Red and green clothing, on several people"], when: "From the last minutes into totality", jump: "total",
      p: "In dim light your eyes swap from color vision to night vision. Reds sink toward black while blue-greens hold their brightness.", t: "This is the Purkinje shift: from cones, most sensitive near 555 nm, to rods, near 507 nm. It is mainly a totality effect. The amount shown here is illustrative.",
      steps: ["Ask your group to wear red and green. One shirt isn't enough to notice it.", "Stand together and look at the colors half an hour before totality.", "Look again just before totality and during it.", "Don't rely on a photo. The effect is in your eyes, and a camera doesn't have it."], warn: "", src: ["NPR, on the Purkinje effect", "https://www.npr.org/sections/solar-eclipse/2024/04/06/1243056499/solar-eclipse-light-colors-shadows-vision-visual-effects"] },
    { id: "temp", name: "Two thermometers", level: "Medium", gear: ["Two matching digital thermometers", "Shade for both", "A pole at least 1.5 m tall", "Notebook or logger"], when: "An hour before first contact to an hour after the end", jump: "after",
      p: "The air cools as sunlight fades, but it lags behind. Air near the ground reacts differently from air higher up.", t: "The surface loses its heating first, so the lowest air responds soonest and can become colder than the air above it: an inversion. Compare the two sensors with each other rather than trusting either reading alone.",
      steps: ["Put both thermometers side by side for ten minutes and note any difference.", "Fix one near the ground and one at 1.5 m or higher. Keep both in shade.", "Write down both readings every five minutes, and every minute near totality.", "Find when each reached its lowest point, and how long that was after mid-eclipse."], warn: "", src: ["Eclipse-Chasers, eclipse weather experiments", "https://www.eclipse-chasers.com/article/papers/tseWeather.shtml"] },
    { id: "bands", name: "Shadow bands", level: "Medium, may not appear", gear: ["White sheet or board about 1 m wide", "Ruler or tape laid on it", "Phone or camera shooting video"], when: "The last minute before totality and the first after it", jump: "last",
      p: "Faint, wavy lines of light and dark can race across pale surfaces just before and after totality. Many people never notice them, and at some eclipses they don't appear.", t: "The leading explanation is turbulent air bending light from the thin crescent, much as it makes stars twinkle. The cause is still debated. A 2024 balloon study found no sign of them high up, which fits an origin in the lower air but doesn't prove it.",
      steps: ["Lay the sheet flat with the ruler on it. Mark which way is north and the direction to the Sun.", "Start the video five minutes before totality, with fixed focus and exposure.", "Glance at the sheet in the last minute, then forget it and look up.", "Afterward, measure the gap between bands and how far one moves between frames."], warn: "", src: ["NASA, exploring shadow bands", "https://science.gsfc.nasa.gov/attic/eclipse2017.gsfc.nasa.gov/exploring-shadow-bands.html"], src2: ["2024 balloon study", "https://arxiv.org/pdf/2601.13335"] },
    { id: "flash", name: "Flash spectrum", level: "Hard", gear: ["Camera with a telephoto lens or small telescope", "Transmission grating, 100 or 200 lines/mm", "Tripod or tracking mount"], when: "A few seconds at second and third contact", jump: "flash",
      p: "Spread sunlight into colors and you get a smooth rainbow. For a few seconds, as the last of the Sun's surface vanishes, it breaks into separate colored arcs. Each one is a gas glowing at the Sun's edge.", t: "With the photosphere covered, the chromosphere's emission lines stand alone, and each line forms its own image of the arc. The spread on the sensor is roughly focal length × wavelength × lines per mm when the grating is on the front of the lens.",
      steps: ["Test the whole setup on the Moon or a bright star weeks before.", "Turn the grating so the spectrum spreads across the crescent, not along it.", "Use the calculator here to check that the spectrum fits your sensor.", "Shoot a burst from a few seconds before second contact until a few seconds after."], warn: "A grating is not a solar filter. Keep a solar filter on the front until the diamond ring, and never look through the lens.", src: ["Astroshop, the flash spectrum of the chromosphere", "https://www.astroshop.eu/magazine/practical-tips/weigand-s-technical-tips/the-flash-spectrum-of-the-chromosphere/i,1526"] },
    { id: "radio", name: "Listen to the ionosphere", level: "Hard", gear: ["AM or shortwave radio", "Amateur radio license, only if you want to transmit"], when: "An hour before to an hour after mid-eclipse", jump: "total",
      p: "Sunlight keeps the upper air electrically charged. When the Moon's shadow passes, it behaves more like night, and distant stations can come in that you normally hear only after dark.", t: "In 2017, HamSCI volunteers found signals traveling farther and night-time frequencies becoming usable. Absorption in the lowest layer drops quickly once sunlight goes. The path drawn here is a sketch, not a prediction.",
      steps: ["In the evenings before, list distant AM stations you can hear only at night.", "On the day, tune to one from an hour before mid-eclipse and note its strength every five minutes.", "Keep the radio and antenna in the same place throughout.", "HamSCI runs organized projects that anyone can join."], warn: "", src: ["NASA, tuning in to eclipse radio", "https://science.nasa.gov/solar-system/skywatching/nasa-funded-science-projects-tuning-in-to-eclipse-radio"] }
  ];
  var O = { pinhole: { hole: 4, dist: 100, shape: "colander" }, shadows: { height: 100 }, bands: { boost: true, seed: 1, show: false }, flash: { lines: 200, focal: 500 } };
  function tmp(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return (s & 0xfffff) / 0x100000; }; }

  // Moon's center from the Sun's, in Sun radii: x to the right and y up as you face the Sun.
  function moon(sc) { var a = (sc.at.pa - sc.at.q) * D; return { x: -sc.at.sep * Math.sin(a), y: sc.at.sep * Math.cos(a), k: sc.at.k }; }
  function samples(m, n) { // points spread evenly over the uncovered part, where the Sun has radius 1
    var out = [], N = n; for (var pass = 0; pass < 5 && out.length < n * 0.6; pass++, N *= 4) { out = []; for (var i = 0; i < N; i++) { var r = Math.sqrt((i + 0.5) / N), a = i * 2.399963, x = r * Math.cos(a), y = r * Math.sin(a); if (Math.hypot(x - m.x, y - m.y) > m.k) out.push([x, y]); } }
    if (out.length > n * 1.5) { var st = out.length / n, o = []; for (i = 0; i < n; i++) o.push(out[Math.floor(i * st)]); out = o; }
    return out;
  }
  function crescent(g, x, y, r, m, flip) { // fills the uncovered Sun
    g.beginPath(); g.arc(x, y, r, 0, 7); g.save(); g.clip(); g.beginPath(); g.rect(x - r * 2, y - r * 2, r * 4, r * 4); g.moveTo(x + m.x * r + m.k * r, y + (flip ? 1 : -1) * m.y * r); g.arc(x + m.x * r, y + (flip ? 1 : -1) * m.y * r, m.k * r, 0, 7, true); g.fill("evenodd"); g.restore();
  }
  function label(g, s, x, y, al, c) { g.font = "14px Geist, sans-serif"; g.textAlign = al || "left"; g.textBaseline = "middle"; g.lineWidth = 3; g.lineJoin = "round"; g.strokeStyle = "#0b0a09b0"; g.strokeText(s, x, y); g.fillStyle = c || "#f0ebe3"; g.fillText(s, x, y); }
  function ground(g, w, h, a, b) { var q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  var top = 66;

  var DIGITS = { 0: "0110100110011001100101100000", 1: "0010011000100010001000100111", 2: "0110100100010010010010001111", 3: "1110000100010110000100011110", 4: "0010011010101010111100100010", 6: "0110100010001110100110010110", 7: "1111000100010010001001000100", 8: "0110100110010110100110010110" };
  DIGITS[0] = "0110100110011001100110010110";
  function pinhole(g, w, h, c) {
    var o = O.pinhole, m = moon(c.scene), mm = Math.min(w, h * 1.5) / 420, img = o.dist * 10 * SUN * mm, hole = o.hole * mm, r = img / 2, R = r + hole / 2 + 3, s = tmp(R * 2, R * 2), q = s.getContext("2d");
    ground(g, w, h, "#3d3833", "#2c2825");
    q.globalCompositeOperation = "lighter"; q.fillStyle = "rgba(255,236,196," + 1 / 36 + ")"; for (var i = 0; i < 36; i++) { var a = i * 2.399963, d = hole / 2 * Math.sqrt((i + 0.5) / 36); crescent(q, R + d * Math.cos(a), R + d * Math.sin(a), r, m, true); }
    g.globalCompositeOperation = "lighter"; var put = function (x, y, z) { g.globalAlpha = z; g.drawImage(s, x - R, y - R); }, cx = w / 2, cy = h / 2 + 14, step = Math.max(hole + 9 * mm, img * 1.12);
    if (o.shape === "colander") { for (var y = -7; y <= 7; y++) for (var x = -9; x <= 9; x++) { var px = (x + (y & 1) / 2) * step, py = y * step * 0.87; if (Math.hypot(px, py) < Math.min(w, h) * 0.4) put(cx + px, cy + py, 0.9); } }
    else if (o.shape === "leaves") { var f = rnd(77); for (i = 0; i < 150; i++) put(f() * w, top + f() * (h - top), 0.2 + 0.6 * f() * f()); }
    else { var str = String(c.ecl.date[0]), st = Math.min(w / 21, h / 9, 34); str.split("").forEach(function (ch, n) { for (var j = 0; j < 28; j++) if (DIGITS[ch] && DIGITS[ch][j] === "1") put(cx + (n * 5 + j % 4 - 9) * st, cy + (Math.floor(j / 4) - 3) * st, 0.9); }); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    return c.scene.unc < 1e-4 ? "No sunlight, so no images" : "Each image is " + (o.dist * 10 * SUN).toFixed(1) + " mm wide" + (o.hole > o.dist * 10 * SUN * 0.6 ? ", and the holes are too big for sharp ones" : "");
  }
  function shadows(g, w, h, c) {
    var o = O.shadows, wide = w > 560, n = wide ? 2 : 1, cw = w / n, pxmm = cw / 150, blur = o.height * 10 * SUN / 2 * pxmm, now = moon(c.scene), full = { x: 9, y: 9, k: 1 }, H = wide ? h : h / 2;
    [full, now].forEach(function (m, i) {
      var x0 = wide ? i * cw : 0, y0 = wide ? 0 : i * H, pts = samples(m, 60), dark = i && c.scene.unc < 1e-4, L = tmp(cw, H), q = L.getContext("2d"), cx = cw / 2, cy = H * (wide ? 0.88 : 0.93), len = Math.min(cw * 0.46, H * 0.66);
      g.fillStyle = dark ? "#1a1816" : i ? "#a89f92" : "#cdc3b4"; g.fillRect(x0, y0, cw, H);
      if (!dark) { q.globalCompositeOperation = "lighter"; q.strokeStyle = "rgba(0,0,0," + 0.8 / pts.length + ")"; q.lineCap = "round";
        pts.forEach(function (p) { var dx = p[0] * blur, dy = p[1] * blur; q.beginPath(); for (var j = 0; j <= 12; j++) { var a = (-90 + (j - 6) * 14.5) * D; q.moveTo(cx + dx + Math.cos(a) * len * 0.1, cy + dy + Math.sin(a) * len * 0.1); q.lineTo(cx + dx + Math.cos(a) * len, cy + dy + Math.sin(a) * len); } q.lineWidth = Math.max(1, 1.1 * pxmm); q.stroke(); });
        g.drawImage(L, x0, y0); g.save(); g.translate(x0 + cw - (wide ? 62 : 44), y0 + (wide ? 150 : H * 0.62)); g.fillStyle = "#fff3d2"; g.shadowColor = "#0006"; g.shadowBlur = 6; crescent(g, 0, 0, wide ? 26 : 18, m); g.restore(); }
      label(g, dark ? "No direct sunlight" : i ? "At this moment" : "Ordinary Sun", x0 + 18, y0 + (wide ? 150 : H * 0.62));
    });
    g.fillStyle = "#0b0a09"; if (wide) g.fillRect(cw - 1, 0, 2, h); else g.fillRect(0, H - 1, w, 2);
    return "Shadows of thin wires held " + o.height + " cm above the ground";
  }
  function rods(sc) { var q = Math.log2(Math.max(sc.unc, 1e-6)); return ENGINE.clamp((-4 - q) / 10, 0, 1) * 0.85; }
  function colors(g, w, h, c) {
    var sw = [["Red", 0.50, 0.03, 0.03], ["Orange", 0.62, 0.20, 0.03], ["Yellow", 0.62, 0.46, 0.06], ["Green", 0.09, 0.27, 0.07], ["Blue-green", 0.04, 0.27, 0.27], ["Blue", 0.05, 0.10, 0.42]], k = rods(c.scene), pad = 14, y0 = top + 26, rh = (h - y0 - 56) / sw.length, cw = (w - pad * 2 - 6) / 2;
    g.fillStyle = "#12100f"; g.fillRect(0, 0, w, h); var css = function (v) { return "rgb(" + v.map(function (x) { return Math.round(255 * Math.pow(ENGINE.clamp(x, 0, 1), 1 / 2.2)); }).join(",") + ")"; };
    sw.forEach(function (s, i) {
      var rgb = [s[1], s[2], s[3]], rod = 0.02 * rgb[0] + 0.62 * rgb[1] + 0.5 * rgb[2], night = [rod * 0.55, rod * 0.68, rod * 0.85], dim = 1 - 0.55 * k, now = rgb.map(function (v, j) { return (v * (1 - k) * (j ? 1 : 1 - 0.5 * k) + night[j] * k) * dim; }), y = y0 + i * rh;
      [rgb, now].forEach(function (col, j) { var x = pad + j * (cw + 6); g.fillStyle = css(col); g.fillRect(x, y, cw, rh - 6); for (var z = 0; z < cw; z += 7) { g.fillStyle = z % 14 ? "#ffffff0a" : "#00000014"; g.fillRect(x + z, y, 3.5, rh - 6); } }); label(g, s[0], pad + 12, y + rh / 2 - 3);
    });
    label(g, "Daylight", pad + cw - 8, y0 - 14, "right"); label(g, "At this moment", pad + cw + 14, y0 - 14);
    return k < 0.05 ? "Still too bright for the effect" : k < 0.5 ? "The shift is starting" : "Reds have sunk, blue-greens hold up";
  }
  var tcache = {};
  function curve(c) {
    var L = c.loc, key = c.ecl.id + c.place.lat + "," + c.place.lon; if (tcache.key === key) return tcache;
    var a = L.c1 - 1, b = L.c4 + 1, n = 260, light = [], low = [], high = [], x = 1, y = 1, dt = (b - a) / n;
    for (var i = 0; i <= n; i++) { var q = ENGINE.at(c.ecl, a + dt * i, c.place.lat, c.place.lon), f = ENGINE.uncovered(q.sep, q.k); x += (f - x) * dt / 0.22; y += (f * 0.6 + 0.4 - y) * dt / 0.42; light.push(f); low.push(x); high.push(y); }
    return (tcache = { key: key, a: a, b: b, light: light, low: low, high: high });
  }
  function temp(g, w, h, c) {
    g.fillStyle = "#12100f"; g.fillRect(0, 0, w, h); if (c.loc.kind === "none") return "";
    var q = curve(c), m = w < 600, x0 = m ? 18 : 60, x1 = w - (m ? 18 : 150), y0 = top + 40, y1 = h - 70, X = function (i) { return x0 + (x1 - x0) * i / (q.light.length - 1); }, Y = function (v) { return y1 - (y1 - y0) * v; };
    if (c.loc.c2) { g.fillStyle = "#2a4459"; var a = x0 + (x1 - x0) * (c.loc.c2 - q.a) / (q.b - q.a), b = x0 + (x1 - x0) * (c.loc.c3 - q.a) / (q.b - q.a); g.fillRect(a, y0, Math.max(2, b - a), y1 - y0); }
    g.strokeStyle = "#38322c"; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y1 + 0.5); g.lineTo(x1, y1 + 0.5); g.stroke();
    [["light", "#dcae5c", "Sunlight"], ["low", "#ff7650", "Near the ground"], ["high", "#93b7d4", "Air at 1.5 m"]].forEach(function (s, n) {
      var v = q[s[0]]; g.strokeStyle = s[1]; g.lineWidth = 2; g.beginPath(); v.forEach(function (z, i) { if (i) g.lineTo(X(i), Y(z)); else g.moveTo(X(i), Y(z)); }); g.stroke();
      var lo = v.indexOf(Math.min.apply(null, v)); if (n) { g.fillStyle = s[1]; g.beginPath(); g.arc(X(lo), Y(v[lo]), 5, 0, 7); g.fill(); }
      if (m) { g.fillStyle = s[1]; g.fillRect(18 + n * 112, y1 + 20, 12, 3); g.font = "12px Geist, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = "#f0ebe3"; g.fillText(s[2], 34 + n * 112, y1 + 22); }
      else { g.fillStyle = s[1]; g.fillRect(x1 + 14, y0 + 8 + n * 26, 14, 3); label(g, s[2], x1 + 36, y0 + 10 + n * 26); }
    });
    var cur = x0 + (x1 - x0) * ENGINE.clamp((c.t - q.a) / (q.b - q.a), 0, 1); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cur, y0 - 8); g.lineTo(cur, y1); g.stroke();
    label(g, "Warmer and brighter", x0, y0 - 16, "left", "#b3aaa0"); if (!m) label(g, "Dots mark the lowest point", x0, y1 + 22, "left", "#b3aaa0");
    return "Shape only: real drops vary with weather and place";
  }
  function bandSet() { var f = rnd(O.bands.seed * 7919 + 3); return { gap: 5 + Math.round(f() * 9), speed: 0.8 + Math.round(f() * 24) / 10, tilt: -35 + f() * 70, ph: f() * 9 }; }
  function bands(g, w, h) {
    var b = bandSet(), k = Math.min(w, 900) / 100, img = tmp(w / 3, h / 3), q = img.getContext("2d"), id = q.createImageData(img.width, img.height), T = performance.now() / 1000, ca = Math.cos(b.tilt * D), sa = Math.sin(b.tilt * D), amp = O.bands.boost ? 0.24 : 0.022, d = id.data;
    // k: pixels per cm. Slowed so that the eye can follow: the real speed is given when revealed.
    for (var y = 0, i = 0; y < img.height; y++) for (var x = 0; x < img.width; x++, i += 4) { var X = x * 3 / k, Y = y * 3 / k, u = (X * ca + Y * sa) - b.speed * 10 * T, v = -X * sa + Y * ca, z = u / b.gap + 0.32 * Math.sin(v / 13 + b.ph + T * 0.7) + 0.2 * Math.sin(v / 5.3 + u / 31 + b.ph * 2), s = Math.sin(z * 6.2832) * (0.62 + 0.38 * Math.sin(u / 17 + v / 19 + T)), l = 0.56 * (1 + amp * s); d[i] = 255 * l * 0.99; d[i + 1] = 255 * l * 0.96; d[i + 2] = 255 * l * 0.92; d[i + 3] = 255; }
    q.putImageData(id, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0, w, h);
    var ry = h - 96, x0 = Math.max(16, (w - 100 * k) / 2), n = Math.floor((w - x0 * 2) / k); g.fillStyle = "#c79a58"; g.fillRect(x0, ry, n * k, 34); g.strokeStyle = "#2b1c0c"; g.lineWidth = 1; g.fillStyle = "#2b1c0c"; g.font = "12px Geist, sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.beginPath(); for (i = 0; i <= n; i++) { g.moveTo(x0 + i * k + 0.5, ry); g.lineTo(x0 + i * k + 0.5, ry + (i % 10 ? i % 5 ? 6 : 10 : 15)); if (i % 10 === 0 && i && i < n) g.fillText(i, x0 + i * k, ry + 29); } g.stroke();
    return O.bands.show ? b.gap + " cm apart, moving " + b.speed.toFixed(1) + " m/s (slowed 10 times here)" : "How far apart are they? The ruler is in centimeters";
  }
  function wave(l) { var r = 0, gg = 0, b = 0; if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { gg = (l - 440) / 50; b = 1; } else if (l < 510) { gg = 1; b = (510 - l) / 20; } else if (l < 580) { r = (l - 510) / 70; gg = 1; } else if (l < 645) { r = 1; gg = (645 - l) / 65; } else r = 1; var f = l < 420 ? 0.35 + 0.65 * (l - 380) / 40 : l > 680 ? 0.3 : 1; return [r * f, gg * f, b * f]; }
  var LINES = [[656.3, "Hydrogen", 1], [587.6, "Helium", 0.55], [486.1, "Hydrogen", 0.6], [434.0, "Hydrogen", 0.45], [396.8, "Calcium", 0.6], [393.4, "", 0.6]];
  function flash(g, w, h, c) {
    var o = O.flash, W = 36, k = (w - 30) / W, H = Math.min(h - top - 110, 24 * k), y0 = top + 10 + (h - top - 110 - H) / 2, m = moon(c.scene), cy = y0 + H / 2, pos = function (l) { return o.focal * l * 1e-6 * o.lines; }, a = pos(385), b = pos(670), fit = b - a + o.focal * SUN <= W, mid = (a + b) / 2, X = function (l) { return w / 2 + (pos(l) - mid) * k; }, r = o.focal * SUN / 2 * k;
    g.fillStyle = "#1b1917"; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(15, y0, W * k, H); g.clip(); g.fillStyle = "#030303"; g.fillRect(15, y0, W * k, H); g.globalCompositeOperation = "lighter";
    var unc = c.scene.left.f, tot = c.scene.unc < 1e-5; if (!tot || unc > 0) { var br = ENGINE.clamp(1.1 + Math.log2(Math.max(unc, 1e-7)) / 26, 0, 1), st = 2.5; if (br > 0) for (var l = 388; l < 672; l += st) { var q = wave(l).map(function (v) { return Math.round(255 * v * br * Math.min(1, 1.8 * st * (pos(l + 1) - pos(l)) * k / Math.max(3, r * 0.25))); }); g.fillStyle = "rgb(" + q + ")"; if (tot) { g.beginPath(); g.arc(X(l) + c.scene.left.x * -r, cy - c.scene.left.y * r, 1.5, 0, 7); g.fill(); } else crescent(g, X(l), cy, r, m); } }
    var arcs = 0; if (c.scene.unc < 0.003) LINES.forEach(function (L) { var col = wave(L[0]).map(function (v) { return Math.round(255 * Math.min(1, v * 0.9 + 0.12)); }); g.strokeStyle = "rgb(" + col + ")"; g.lineWidth = Math.max(2, r * 0.04); g.globalAlpha = 0.4 + 0.6 * L[2]; g.beginPath(); var pen = false; for (var i = 0; i <= 240; i++) { var t = i / 240 * 2 * Math.PI, x = 1.012 * Math.cos(t), y = 1.012 * Math.sin(t), vis = Math.hypot(x - m.x, y - m.y) > m.k; if (vis) { arcs++; if (pen) g.lineTo(X(L[0]) + x * r, cy - y * r); else g.moveTo(X(L[0]) + x * r, cy - y * r); } pen = vis; } g.stroke(); });
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.restore(); g.strokeStyle = "#38322c"; g.lineWidth = 1; g.strokeRect(15.5, y0 + 0.5, W * k, H);
    var prev = 1e4; if (arcs) LINES.forEach(function (L) { if (L[1] && X(L[0]) > 30 && X(L[0]) < w - 30 && prev - X(L[0]) > 68 && (prev = X(L[0]))) label(g, L[1], X(L[0]), y0 + H + 14, "center"); });
    return (arcs ? "The flash spectrum" : c.scene.unc < 1e-5 ? "Too late: the Moon has covered the glowing layer" : "A continuous rainbow") + (fit ? "" : ". The spectrum is wider than the sensor");
  }
  function radio(g, w, h, c) {
    var cov = 1 - c.scene.unc, R = w * 1.5, cx = w / 2, cy = h * 0.8 + R, layer = function (hh, th, col, a) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = th; g.beginPath(); g.arc(cx, cy, R + hh, -Math.PI, 0); g.stroke(); g.globalAlpha = 1; };
    ground(g, w, h, "#07080a", "#121a22"); var hF = h * 0.52, hD = h * 0.22; layer(hF, h * 0.09, "#93b7d4", 0.30); layer(hD, h * 0.09, "#dcae5c", 0.42 * (1 - 0.9 * cov));
    g.fillStyle = "#2b2521"; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); var at = function (x, hh) { var a = Math.asin((x - cx) / R); return [cx + (R + hh) * Math.sin(a), cy - (R + hh) * Math.cos(a)]; };
    var A = at(w * 0.14, 0), B = at(w * 0.86, 0), F = at(w * 0.5, hF - h * 0.045), s = ENGINE.clamp(cov * 1.15 - 0.15, 0, 1), dash = function (p, q, a) { g.globalAlpha = a; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.globalAlpha = 1; };
    g.strokeStyle = "#fff"; g.lineWidth = 2; var mid = function (p, q, u) { return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; }, c1 = mid(A, F, 0.45); dash(A, c1, 0.95); dash(c1, F, 0.12 + 0.8 * s); dash(F, B, 0.06 + 0.8 * s);
    [A, B].forEach(function (p, i) { g.strokeStyle = "#dcae5c"; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0], p[1] + 4); g.lineTo(p[0], p[1] - 34); g.stroke(); label(g, i ? "You" : "Station", p[0], p[1] + 22, "center"); });
    label(g, "Upper layer, bends signals back", w / 2, Math.max(cy - R - hF - 2, 66), "center"); label(g, "Lower layer, absorbs signals in daylight", w / 2, cy - R - hD, "center");
    return s < 0.2 ? "Daylight: the lower layer soaks up the signal" : s < 0.8 ? "The lower layer is fading" : "Like night: the distant station gets through";
  }
  var DRAW = { pinhole: pinhole, shadows: shadows, colors: colors, temp: temp, bands: bands, flash: flash, radio: radio };
  function draw(id, cv, k, ctx) { var g = cv.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; return DRAW[id](g, cv.width / k, cv.height / k, ctx); }
  function range(key, name, unit, a, b, st) { var p = key.split("."), v = O[p[0]][p[1]]; return '<label class="field"><span>' + name + " <output>" + v + " " + unit + '</output></span><input type="range" data-lab="' + key + '" data-unit="' + unit + '" min="' + a + '" max="' + b + '" step="' + st + '" value="' + v + '"></label>'; }
  function controls(id) {
    if (id === "pinhole") return '<label class="field"><span>Holes</span><select data-lab="pinhole.shape">' + [["colander", "Colander"], ["leaves", "Gaps between leaves"], ["year", "Punched to spell the year"]].map(function (s) { return '<option value="' + s[0] + '"' + (O.pinhole.shape === s[0] ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") + "</select></label>" + range("pinhole.hole", "Hole width", "mm", 1, 12, 1) + range("pinhole.dist", "Distance to the ground", "cm", 30, 300, 10);
    if (id === "shadows") return range("shadows.height", "Height above the ground", "cm", 10, 200, 10);
    if (id === "bands") return '<label class="sw"><input type="checkbox" data-lab="bands.boost"' + (O.bands.boost ? " checked" : "") + '><span>Boost the contrast<small>Real bands are faint. Switch this off to see how easy they are to miss</small></span></label><div class="nav"><button type="button" class="btn" data-labdo="new">New bands</button><button type="button" class="btn" data-labdo="show">Show the answer</button></div><p class="note">The spacing and speed here are made up for practice.</p>';
    if (id === "flash") { var o = O.flash, x = o.focal * 285e-6 * o.lines + o.focal * SUN; return '<label class="field"><span>Grating</span><select data-lab="flash.lines">' + [100, 200, 300, 600].map(function (n) { return '<option value="' + n + '"' + (n === o.lines ? " selected" : "") + ">" + n + " lines/mm</option>"; }).join("") + "</select></label>" + range("flash.focal", "Focal length", "mm", 50, 600, 10) + '<p class="msg' + (x > 36 ? " bad" : "") + '" id="labFit">' + fit(x) + "</p>"; }
    return "";
  }
  function fit(x) { return "The spectrum is about " + x.toFixed(0) + " mm wide. A full-frame sensor is 36 mm, so it " + (x > 36 ? "doesn't fit." : "fits."); }
  function set(key, v) { var p = key.split("."); O[p[0]][p[1]] = v; if (p[0] === "flash" && document.getElementById("labFit")) { var o = O.flash, x = o.focal * 285e-6 * o.lines + o.focal * SUN, el = document.getElementById("labFit"); el.textContent = fit(x); el.classList.toggle("bad", x > 36); } }
  function act(a) { if (a === "new") { O.bands.seed++; O.bands.show = false; } else O.bands.show = true; }
  return { LIST: LIST, O: O, draw: draw, controls: controls, set: set, act: act, byId: function (id) { return LIST.find(function (x) { return x.id === id; }); } };
})();

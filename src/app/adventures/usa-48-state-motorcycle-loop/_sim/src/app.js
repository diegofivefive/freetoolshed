(function () {
  "use strict";
  var L = window.LOOP;
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.getElementById("map");
  var list = document.getElementById("days");
  var roadList = document.getElementById("roads");
  var info = document.getElementById("dayinfo");
  var chips = document.getElementById("chips");

  var REGIONS = [
    ["all", "Whole loop", 1, 46],
    ["mw", "Plains & Great Lakes", 1, 9],
    ["ne", "Northeast", 10, 15],
    ["ap", "Appalachia", 16, 21],
    ["so", "Gulf & Texas", 22, 28],
    ["sw", "Southwest", 29, 35],
    ["pac", "Pacific", 36, 39],
    ["nr", "Rockies & Plains", 40, 46]
  ];
  var region = REGIONS[0];
  var tab = "days";      // "days" or "roads": which list is open, and what the map highlights
  var sel = 0;           // selected day, 0 for none
  var road = "";         // selected signature road, by state code

  // Follow the site's light/dark theme when embedded (same origin), else the system setting.
  function applyTheme() {
    var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    try {
      if (window.parent !== window && window.parent.document) {
        dark = window.parent.document.documentElement.classList.contains("dark");
      }
    } catch (e) { /* not same origin: keep system setting */ }
    document.documentElement.classList.toggle("dark", dark);
  }
  applyTheme();
  try {
    if (window.parent !== window) {
      new window.parent.MutationObserver(applyTheme).observe(window.parent.document.documentElement, { attributes: true, attributeFilter: ["class"] });
    }
  } catch (e) { /* ignore */ }
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  var ROADS = {}, STATE = {};
  L.anchors.forEach(function (a) { ROADS[a.st] = a; });
  L.states.forEach(function (s) { STATE[s.st] = s.name; });
  function anchorName(st) { return ROADS[st] ? ROADS[st].name : st; }

  // ---- starting town. Days keep their published number (d.n) inside this file; num() gives
  // the number shown, counted from the chosen start. The page shares the choice through
  // localStorage: see src/lib/usa-48-loop/start-store.ts for its side.
  var N = L.days.length, START_KEY = "usa-48-loop-start", DATE_KEY = "usa-48-loop-date";
  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* blocked: lasts for this visit */ } }
  function validStart(v) { v = Number(v); return v >= 1 && v <= N && v % 1 === 0 ? v : 1; }
  var start = validStart(stored(START_KEY));
  var leaving = parseDate(stored(DATE_KEY));

  function num(n) { return (n - start + N) % N + 1; }
  function lastDay() { return (start + N - 2) % N + 1; }
  function inOrder() { return L.days.slice(start - 1).concat(L.days.slice(0, start - 1)); }
  function restAfter(d) { return d.rest && d.n !== lastDay(); }
  function townOnly(name) { return name.replace(/, [A-Z]{2}$/, ""); }
  function parseDate(v) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || "");
    return m && +m[1] > 2000 ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null;
  }
  // The date of a day's ride, with the rest days before it counted.
  function dateOf(n, from) {
    var days = inOrder(), rests = 0;
    for (var i = 0; days[i].n !== n; i++) if (restAfter(days[i])) rests++;
    return new Date(from.getFullYear(), from.getMonth(), from.getDate() + i + rests, 12);
  }
  // North Dakota's road starts at the end of the day before the one it is listed under.
  function roadDays(a) {
    if (a.st !== "ND") return "Day " + num(a.day);
    var x = num(a.day - 1), y = num(a.day);
    return "Days " + Math.min(x, y) + " and " + Math.max(x, y);
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ---- figures
  document.getElementById("f-mi").textContent = fmt(L.total_mi);
  document.getElementById("f-days").textContent = L.days.length;
  document.getElementById("f-h").textContent = "~" + fmt(L.total_h);
  document.getElementById("f-int").textContent = (100 * L.interstate_mi / L.total_mi).toFixed(1) + "%";

  // ---- map layers. "World" groups are scaled with the map; marks and labels keep
  // their size and are only moved.
  var worldA = el("g", {}, svg);
  el("path", { d: L.land, "class": "land" }, worldA);
  // The reference layer sits between the land and the state lines.
  var D = window.DETAIL, shapes = {};
  ["park", "lake", "river", "rd2", "rd1", "rd0"].forEach(function (k) { shapes[k] = el("path", { "class": k }, worldA); });
  el("path", { d: L.inner, "class": "inner" }, worldA);
  var gStates = el("g", {}, svg);
  var worldB = el("g", {}, svg);
  var gLegs = el("g", {}, worldB);
  var gLegHits = el("g", { "class": "g-leghits" }, worldB);
  var gRoads = el("g", { "class": "g-roads" }, worldB);
  var gSel = el("g", {}, worldB);
  var gPlaces = el("g", { "class": "places" }, svg);
  var gMarks = el("g", { "class": "marks" }, svg);

  var marks = [];        // { at, node }: moved on every view change
  function mark(at, parent, cls) {
    var g = el("g", cls ? { "class": cls } : {}, parent);
    marks.push({ at: at, node: g });
    return g;
  }
  var titles = [];       // hover text of each day's line
  function line(d, title, parent, hitParent, cls, onPick) {
    var p = el("path", { d: d, "class": cls }, parent);
    var h = el("path", { d: d, "class": "hit" }, hitParent);
    var t = el("title", {}, h); t.textContent = title;
    if (cls === "leg") titles.push(t);
    h.addEventListener("click", onPick);
    return p;
  }

  // States too small for a label until the map is zoomed in.
  var SMALL = { CT: 1, RI: 1, NJ: 1, DE: 1, MD: 1, NH: 1, VT: 1, MA: 1 };
  var stateLabels = L.states.map(function (s) {
    return { s: s, node: el("text", { "class": "state", y: 4 }, mark(s.at, gStates)) };
  });

  var legs = [], nights = [], roads = {};
  L.days.forEach(function (d) {
    legs.push(line(d.path, "", gLegs, gLegHits, "leg", function () { pick(d.n, true); }));
    var g = mark(d.end, gMarks);
    nights.push({ g: g, dot: el("circle", { "class": "night" }, g), lbl: el("text", { "class": "lbl", x: 9, y: 4 }, g) });
    nights[d.n - 1].lbl.textContent = townOnly(d.to);
  });
  L.anchors.forEach(function (a) {
    roads[a.st] = line(a.path, a.name + ", " + STATE[a.st], gRoads, gRoads, "road", function () { pickRoad(a.st, true); });
  });
  var roadEnds = [0, 1].map(function () {
    var m = { at: [0, 0], node: el("g", {}, gMarks) };
    el("circle", { r: 5.5, "class": "roadend" }, m.node);
    marks.push(m);
    return m;
  });
  var gHome = el("g", {}, gMarks), home = { at: L.home, node: gHome };
  marks.push(home);
  el("rect", { x: -6, y: -6, width: 12, height: 12, "class": "homept", transform: "rotate(45)" }, gHome);
  el("text", { x: 13, y: 5, "class": "lbl homelbl", id: "homelbl" }, gHome);

  // ---- view: a map point p is drawn at p * s + (x, y)
  var MAX_S = 40;        // closest zoom, in pixels per map unit (about 4.7 km)
  var FIT_S = 12;        // closest zoom used when a region button moves the map
  var W = 0, H = 0, s0 = 1, view = { s: 1, x: 0, y: 0 };
  var queued = false, flight = 0;
  var aim = null;        // works out where the current flight ends; asked again if the map changes size
  var zIn = document.getElementById("z-in"), zOut = document.getElementById("z-out"), zAll = document.getElementById("z-all");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  function zoomedIn() { return view.s > s0 * 1.01; }

  function limit(v) {
    var s = clamp(v.s, s0, MAX_S);
    var w = L.vb[0] * s, h = L.vb[1] * s;
    return {
      s: s,
      x: w <= W ? (W - w) / 2 : clamp(v.x, W - w, 0),
      y: h <= H ? (H - h) / 2 : clamp(v.y, H - h, 0)
    };
  }
  function setView(v) {
    view = limit(v);
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }
  function draw() {
    queued = false;
    var s = view.s, t = "translate(" + view.x.toFixed(2) + " " + view.y.toFixed(2) + ") scale(" + s.toFixed(4) + ")";
    worldA.setAttribute("transform", t);
    worldB.setAttribute("transform", t);
    marks.forEach(function (m) {
      m.node.setAttribute("transform", "translate(" + (m.at[0] * s + view.x).toFixed(1) + " " + (m.at[1] * s + view.y).toFixed(1) + ")");
    });
    var u = clamp(W / 1000, 0.55, 1.15) * Math.min(1.7, Math.pow(s / s0, 0.22));
    svg.style.setProperty("--u", u.toFixed(3));
    stateLabels.forEach(function (l) {
      var text = s < (SMALL[l.s.st] ? 3 : 0.7) ? "" : s < 1.8 ? l.s.st : l.s.name;
      if (l.node.textContent !== text) l.node.textContent = text;
    });
    nights.forEach(function (n, i) {
      // The town at both ends of a picked day; the start has its own mark.
      var on = tab === "days" && sel && (sel === i + 1 || sel === (i + 1) % N + 1);
      n.g.style.display = lastDay() === i + 1 ? "none" : "";
      n.dot.setAttribute("r", (tab === "days" && sel === i + 1 ? 5.5 : 3.6 * Math.min(1.3, u)).toFixed(1));
      n.lbl.style.display = s >= 3.5 || on ? "" : "none";
    });
    // Not zoomed in: one finger scrolls the page. Zoomed in: it moves the map.
    svg.style.touchAction = zoomedIn() ? "none" : "pan-x pan-y";
    placed.forEach(put);
    if (!detailTimer) detailTimer = setTimeout(drawDetail, 120);
    zIn.disabled = s >= MAX_S * 0.999;
    zOut.disabled = zAll.disabled = !zoomedIn();
  }

  // ---- reference layer: roads, towns, parks and water, more of them the closer the map is.
  // Refreshed at most every 120 ms while the map moves; what is drawn reaches past the edges.
  var detailTimer = 0, drawn = {}, placed = [];
  var TOWN_MIN = [[11, 0], [8, 1000], [6, 4000], [4, 15000], [2.5, 80000], [1.5, 400000]];
  var ROAD_FROM = [1.5, 2.6, 5], SIGN_FROM = [2.6, 5, 15];

  function put(l) { l.node.setAttribute("transform", "translate(" + (l.x * view.s + view.x).toFixed(1) + " " + (l.y * view.s + view.y).toFixed(1) + ")"); }

  function drawDetail() {
    detailTimer = 0;
    var s = view.s, m = 0.3;
    var x0 = (-view.x - W * m) / s, x1 = (W * (1 + m) - view.x) / s, y0 = (-view.y - H * m) / s, y1 = (H * (1 + m) - view.y) / s;
    function inView(x, y, r) { return x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1; }
    function shape(k, from, items, draws) {
      var d = s < from ? "" : items.filter(draws).map(function (i) { return i[4]; }).join("");
      if (drawn[k] !== d) { drawn[k] = d; shapes[k].setAttribute("d", d); }
    }
    shape("park", 1.5, D.parks, function (p) { return p[3][2] > x0 && p[3][0] < x1 && p[3][3] > y0 && p[3][1] < y1; });
    shape("lake", 1.5, D.lakes, function (l) { return inView(l[1], l[2], 14); });
    [0, 1, 2].forEach(function (k) {
      shape("rd" + k, ROAD_FROM[k], D.roads, function (r) { return r[0] === k && inView(r[2], r[3], 20); });
    });
    var water = s < 2.6 ? "" : D.rivers.join("");
    if (drawn.river !== water) { drawn.river = water; shapes.river.setAttribute("d", water); }

    // Labels go in by importance, and one that would cover another is left out.
    var boxes = [], signs = [];
    gPlaces.textContent = ""; placed = [];
    function screen(x, y) { return [x * s + view.x, y * s + view.y]; }
    function room(b) {
      return boxes.every(function (o) { return b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]; }) && !!boxes.push(b);
    }
    function add(x, y) { var l = { x: x, y: y, node: el("g", {}, gPlaces) }; placed.push(l); put(l); return l.node; }

    var h = screen(home.at[0], home.at[1]);
    boxes.push([h[0] - 10, h[1] - 10, h[0] + 16 + 7.5 * L.days[start - 1].from.length, h[1] + 10]);
    nights.forEach(function (n, i) {
      var p = screen(L.days[i].end[0], L.days[i].end[1]), named = n.lbl.style.display !== "none";
      if (n.g.style.display !== "none") boxes.push([p[0] - 6, p[1] - 8, p[0] + (named ? 14 + 7 * n.lbl.textContent.length : 6), p[1] + 8]);
    });
    stateLabels.forEach(function (l) {
      var p = screen(l.s.at[0], l.s.at[1]), w = 3.6 * l.node.textContent.length;
      if (w) boxes.push([p[0] - w, p[1] - 9, p[0] + w, p[1] + 7]);
    });
    if (tab === "roads" && road) roadEnds.forEach(function (m) {
      var p = screen(m.at[0], m.at[1]);
      boxes.push([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7]);
    });
    if (s < 1.5) return;

    D.parks.forEach(function (p) {
      if (!inView(p[1], p[2], 0) || Math.max(p[3][2] - p[3][0], p[3][3] - p[3][1]) * s < 45) return;
      var q = screen(p[1], p[2]), w = 3 * p[0].length;
      if (room([q[0] - w, q[1] - 7, q[0] + w, q[1] + 7])) el("text", { "class": "parklbl", y: 4 }, add(p[1], p[2])).textContent = p[0];
    });
    var least = TOWN_MIN.filter(function (t) { return s >= t[0]; })[0][1];
    for (var i = 0; i < D.towns.length && D.towns[i][3] >= least; i++) {
      var t = D.towns[i];
      if (!inView(t[1], t[2], 0)) continue;
      var q = screen(t[1], t[2]);
      if (!room([q[0] - 14, q[1] - 13, q[0] + 19 + 6.2 * t[0].length, q[1] + 13])) continue;
      var g = add(t[1], t[2]);
      el("circle", { r: t[3] >= 50000 ? 2.8 : 2, "class": "towndot" }, g);
      el("text", { "class": "town", x: 6, y: 4 }, g).textContent = t[0];
    }
    D.roads.forEach(function (r) {
      // A road the route rides (no line of its own here) gets its number sooner; short interstate spurs later.
      var from = r[0] === 2 && !r[4] ? 8 : r[0] === 0 && r[1].length > 2 ? 6 : SIGN_FROM[r[0]];
      if (!r[1] || s < from || !inView(r[2], r[3], 0)) return;
      var text = (r[0] === 0 ? "I-" : r[0] === 1 ? "US " : "") + r[1], q = screen(r[2], r[3]), w = 3 * text.length + 4;
      if (signs.some(function (o) { return o[0] === text && Math.hypot(o[1] - q[0], o[2] - q[1]) < 240; })) return;
      if (!room([q[0] - w - 2, q[1] - 9, q[0] + w + 2, q[1] + 9])) return;
      signs.push([text, q[0], q[1]]);
      var g = add(r[2], r[3]); g.setAttribute("class", "sign");
      el("rect", { x: -w, y: -7, width: 2 * w, height: 14, rx: 3 }, g);
      el("text", { y: 3.5 }, g).textContent = text;
    });
  }

  function stopFlight() { if (flight) { cancelAnimationFrame(flight); flight = 0; } }
  function fly(target) {
    stopFlight();
    aim = target;
    var a = view, b = limit(target()), t0 = 0;
    if (calm.matches || document.hidden) { setView(b); return; }
    function step(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / 500);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
      var s = a.s * Math.pow(b.s / a.s, e);
      // Move in step with the scale, so the map zooms about one fixed point.
      var f = Math.abs(b.s / a.s - 1) < 0.02 ? e : (s - a.s) / (b.s - a.s);
      flight = t < 1 ? requestAnimationFrame(step) : 0;
      setView(t < 1 ? { s: s, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f } : b);
    }
    flight = requestAnimationFrame(step);
  }
  function zoomed(v, px, py, k) {
    var s = clamp(v.s * k, s0, MAX_S), r = s / v.s;
    return { s: s, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
  }
  function whole() { return { s: s0, x: 0, y: 0 }; }
  function flyTo(v) { fly(function () { return v; }); }
  function flyWhole() { fly(whole); }
  // share: how much of the map the lines may fill; the rest shows what is around them.
  function flyToPaths(nodes, share) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    nodes.forEach(function (n) {
      var b = n.getBBox();
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    });
    fly(function () {
      var s = Math.min(FIT_S, share * W / Math.max(x1 - x0, 0.1), share * H / Math.max(y1 - y0, 0.1));
      return { s: s, x: W / 2 - s * (x0 + x1) / 2, y: H / 2 - s * (y0 + y1) / 2 };
    });
  }

  function measure() {
    var w = svg.clientWidth, h = svg.clientHeight;
    if (!w || !h) return;
    var next = Math.min(w / L.vb[0], h / L.vb[1]) * 0.98;
    var k = W ? view.s / s0 : 1;
    var cx = W ? (W / 2 - view.x) / view.s : L.vb[0] / 2, cy = W ? (H / 2 - view.y) / view.s : L.vb[1] / 2;
    var flying = flight;
    W = w; H = h; s0 = next;
    setView({ s: s0 * k, x: W / 2 - cx * s0 * k, y: H / 2 - cy * s0 * k });
    if (flying) fly(aim);
  }
  new ResizeObserver(measure).observe(svg);

  // ---- moving the map
  var moved = false;     // the last press was a drag, so its click is not a pick
  function point(e) { var r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  svg.addEventListener("wheel", function (e) {
    // Zooming out past the whole map scrolls the page, so the map never traps it.
    if (e.deltaY > 0 && !zoomedIn()) return;
    e.preventDefault();
    stopFlight();
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    var p = point(e);
    setView(zoomed(view, p[0], p[1], Math.exp(-clamp(dy, -300, 300) * (e.ctrlKey ? 0.01 : 0.002))));
  }, { passive: false });

  var drag = null;
  svg.addEventListener("mousedown", function (e) {
    if (e.button !== 0) return;
    svg.classList.add("by-mouse");
    moved = false;
    stopFlight();
    drag = { x: e.clientX, y: e.clientY, v: view };
  });
  window.addEventListener("mousemove", function (e) {
    if (!drag) return;
    if (!(e.buttons & 1)) { endDrag(); return; }
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    svg.classList.add("dragging");
    setView({ s: drag.v.s, x: drag.v.x + dx, y: drag.v.y + dy });
  });
  function endDrag() { drag = null; svg.classList.remove("dragging"); }
  window.addEventListener("mouseup", endDrag);
  svg.addEventListener("click", function (e) { if (moved) { e.stopPropagation(); moved = false; } }, true);
  // A click anywhere off the route clears the highlight.
  var cleared = null;
  function clearPick() {
    cleared = sel || road ? [sel, road] : null;
    if (!cleared) return;
    sel = 0; road = "";
    render();
  }
  svg.addEventListener("click", function (e) {
    if (e.detail < 2 && !e.target.classList.contains("hit")) clearPick();
  });
  svg.addEventListener("dblclick", function (e) {
    e.preventDefault();
    // The first click of a double click cleared the pick; zooming should keep it.
    if (cleared && !sel && !road) { sel = cleared[0]; road = cleared[1]; render(); }
    var p = point(e);
    flyTo(zoomed(view, p[0], p[1], e.shiftKey ? 0.5 : 2));
  });

  var touch = null;      // where the fingers and the view were when the finger count last changed
  // Not targetTouches: two fingers usually land on two different shapes of the map.
  function mapTouches(e) { return Array.prototype.filter.call(e.touches, function (t) { return svg.contains(t.target); }); }
  function readTouches(e) {
    var t = mapTouches(e);
    if (!t.length) return null;
    var a = point(t[0]), b = t.length > 1 ? point(t[1]) : a;
    return { n: Math.min(t.length, 2), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
  }
  function resetTouch(e) {
    if (e.type === "touchstart" && mapTouches(e).length === 1) moved = false;
    stopFlight();
    touch = readTouches(e);
    if (touch) touch.v = view;
  }
  svg.addEventListener("touchstart", resetTouch, { passive: true });
  svg.addEventListener("touchend", resetTouch);
  svg.addEventListener("touchcancel", resetTouch);
  svg.addEventListener("touchmove", function (e) {
    var now = readTouches(e);
    if (!touch || !now || now.n !== touch.n) return;
    if (now.n === 1 && !zoomedIn()) return;
    if (e.cancelable) e.preventDefault();
    if (!moved && now.n === 1 && Math.hypot(now.x - touch.x, now.y - touch.y) < 6) return;
    moved = true;
    var v = now.n === 2 ? zoomed(touch.v, touch.x, touch.y, now.d / touch.d) : touch.v;
    setView({ s: v.s, x: v.x + now.x - touch.x, y: v.y + now.y - touch.y });
  }, { passive: false });
  // Safari's own pinch would zoom the whole page.
  svg.addEventListener("gesturestart", function (e) { e.preventDefault(); });

  function zoomBy(k) { flyTo(zoomed(view, W / 2, H / 2, k)); }
  zIn.addEventListener("click", function () { zoomBy(2); });
  zOut.addEventListener("click", function () { zoomBy(0.5); });
  zAll.addEventListener("click", flyWhole);
  svg.addEventListener("blur", function () { svg.classList.remove("by-mouse"); });
  svg.addEventListener("keydown", function (e) {
    svg.classList.remove("by-mouse");
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var step = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
    if (step && zoomedIn()) { stopFlight(); setView({ s: view.s, x: view.x + step[0], y: view.y + step[1] }); }
    else if (e.key === "+" || e.key === "=") zoomBy(2);
    else if (e.key === "-") zoomBy(0.5);
    else if (e.key === "0") flyWhole();
    else if (e.key === "Escape" && (sel || road)) clearPick();
    else return;
    e.preventDefault();
  });

  // ---- the two lists, in riding order from the chosen start
  var dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
  function buildLists() {
    list.textContent = roadList.textContent = "";
    inOrder().forEach(function (d) {
      var li = document.createElement("li");
      li.className = "day"; li.tabIndex = 0; li.dataset.d = d.n;
      li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
      var n = document.createElement("span"); n.className = "n"; n.textContent = num(d.n);
      var rt = document.createElement("span"); rt.className = "rt"; rt.textContent = d.from + " → " + d.to;
      var mi = document.createElement("span"); mi.className = "mi"; mi.textContent = fmt(d.mi) + " mi";
      var sm = document.createElement("small"); sm.textContent = d.h + " h"; mi.appendChild(sm);
      li.append(n, rt, mi);
      if (leaving) {
        var dt = document.createElement("span"); dt.className = "dt"; dt.textContent = dayFmt.format(dateOf(d.n, leaving));
        li.appendChild(dt);
      }
      if (d.anchors.length) {
        var sig = document.createElement("span"); sig.className = "sig";
        sig.textContent = d.anchors.map(function (s) { return s + " · " + anchorName(s); }).join("  /  ");
        li.appendChild(sig);
      }
      var rd = document.createElement("span"); rd.className = "rd";
      rd.textContent = d.roads.slice(0, 4).join(" · ");
      li.appendChild(rd);
      list.appendChild(li);
      if (restAfter(d)) {
        var r = document.createElement("li"); r.className = "rest"; r.dataset.after = d.n;
        r.textContent = "Rest or weather day in " + d.to;
        list.appendChild(r);
      }
    });

    // A sort keeps the order of roads ridden on the same day.
    L.anchors.slice().sort(function (a, b) { return num(a.day) - num(b.day); }).forEach(function (a) {
      var li = document.createElement("li");
      li.className = "day"; li.tabIndex = 0; li.dataset.st = a.st;
      li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
      [["n st", a.st], ["rt", a.name], ["mi", fmt(a.mi) + " mi"], ["sig", STATE[a.st] + " · " + roadDays(a)], ["rd", a.note]].forEach(function (c) {
        var n = document.createElement("span"); n.className = c[0]; n.textContent = c[1]; li.appendChild(n);
      });
      roadList.appendChild(li);
    });
  }

  function wireList(ol, label, choose) {
    ol.setAttribute("role", "listbox");
    ol.setAttribute("aria-label", label);
    ol.addEventListener("click", function (e) {
      var li = e.target.closest(".day"); if (li) choose(li);
    });
    ol.addEventListener("keydown", function (e) {
      var li = e.target.closest(".day"); if (!li) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(li); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        var items = Array.prototype.filter.call(ol.querySelectorAll(".day"), function (x) { return !x.classList.contains("hidden"); });
        var i = items.indexOf(li) + (e.key === "ArrowDown" ? 1 : -1);
        if (items[i]) { items[i].focus(); choose(items[i]); }
      }
    });
  }
  wireList(list, "Riding days", function (li) { pick(+li.dataset.d, false); });
  wireList(roadList, "Signature roads", function (li) { pickRoad(li.dataset.st, false); });

  // ---- tabs
  var tabs = { days: document.getElementById("tab-days"), roads: document.getElementById("tab-roads") };
  function openTab(name) {
    tab = name;
    Object.keys(tabs).forEach(function (k) {
      tabs[k].setAttribute("aria-selected", k === name ? "true" : "false");
      tabs[k].tabIndex = k === name ? 0 : -1;
      document.getElementById("panel-" + k).hidden = k !== name;
    });
    svg.classList.toggle("show-roads", name === "roads");
    render();
  }
  Object.keys(tabs).forEach(function (k) {
    tabs[k].addEventListener("click", function () { openTab(k); });
    tabs[k].addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      var other = k === "days" ? "roads" : "days";
      openTab(other); tabs[other].focus();
    });
  });

  // ---- region chips
  REGIONS.forEach(function (r) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = r[1]; b.dataset.r = r[0];
    b.setAttribute("aria-pressed", r === region ? "true" : "false");
    b.addEventListener("click", function () {
      region = r; sel = 0; road = "";
      render();
      list.scrollTop = roadList.scrollTop = 0;
      if (r === REGIONS[0]) flyWhole(); else flyToPaths(legs.slice(r[2] - 1, r[3]), 0.85);
    });
    chips.appendChild(b);
  });

  function inRegion(n) { return n >= region[2] && n <= region[3]; }

  function showInfo(title, detail) {
    info.textContent = "";
    var b = document.createElement("b"); b.textContent = title;
    var m = document.createElement("span"); m.className = "muted"; m.textContent = "  " + detail;
    info.append(b, m);
  }

  function render() {
    Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute("aria-pressed", b.dataset.r === region[0] ? "true" : "false"); });
    L.days.forEach(function (d, i) {
      var on = inRegion(d.n);
      legs[i].classList.toggle("dim", !on);
      nights[i].g.setAttribute("class", (on ? "" : "dim") + (tab === "days" && d.n === sel ? " on" : ""));
    });
    L.anchors.forEach(function (a) { roads[a.st].classList.toggle("dim", !inRegion(a.day)); });
    Array.prototype.forEach.call(list.children, function (li) {
      var n = +(li.dataset.d || li.dataset.after);
      li.classList.toggle("hidden", !inRegion(n));
      if (li.dataset.d) li.setAttribute("aria-selected", n === sel ? "true" : "false");
    });
    Array.prototype.forEach.call(roadList.children, function (li) {
      li.classList.toggle("hidden", !inRegion(ROADS[li.dataset.st].day));
      li.setAttribute("aria-selected", li.dataset.st === road ? "true" : "false");
    });

    gSel.textContent = "";
    var d = tab === "days" ? L.days[sel - 1] : ROADS[road];
    if (d) {
      el("path", { d: d.path, "class": "sel-under" }, gSel);
      var p = el("path", { d: d.path, "class": "sel" }, gSel);
    }
    var ends = !!d && tab === "roads";
    roadEnds.forEach(function (m, i) {
      m.node.style.display = ends ? "" : "none";
      if (ends) { var q = p.getPointAtLength(i ? p.getTotalLength() : 0); m.at = [q.x, q.y]; }
    });

    if (!d) {
      info.textContent = (tab === "days" ? "Pick a day in the list, or click the route on the map." : "Pick a road in the list, or click one on the map.") +
        " Drag to move the map; scroll or pinch to zoom.";
    } else if (tab === "days") {
      showInfo("Day " + num(d.n) + ": " + d.from + " → " + d.to,
        fmt(d.mi) + " mi · " + d.h + " h" + (d.anchors.length ? " · " + d.anchors.map(anchorName).join(", ") : ""));
    } else {
      var day = L.days[d.day - 1];
      showInfo(d.name, STATE[d.st] + " · " + fmt(d.mi) + " mi · " + roadDays(d) + ", " + day.from + " → " + day.to);
    }
    if (W) setView(view);
  }

  // Picking never moves the map. From the map, the list scrolls to the pick; from the list,
  // the page scrolls if the map is out of sight (phones).
  function show(li, fromMap) {
    render();
    if (fromMap) {
      // Scroll the list only, not the page around it.
      var box = li.parentNode, r = li.getBoundingClientRect(), q = box.getBoundingClientRect();
      if (r.top < q.top) box.scrollTop -= q.top - r.top;
      else if (r.bottom > q.bottom) box.scrollTop += r.bottom - q.bottom;
    } else {
      svg.parentNode.scrollIntoView({ block: "nearest" });
    }
  }
  function pick(n, fromMap) {
    sel = n;
    if (!inRegion(n)) region = REGIONS[0];
    show(list.querySelector('.day[data-d="' + n + '"]'), fromMap);
  }
  function pickRoad(st, fromMap) {
    road = st;
    if (!inRegion(ROADS[st].day)) region = REGIONS[0];
    show(roadList.querySelector('.day[data-st="' + st + '"]'), fromMap);
  }

  // ---- choosing the start
  var pStart = document.getElementById("p-start"), pCity = document.getElementById("p-city");
  var pDate = document.getElementById("p-date"), pNote = document.getElementById("p-note");
  var cityText = "";

  function option(parent, value, text) {
    var o = document.createElement("option"); o.value = value; o.textContent = text; parent.appendChild(o);
  }
  L.days.slice().sort(function (a, b) {
    return a.from.slice(-2).localeCompare(b.from.slice(-2)) || a.from.localeCompare(b.from);
  }).forEach(function (d) { option(pStart, d.n, d.from + (d.n === 1 ? " (original start)" : "")); });
  option(pCity, "", "Pick a city");
  window.CITIES.forEach(function (c, i) { option(pCity, i, c[0]); });

  function milesApart(a, b) {
    var r = Math.PI / 180;
    var h = Math.pow(Math.sin((b[1] - a[1]) * r / 2), 2) +
      Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.pow(Math.sin((b[0] - a[0]) * r / 2), 2);
    return 7917.5 * Math.asin(Math.sqrt(h));
  }

  // One quiet line about roads that are usually shut when this plan reaches them.
  function seasonText() {
    var y = new Date().getFullYear();
    var from = leaving || new Date(y, 4, 4, 12);
    var shut = window.SEASONS.filter(function (s) {
      var d = dateOf(s.day, from), md = (d.getMonth() + 1) * 100 + d.getDate();
      return md < s.open || md > s.close;
    });
    if (!shut.length) return "";
    var lead = leaving ? "Season note: " : "Season note, if you leave in early May: ";
    if (shut.length === 1) {
      var when = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(dateOf(shut[0].day, from));
      return lead + "you'd reach " + shut[0].name + " around " + when + "; " + shut[0].usual + ".";
    }
    return lead + new Intl.ListFormat("en-US").format(shut.map(function (s) { return s.name; })) + " may be closed for the season when you get there.";
  }

  function applyPlan() {
    pStart.value = start;
    L.days.forEach(function (d, i) { titles[i].textContent = "Day " + num(d.n) + ": " + d.from + " to " + d.to; });
    home.at = L.days[lastDay() - 1].end;
    document.getElementById("homelbl").textContent = L.days[start - 1].from;
    pNote.textContent = [cityText, seasonText()].filter(Boolean).join(" ");
    buildLists();
    render();
  }
  function setStart(n) {
    start = n; sel = 0; road = ""; region = REGIONS[0];
    applyPlan();
    list.scrollTop = roadList.scrollTop = 0;
    if (W) flyWhole();
  }

  pStart.addEventListener("change", function () {
    cityText = ""; pCity.value = "";
    store(START_KEY, pStart.value);
    setStart(validStart(pStart.value));
  });
  pCity.addEventListener("change", function () {
    var c = window.CITIES[pCity.value];
    if (pCity.value === "" || !c) { cityText = ""; applyPlan(); return; }
    var best = L.days.reduce(function (a, b) { return milesApart(b.at, c[1]) < milesApart(a.at, c[1]) ? b : a; });
    var mi = milesApart(best.at, c[1]);
    cityText = mi < 5 ? c[0] + " is an overnight stop on the loop."
      : best.from + " is the closest overnight town to " + c[0] + ", about " + fmt(Math.max(5, Math.round(mi / 5) * 5)) + " miles away in a straight line.";
    store(START_KEY, best.n);
    setStart(best.n);
  });
  pDate.addEventListener("change", function () {
    leaving = parseDate(pDate.value);
    store(DATE_KEY, leaving ? pDate.value : "");
    var top = list.scrollTop;
    applyPlan();
    list.scrollTop = top;
  });
  window.addEventListener("storage", function (e) {
    if (e.key !== START_KEY || validStart(e.newValue) === start) return;
    cityText = ""; pCity.value = "";
    setStart(validStart(e.newValue));
  });

  // The files are on the page around the map. On its own, the map links to that page.
  document.getElementById("p-files").addEventListener("click", function (e) {
    try {
      var host = window.parent, target = host !== window && host.document.getElementById("downloads");
      if (!target) return;
      e.preventDefault();
      if (host.document.fullscreenElement) host.document.exitFullscreen();
      // Closes the page's own full screen on phones, which covers the page.
      host.document.body.dispatchEvent(new host.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      setTimeout(function () { target.scrollIntoView({ block: "start" }); }, 250);
    } catch (err) { /* another site's page: follow the link */ }
  });

  if (leaving) pDate.value = stored(DATE_KEY);
  measure();
  applyPlan();
})();

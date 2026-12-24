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
  el("path", { d: L.inner, "class": "inner" }, worldA);
  var gStates = el("g", {}, svg);
  var worldB = el("g", {}, svg);
  var gLegs = el("g", {}, worldB);
  var gLegHits = el("g", { "class": "g-leghits" }, worldB);
  var gRoads = el("g", { "class": "g-roads" }, worldB);
  var gSel = el("g", {}, worldB);
  var gMarks = el("g", { "class": "marks" }, svg);

  var marks = [];        // { at, node }: moved on every view change
  function mark(at, parent, cls) {
    var g = el("g", cls ? { "class": cls } : {}, parent);
    marks.push({ at: at, node: g });
    return g;
  }
  function line(d, title, parent, hitParent, cls, onPick) {
    var p = el("path", { d: d, "class": cls }, parent);
    var h = el("path", { d: d, "class": "hit" }, hitParent);
    el("title", {}, h).textContent = title;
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
    legs.push(line(d.path, "Day " + d.n + ": " + d.from + " to " + d.to, gLegs, gLegHits, "leg", function () { pick(d.n, true); }));
    var g = mark(d.end, gMarks);
    nights.push({ g: g, dot: el("circle", { "class": "night" }, g), lbl: el("text", { "class": "lbl", x: 9, y: 4 }, g) });
    if (d.n < L.days.length) nights[d.n - 1].lbl.textContent = d.to.replace(/, [A-Z]{2}$/, "");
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
  var gHome = mark(L.home, gMarks);
  el("rect", { x: -6, y: -6, width: 12, height: 12, "class": "homept", transform: "rotate(45)" }, gHome);
  el("text", { x: 13, y: 5, "class": "lbl homelbl" }, gHome).textContent = L.startLabel;

  // ---- view: a map point p is drawn at p * s + (x, y)
  var MAX_S = 40;        // closest zoom, in pixels per map unit (about 4.7 km)
  var FIT_S = 12;        // closest zoom used when a pick moves the map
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
      var on = tab === "days" && (sel === i + 1 || sel === i + 2);
      n.dot.setAttribute("r", (tab === "days" && sel === i + 1 ? 5.5 : 3.6 * Math.min(1.3, u)).toFixed(1));
      n.lbl.style.display = s >= 3.5 || on ? "" : "none";
    });
    // Not zoomed in: one finger scrolls the page. Zoomed in: it moves the map.
    svg.style.touchAction = zoomedIn() ? "none" : "pan-x pan-y";
    zIn.disabled = s >= MAX_S * 0.999;
    zOut.disabled = zAll.disabled = !zoomedIn();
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
  svg.addEventListener("dblclick", function (e) {
    e.preventDefault();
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
    else return;
    e.preventDefault();
  });

  // ---- day list
  L.days.forEach(function (d) {
    var li = document.createElement("li");
    li.className = "day"; li.tabIndex = 0; li.dataset.d = d.n;
    li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
    var n = document.createElement("span"); n.className = "n"; n.textContent = d.n;
    var rt = document.createElement("span"); rt.className = "rt"; rt.textContent = d.from + " → " + d.to;
    var mi = document.createElement("span"); mi.className = "mi"; mi.textContent = fmt(d.mi) + " mi";
    var sm = document.createElement("small"); sm.textContent = d.h + " h"; mi.appendChild(sm);
    li.append(n, rt, mi);
    if (d.anchors.length) {
      var sig = document.createElement("span"); sig.className = "sig";
      sig.textContent = d.anchors.map(function (s) { return s + " · " + anchorName(s); }).join("  /  ");
      li.appendChild(sig);
    }
    var rd = document.createElement("span"); rd.className = "rd";
    rd.textContent = d.roads.slice(0, 4).join(" · ");
    li.appendChild(rd);
    list.appendChild(li);
    if (d.rest) {
      var r = document.createElement("li"); r.className = "rest"; r.dataset.after = d.n;
      r.textContent = "Rest or weather day in " + d.to;
      list.appendChild(r);
    }
  });

  // ---- signature road list
  L.anchors.forEach(function (a) {
    var li = document.createElement("li");
    li.className = "day"; li.tabIndex = 0; li.dataset.st = a.st;
    li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
    [["n st", a.st], ["rt", a.name], ["mi", fmt(a.mi) + " mi"], ["sig", STATE[a.st] + " · Day " + a.day], ["rd", a.note]].forEach(function (c) {
      var n = document.createElement("span"); n.className = c[0]; n.textContent = c[1]; li.appendChild(n);
    });
    roadList.appendChild(li);
  });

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
    document.body.classList.toggle("roads-tab", name === "roads");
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
      showInfo("Day " + d.n + ": " + d.from + " → " + d.to,
        fmt(d.mi) + " mi · " + d.h + " h" + (d.anchors.length ? " · " + d.anchors.map(anchorName).join(", ") : ""));
    } else {
      var day = L.days[d.day - 1];
      showInfo(d.name, STATE[d.st] + " · " + fmt(d.mi) + " mi · Day " + d.day + ", " + day.from + " → " + day.to);
    }
    if (W) setView(view);
  }

  // A pick from a list moves the map to it; a pick on the map leaves the map where it is.
  function show(li, node, fromMap) {
    render();
    if (fromMap) {
      // Scroll the list only, not the page around it.
      var box = li.parentNode, r = li.getBoundingClientRect(), q = box.getBoundingClientRect();
      if (r.top < q.top) box.scrollTop -= q.top - r.top;
      else if (r.bottom > q.bottom) box.scrollTop += r.bottom - q.bottom;
    } else {
      flyToPaths([node], tab === "roads" ? 0.5 : 0.7);
      svg.parentNode.scrollIntoView({ block: "nearest" });
    }
  }
  function pick(n, fromMap) {
    sel = n;
    if (!inRegion(n)) region = REGIONS[0];
    show(list.querySelector('.day[data-d="' + n + '"]'), legs[n - 1], fromMap);
  }
  function pickRoad(st, fromMap) {
    road = st;
    if (!inRegion(ROADS[st].day)) region = REGIONS[0];
    show(roadList.querySelector('.day[data-st="' + st + '"]'), roads[st], fromMap);
  }

  measure();
  render();
})();

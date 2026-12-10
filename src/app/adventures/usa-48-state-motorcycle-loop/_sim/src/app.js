(function () {
  "use strict";
  var L = window.LOOP;
  var NS = "http://www.w3.org/2000/svg";
  var svg = document.getElementById("map");
  var list = document.getElementById("days");
  var info = document.getElementById("dayinfo");
  var chips = document.getElementById("chips");

  var REGIONS = [
    ["all", "All 46 days", 1, 46],
    ["mw", "Plains & Great Lakes", 1, 9],
    ["ne", "Northeast", 10, 15],
    ["ap", "Appalachia", 16, 21],
    ["so", "Gulf & Texas", 22, 28],
    ["sw", "Southwest", 29, 35],
    ["pac", "Pacific", 36, 39],
    ["nr", "Rockies & Plains", 40, 46]
  ];
  var region = REGIONS[0];
  var sel = 0;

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
  function anchorName(st) {
    for (var i = 0; i < L.anchors.length; i++) if (L.anchors[i].st === st) return L.anchors[i].name;
    return st;
  }

  // ---- figures
  document.getElementById("f-mi").textContent = fmt(L.total_mi);
  document.getElementById("f-days").textContent = L.days.length;
  document.getElementById("f-h").textContent = "~" + fmt(L.total_h);
  document.getElementById("f-int").textContent = (100 * L.interstate_mi / L.total_mi).toFixed(1) + "%";

  // ---- map (static layers)
  svg.setAttribute("viewBox", "0 0 " + L.vb[0] + " " + L.vb[1]);
  el("path", { d: L.land, "class": "land" }, svg);
  el("path", { d: L.inner, "class": "inner" }, svg);
  var gLegs = el("g", {}, svg);
  var gSel = el("g", {}, svg);
  var gNights = el("g", {}, svg);
  var legs = [], hits = [], nights = [];
  L.days.forEach(function (d) {
    legs.push(el("path", { d: d.path, "class": "leg" }, gLegs));
    var h = el("path", { d: d.path, "class": "hit", tabindex: "-1" }, gLegs);
    var t = el("title", {}, h); t.textContent = "Day " + d.n + ": " + d.from + " to " + d.to;
    h.addEventListener("click", function () { pick(d.n, true); });
    hits.push(h);
    nights.push(el("circle", { cx: d.end[0], cy: d.end[1], r: 3.2, "class": "night" }, gNights));
  });
  var hx = L.home[0], hy = L.home[1];
  el("rect", { x: hx - 7, y: hy - 7, width: 14, height: 14, "class": "homept", transform: "rotate(45 " + hx + " " + hy + ")" }, svg);
  var lbl = el("text", { x: hx + 12, y: hy + 5, "class": "homelbl" }, svg); lbl.textContent = L.startLabel;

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
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Riding days");
  list.addEventListener("click", function (e) {
    var li = e.target.closest(".day"); if (li) pick(+li.dataset.d, false);
  });
  list.addEventListener("keydown", function (e) {
    var li = e.target.closest(".day"); if (!li) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(+li.dataset.d, false); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      var items = Array.prototype.filter.call(list.querySelectorAll(".day"), function (x) { return !x.classList.contains("hidden"); });
      var i = items.indexOf(li) + (e.key === "ArrowDown" ? 1 : -1);
      if (items[i]) { items[i].focus(); pick(+items[i].dataset.d, false); }
    }
  });

  // ---- region chips
  REGIONS.forEach(function (r) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = r[1]; b.dataset.r = r[0];
    b.setAttribute("aria-pressed", r === region ? "true" : "false");
    b.addEventListener("click", function () { region = r; sel = 0; render(); info.textContent = "Pick a day in the list, or click the route on the map."; });
    chips.appendChild(b);
  });

  function inRegion(n) { return n >= region[2] && n <= region[3]; }

  function render() {
    Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute("aria-pressed", b.dataset.r === region[0] ? "true" : "false"); });
    L.days.forEach(function (d, i) {
      var on = inRegion(d.n);
      legs[i].classList.toggle("dim", !on);
      nights[i].classList.toggle("dim", !on);
      nights[i].classList.toggle("on", d.n === sel);
      nights[i].setAttribute("r", d.n === sel ? 5 : 3.2);
    });
    Array.prototype.forEach.call(list.children, function (li) {
      if (li.classList.contains("day")) {
        var n = +li.dataset.d;
        li.classList.toggle("hidden", !inRegion(n));
        li.setAttribute("aria-selected", n === sel ? "true" : "false");
      } else {
        li.classList.toggle("hidden", !inRegion(+li.dataset.after));
      }
    });
    while (gSel.firstChild) gSel.removeChild(gSel.firstChild);
    if (sel) {
      var d = L.days[sel - 1];
      el("path", { d: d.path, "class": "sel-under" }, gSel);
      el("path", { d: d.path, "class": "sel" }, gSel);
    }
  }

  function pick(n, fromMap) {
    sel = n;
    if (!inRegion(n)) region = REGIONS[0];
    var d = L.days[n - 1];
    info.textContent = "";
    var b = document.createElement("b"); b.textContent = "Day " + d.n + ": " + d.from + " → " + d.to;
    var m = document.createElement("span"); m.className = "muted";
    m.textContent = "  " + fmt(d.mi) + " mi · " + d.h + " h" + (d.anchors.length ? " · " + d.anchors.map(anchorName).join(", ") : "");
    info.append(b, m);
    render();
    if (fromMap) {
      var li = list.querySelector('.day[data-d="' + n + '"]');
      if (li) li.scrollIntoView({ block: "nearest" });
    }
  }

  render();
})();

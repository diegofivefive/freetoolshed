// The world map on a canvas: flat (Natural Earth projection) or a globe, each
// country colored by the chosen measure for the chosen year. Hover shows a
// country's numbers; click selects it. Flat map: Ctrl/⌘ + scroll or pinch to
// zoom, drag to pan. Globe: drag to turn it.
//
// Hover and click use a hidden "picking" canvas where each country is drawn in
// its own color, so finding the country under the pointer is one pixel read.
"use strict";

var MAP = (function () {
  // Discrete color classes: easier to read than a smooth scale. Diverging
  // measures use blue for "more" (growing, gaining people, above replacement)
  // and orange for "less" (shrinking, losing people); colorblind-safe.
  var DIVERGE = ["#b35806", "#e08214", "#fdb863", "#f2e6d0", "#b2d4e8", "#6baed6", "#2b7bba", "#08519c"];
  var SEQ = ["#f7fbff", "#d2e3f3", "#a6cbe3", "#6aaed6", "#3787c0", "#1764ab", "#0a4a90", "#08306b"];
  var SCALES = {
    growth: { label: "Population change per year", unit: "%", breaks: [-1, -0.5, -0.1, 0.1, 0.5, 1, 2], colors: DIVERGE,
      fmt: function (v) { return (v > 0 ? "+" : "") + v.toFixed(1) + "%"; } },
    tfr: { label: "Children per woman", unit: "", breaks: [1.3, 1.6, 1.9, 2.1, 2.5, 3.5, 5], colors: DIVERGE,
      fmt: function (v) { return v.toFixed(2); }, note: "Replacement is about 2.1" },
    migRate: { label: "Net migration per 1,000 people a year", unit: "", breaks: [-5, -2, -0.5, 0.5, 2, 5, 10], colors: DIVERGE,
      fmt: function (v) { return (v > 0 ? "+" : "") + v.toFixed(1); } },
    e0: { label: "Life expectancy at birth (years)", unit: "", breaks: [55, 60, 65, 70, 75, 80, 85], colors: SEQ,
      fmt: function (v) { return v.toFixed(1); } },
    median: { label: "Median age (years)", unit: "", breaks: [18, 22, 26, 30, 35, 40, 45], colors: SEQ,
      fmt: function (v) { return v.toFixed(1); } },
    workers: { label: "Working-age people (15–64) per person 65+", unit: "", breaks: [1.5, 2, 3, 4, 6, 8, 10], colors: SEQ.slice().reverse(),
      fmt: function (v) { return v.toFixed(1); } },
  };
  var NO_DATA = "#2a3142";
  // Places too small for the 1:110m borders, drawn as dots: [longitude, latitude].
  var DOTS = {
    ABW: [-69.97, 12.52], AIA: [-63.05, 18.22], AND: [1.52, 42.51], ASM: [-170.7, -14.3], ATG: [-61.8, 17.08],
    BES: [-68.27, 12.2], BHR: [50.55, 26.03], BLM: [-62.83, 17.9], BMU: [-64.76, 32.31], BRB: [-59.55, 13.18],
    COK: [-159.78, -21.23], COM: [43.35, -11.7], CPV: [-23.6, 15.1], CUW: [-68.95, 12.17], CYM: [-81.25, 19.32],
    DMA: [-61.35, 15.42], FRO: [-6.9, 62], FSM: [158.2, 6.9], GGY: [-2.58, 49.46], GIB: [-5.35, 36.14],
    GLP: [-61.55, 16.25], GRD: [-61.68, 12.11], GUF: [-53, 4], GUM: [144.79, 13.46], HKG: [114.17, 22.3],
    IMN: [-4.5, 54.23], JEY: [-2.13, 49.21], KIR: [173, 1.42], KNA: [-62.75, 17.33], LCA: [-60.98, 13.9],
    LIE: [9.55, 47.16], MAC: [113.55, 22.17], MAF: [-63.06, 18.08], MCO: [7.42, 43.74], MDV: [73.5, 4.18],
    MHL: [171.2, 7.1], MLT: [14.4, 35.9], MNP: [145.75, 15.19], MSR: [-62.2, 16.74], MTQ: [-61, 14.65],
    MUS: [57.55, -20.28], MYT: [45.15, -12.83], NIU: [-169.87, -19.05], NRU: [166.93, -0.53], PLW: [134.55, 7.45],
    PYF: [-149.45, -17.65], REU: [55.53, -21.13], SGP: [103.82, 1.35], SHN: [-5.7, -15.95], SMR: [12.46, 43.94],
    SPM: [-56.3, 46.85], STP: [6.65, 0.3], SXM: [-63.06, 18.03], SYC: [55.47, -4.65], TCA: [-71.8, 21.8],
    TKL: [-171.85, -9.2], TON: [-175.2, -21.17], TUV: [179.2, -8.52], VAT: [12.45, 41.9], VCT: [-61.2, 13.25],
    VGB: [-64.62, 18.43], VIR: [-64.8, 18], WLF: [-176.2, -13.29], WSM: [-172.1, -13.75],
  };

  var canvas, ctx, pick, pctx, dpr = 1, W = 0, H = 0;
  var view = "flat", proj, path, ppath;
  var rotate = [-10, -15, 0], zoom = 1, pan = [0, 0];
  var features = WPS_MAP.features.filter(function (f) { return f.properties.name !== "Antarctica"; });
  var sphere = { type: "Sphere" };
  var graticule = null;
  var colorOf = function () { return NO_DATA; };
  var selectedIsos = {}, hoverIso = null, onHover = null, onClick = null, onScroll = null;
  var extra = null; // optional layer drawn on top (e.g. legend handled in HTML)

  function init(el, opts) {
    canvas = el;
    ctx = canvas.getContext("2d");
    pick = document.createElement("canvas");
    pctx = pick.getContext("2d", { willReadFrequently: true });
    onHover = opts.onHover;
    onClick = opts.onClick;
    onScroll = opts.onScroll;
    features.forEach(function (f, i) {
      var id = i + 1;
      f.pickColor = "rgb(" + (id & 255) + "," + ((id >> 8) & 255) + ",0)";
    });
    graticule = graticuleLines();
    bindPointer();
    new ResizeObserver(resize).observe(canvas.parentElement);
    resize();
  }

  function graticuleLines() {
    var lines = [];
    for (var lon = -180; lon <= 180; lon += 30) {
      var l = [];
      for (var lat = -90; lat <= 90; lat += 5) l.push([lon, lat]);
      lines.push(l);
    }
    for (var la = -60; la <= 60; la += 30) {
      var m = [];
      for (var lo = -180; lo <= 180; lo += 5) m.push([lo, la]);
      lines.push(m);
    }
    return { type: "MultiLineString", coordinates: lines };
  }

  function resize() {
    var box = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(200, box.width);
    H = Math.max(160, box.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    pick.width = Math.round(W);
    pick.height = Math.round(H);
    setProjection();
    draw();
  }

  function setProjection() {
    var pad = 10;
    if (view === "globe") {
      proj = d3.geoOrthographic().rotate(rotate).precision(0.5).clipAngle(90);
      var r = Math.min(W, H) / 2 - pad;
      proj.scale(r * zoom).translate([W / 2, H / 2]);
    } else {
      proj = d3.geoNaturalEarth1().precision(0.5);
      proj.fitExtent([[pad, pad], [W - pad, H - pad]], { type: "FeatureCollection", features: features });
      var s = proj.scale(), t = proj.translate();
      proj.scale(s * zoom).translate([W / 2 + (t[0] - W / 2) * zoom + pan[0], H / 2 + (t[1] - H / 2) * zoom + pan[1]]);
    }
    path = d3.geoPath(proj, ctx);
    ppath = d3.geoPath(proj, pctx);
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // Ocean / sphere
    ctx.beginPath();
    path(sphere);
    ctx.fillStyle = view === "globe" ? "#0d1830" : "#0e1626";
    ctx.fill();
    ctx.beginPath();
    path(graticule);
    ctx.strokeStyle = "rgba(140,160,200,0.08)";
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // Countries
    features.forEach(function (f) {
      ctx.beginPath();
      path(f);
      ctx.fillStyle = colorOf(f.properties.iso);
      ctx.fill();
    });
    ctx.beginPath();
    features.forEach(function (f) { path(f); });
    ctx.strokeStyle = "rgba(11,15,23,0.85)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // Selection (one country, or every country in a region)
    var sel = features.filter(function (f) { return selectedIsos[f.properties.iso]; });
    if (sel.length) {
      ctx.beginPath();
      sel.forEach(function (f) { path(f); });
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = sel.length > 1 ? 1 : 1.8;
      ctx.stroke();
    }
    if (hoverIso) {
      ctx.beginPath();
      features.forEach(function (f) { if (f.properties.iso === hoverIso) path(f); });
      ctx.strokeStyle = "#ffd36b";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    path(sphere);
    ctx.strokeStyle = "rgba(140,160,200,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    drawDots();
    pickStale = true;
  }

  function dotRadius() { return Math.min(6, (W < 600 ? 1.8 : 2.6) * Math.sqrt(zoom)); }
  /** Where a dot is on screen, or null when it's on the far side of the globe. */
  function dotAt(iso) {
    if (view === "globe" && d3.geoDistance(DOTS[iso], [-rotate[0], -rotate[1]]) > 1.5) return null;
    return proj(DOTS[iso]);
  }
  function drawDots() {
    var r = dotRadius();
    Object.keys(DOTS).forEach(function (iso) {
      var p = dotAt(iso);
      if (!p) return;
      var on = selectedIsos[iso] || iso === hoverIso;
      ctx.beginPath();
      ctx.arc(p[0], p[1], on ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fillStyle = colorOf(iso);
      ctx.fill();
      ctx.strokeStyle = iso === hoverIso ? "#ffd36b" : selectedIsos[iso] ? "#ffffff" : "rgba(11,15,23,0.9)";
      ctx.lineWidth = on ? 1.6 : 0.8;
      ctx.stroke();
    });
  }

  // The picking canvas is only needed for hover and clicks, so it's redrawn
  // then, not on every frame of a drag or of the timeline playing.
  var pickStale = true;
  function drawPick() {
    pickStale = false;
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.clearRect(0, 0, pick.width, pick.height);
    pctx.setTransform(pick.width / W, 0, 0, pick.height / H, 0, 0);
    features.forEach(function (f) {
      if (!f.properties.iso) return;
      pctx.beginPath();
      ppath(f);
      pctx.fillStyle = f.pickColor;
      pctx.fill();
    });
  }

  /** The country or dot at a point (dots first: `reach` pixels around them count). */
  function isoAt(x, y, reach) {
    var best = null, bestD = dotRadius() + reach;
    Object.keys(DOTS).forEach(function (iso) {
      var p = dotAt(iso), d = p ? Math.hypot(p[0] - x, p[1] - y) : Infinity;
      if (d <= bestD) { best = iso; bestD = d; }
    });
    if (best) return best;
    var f = featureAt(x, y);
    return f ? f.properties.iso : null;
  }

  function featureAt(x, y) {
    if (pickStale) drawPick();
    var d = pctx.getImageData(Math.floor(x * pick.width / W), Math.floor(y * pick.height / H), 1, 1).data;
    if (d[3] < 255) return null;
    var id = d[0] + (d[1] << 8);
    return features[id - 1] || null;
  }

  // ---- Pointer: hover, click, zoom/pan (flat), turn (globe) -----------------

  function bindPointer() {
    var drag = null, moved = false, pointers = {}, pinch = null;
    canvas.addEventListener("pointerdown", function (e) {
      canvas.setPointerCapture(e.pointerId);
      pointers[e.pointerId] = [e.offsetX, e.offsetY];
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: zoom };
        drag = null;
        return;
      }
      drag = { x: e.offsetX, y: e.offsetY, rotate: rotate.slice(), pan: pan.slice() };
      moved = false;
    });
    canvas.addEventListener("pointermove", function (e) {
      if (pointers[e.pointerId]) pointers[e.pointerId] = [e.offsetX, e.offsetY];
      if (pinch) {
        var ids = Object.keys(pointers);
        if (ids.length === 2) {
          var a = pointers[ids[0]], b = pointers[ids[1]];
          setZoom(pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d);
        }
        return;
      }
      if (drag) {
        var dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
        if (moved) {
          if (view === "globe") {
            var k = 0.35 / zoom;
            rotate = [drag.rotate[0] + dx * k, Math.max(-80, Math.min(80, drag.rotate[1] - dy * k)), 0];
          } else {
            pan = [drag.pan[0] + dx, drag.pan[1] + dy];
          }
          setProjection();
          draw();
        }
        return;
      }
      hover(e.offsetX, e.offsetY, e);
    });
    function end(e) {
      delete pointers[e.pointerId];
      if (pinch) { if (Object.keys(pointers).length < 2) pinch = null; return; }
      if (drag && !moved) {
        if (onClick) onClick(isoAt(e.offsetX, e.offsetY, e.pointerType === "touch" ? 8 : 3), e);
      }
      drag = null;
    }
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", function (e) { delete pointers[e.pointerId]; drag = null; pinch = null; });
    canvas.addEventListener("pointerleave", function () { if (!drag) { hoverIso = null; draw(); if (onHover) onHover(null); } });
    canvas.addEventListener("wheel", function (e) {
      // Inside a page, plain scrolling moves the page; Ctrl or ⌘ (or a trackpad
      // pinch, which browsers report as Ctrl) zooms. Full screen or in its own
      // tab there's no page to scroll, so scrolling zooms.
      if (!e.ctrlKey && !e.metaKey && inPage()) { if (onScroll) onScroll(); return; }
      e.preventDefault();
      var before = zoom;
      var next = setZoom(zoom * Math.exp(-e.deltaY * 0.0015), true);
      if (view === "flat" && next !== before) {
        // Keep the point under the cursor in place.
        var k = next / before;
        pan = [(pan[0] - (e.offsetX - W / 2)) * k + (e.offsetX - W / 2), (pan[1] - (e.offsetY - H / 2)) * k + (e.offsetY - H / 2)];
      }
      setProjection();
      draw();
    }, { passive: false });
  }

  function inPage() {
    if (window.parent === window) return false;
    try {
      var doc = window.parent.document;
      return !(doc.fullscreenElement || doc.webkitFullscreenElement);
    } catch (err) { return true; }
  }

  function setZoom(z, noDraw) {
    zoom = Math.max(1, Math.min(view === "globe" ? 4 : 8, z));
    if (zoom === 1) pan = [0, 0];
    if (!noDraw) { setProjection(); draw(); }
    return zoom;
  }

  function hover(x, y, e) {
    var iso = isoAt(x, y, 3);
    if (iso !== hoverIso) {
      hoverIso = iso;
      draw();
    }
    if (onHover) onHover(iso, e);
  }

  // ---- Public --------------------------------------------------------------

  function setView(v) {
    view = v;
    zoom = 1;
    pan = [0, 0];
    setProjection();
    draw();
  }
  function setColors(fn) { colorOf = fn; draw(); }
  function setSelected(isos) {
    selectedIsos = {};
    (isos || []).forEach(function (i) { selectedIsos[i] = true; });
    draw();
  }
  function colorFor(measure, v) {
    var sc = SCALES[measure];
    if (v == null || !isFinite(v)) return NO_DATA;
    var k = 0;
    while (k < sc.breaks.length && v >= sc.breaks[k]) k++;
    return sc.colors[k];
  }
  /** Turn the globe to face a country. */
  function focus(iso) {
    if (view !== "globe") return;
    var f = features.find(function (x) { return x.properties.iso === iso; });
    if (!f && !DOTS[iso]) return;
    var c = f ? d3.geoCentroid(f) : DOTS[iso];
    rotate = [-c[0], -Math.max(-60, Math.min(60, c[1])), 0];
    setProjection();
    draw();
  }

  return {
    SCALES: SCALES, NO_DATA: NO_DATA,
    init: init, draw: draw, setView: setView, setColors: setColors, setSelected: setSelected,
    colorFor: colorFor, focus: focus, resize: resize,
    DOTS: DOTS,
    hasShape: function (iso) { return features.some(function (f) { return f.properties.iso === iso; }); },
    view: function () { return view; },
    zoomBy: function (k) { setZoom(zoom * k); },
  };
})();

// The world map on a canvas: flat (Natural Earth projection) or a globe, each
// country colored by the chosen measure for the chosen year. Hover shows a
// country's numbers; click selects it. Flat map: scroll or pinch to zoom, drag
// to pan. Globe: drag to turn it.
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

  var canvas, ctx, pick, pctx, dpr = 1, W = 0, H = 0;
  var view = "flat", proj, path, ppath;
  var rotate = [-10, -15, 0], zoom = 1, pan = [0, 0];
  var features = WPS_MAP.features.filter(function (f) { return f.properties.name !== "Antarctica"; });
  var sphere = { type: "Sphere" };
  var graticule = null;
  var colorOf = function () { return NO_DATA; };
  var selectedIsos = {}, hoverIso = null, onHover = null, onClick = null;
  var extra = null; // optional layer drawn on top (e.g. legend handled in HTML)

  function init(el, opts) {
    canvas = el;
    ctx = canvas.getContext("2d");
    pick = document.createElement("canvas");
    pctx = pick.getContext("2d", { willReadFrequently: true });
    onHover = opts.onHover;
    onClick = opts.onClick;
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
    drawPick();
  }

  function drawPick() {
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

  function featureAt(x, y) {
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
        var f = featureAt(e.offsetX, e.offsetY);
        if (onClick) onClick(f ? f.properties.iso : null, e);
      }
      drag = null;
    }
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", function (e) { delete pointers[e.pointerId]; drag = null; pinch = null; });
    canvas.addEventListener("pointerleave", function () { if (!drag) { hoverIso = null; draw(); if (onHover) onHover(null); } });
    canvas.addEventListener("wheel", function (e) {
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

  function setZoom(z, noDraw) {
    zoom = Math.max(1, Math.min(view === "globe" ? 4 : 8, z));
    if (zoom === 1) pan = [0, 0];
    if (!noDraw) { setProjection(); draw(); }
    return zoom;
  }

  function hover(x, y, e) {
    var f = featureAt(x, y);
    var iso = f ? f.properties.iso : null;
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
    if (!f) return;
    var c = d3.geoCentroid(f);
    rotate = [-c[0], -Math.max(-60, Math.min(60, c[1])), 0];
    setProjection();
    draw();
  }

  return {
    SCALES: SCALES, NO_DATA: NO_DATA,
    init: init, draw: draw, setView: setView, setColors: setColors, setSelected: setSelected,
    colorFor: colorFor, focus: focus, resize: resize,
    hasShape: function (iso) { return features.some(function (f) { return f.properties.iso === iso; }); },
    view: function () { return view; },
    zoomBy: function (k) { setZoom(zoom * k); },
  };
})();

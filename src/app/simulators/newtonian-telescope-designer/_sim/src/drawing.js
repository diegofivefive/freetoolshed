// Scale drawings of the telescope, as SVG text.
"use strict";

var DRAW = (function () {
  function n(x) { return (Math.round(x * 10) / 10).toString(); }
  function line(x1, y1, x2, y2, c) { return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" class="' + c + '"/>'; }
  function poly(pts, c) { return '<polygon points="' + pts.map(function (p) { return n(p[0]) + "," + n(p[1]); }).join(" ") + '" class="' + c + '"/>'; }
  function text(x, y, s, c, a) { return '<text x="' + n(x) + '" y="' + n(y) + '" class="' + (c || "") + '" text-anchor="' + (a || "middle") + '">' + s + "</text>"; }
  function rect(x, y, w, h, c, r) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(0, w)) + '" height="' + n(Math.max(0, h)) + '" class="' + c + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }

  /**
   * Cutaway, open end at the left. o: { d, lay, need, rack, field (lit field in mm), item, w, h, close (zoom on the focuser), len (formats a length), handles }
   */
  function cutaway(o) {
    var d = o.d, L = o.lay, R = d.aperture / 2, od = L.od / 2, id = d.tubeId / 2, W = o.w, H = o.h, s, X, Y;
    var topY = L.focalY + 90, ox;
    if (o.close) {
      var span = L.throwLen + d.secondary * 0.8 + 100;
      s = Math.min(H / span, W / (span * 1.25)); ox = W / 2;
      X = function (z) { return ox - (z - L.zs) * s; }; Y = function (y) { return H - 14 - (y + d.secondary * 0.8) * s; };
    } else {
      var long = L.front - L.back + d.tubeId * 0.12, tall = od + topY;
      s = Math.min((W - 40) / long, (H - 64) / tall);
      ox = (W - (L.front - L.back) * s) / 2;
      X = function (z) { return ox + (L.front - z) * s; };
      var top = (H - 34 - tall * s) / 2; Y = function (y) { return top + (topY - y) * s; };
    }
    var g = "", ink = o.close ? 1 : 0, gap = d.focuserBore / 2 + 6;

    // Tube
    if (d.solidTube) {
      g += rect(X(L.front), Y(od), (L.front - L.back) * s, 2 * od * s, "inside");
      g += rect(X(L.front), Y(od), (L.front - L.zs - gap) * s, Math.max(1.5, d.wall * s), "wall") + rect(X(L.zs - gap), Y(od), (L.zs - gap - L.back) * s, Math.max(1.5, d.wall * s), "wall");
      g += rect(X(L.front), Y(-id), (L.front - L.back) * s, Math.max(1.5, d.wall * s), "wall");
    } else {
      var cage = L.zs - Math.max(gap + 25, d.secondary * 0.6), box = Math.min(cage - 60, R * 0.75);
      g += rect(X(L.front), Y(od), (L.front - cage) * s, 2 * od * s, "inside") + rect(X(box), Y(od), (box - L.back) * s, 2 * od * s, "inside");
      [1, -1].forEach(function (k) {
        var y = k > 0 ? Y(od) : Y(-id);
        if (k > 0) g += rect(X(L.front), y, (L.front - L.zs - gap) * s, Math.max(1.5, d.wall * s), "wall") + rect(X(L.zs - gap), y, (L.zs - gap - cage) * s, Math.max(1.5, d.wall * s), "wall");
        else g += rect(X(L.front), y, (L.front - cage) * s, Math.max(1.5, d.wall * s), "wall");
        g += rect(X(box), y, (box - L.back) * s, Math.max(1.5, d.wall * s), "wall");
        g += line(X(cage), Y(k * od * 0.96), X(box), Y(k * od * 0.55), "pole") + line(X(cage), Y(k * od * 0.55), X(box), Y(k * od * 0.96), "pole");
      });
    }

    // Light: the edges of the beam to the middle and to the edge of the fully lit field.
    function hit(y0, h) { var m = (h - y0) / L.F, t = (L.zs + y0) / (1 - m); return [t, y0 + m * t]; } // where the ray meets the flat
    function ray(y0, h, c) {
      var p = hit(y0, h), z0 = L.front + (o.close ? 0 : 0), yin = y0 - (L.front * h) / L.F;
      var fx = L.zs + h, a = "M" + n(X(z0)) + " " + n(Y(yin)) + "L" + n(X(0)) + " " + n(Y(y0)) + "L" + n(X(p[0])) + " " + n(Y(p[1])) + "L" + n(X(fx)) + " " + n(Y(L.focalY));
      return '<path d="' + a + '" class="' + c + '"/>';
    }
    var a1 = hit(R, 0), a2 = hit(-R, 0);
    g += poly([[X(0), Y(R)], [X(a1[0]), Y(a1[1])], [X(a2[0]), Y(a2[1])], [X(0), Y(-R)]], "beam") + poly([[X(a1[0]), Y(a1[1])], [X(a2[0]), Y(a2[1])], [X(L.zs), Y(L.focalY)]], "beam");
    g += poly([[X(L.front), Y(R)], [X(0), Y(R)], [X(0), Y(-R)], [X(L.front), Y(-R)]], "beam faint");
    if (o.field > 1) { [1, -1].forEach(function (k) { g += ray(R, (k * o.field) / 2, "ray field") + ray(-R, (k * o.field) / 2, "ray field"); }); }
    g += ray(R, 0, "ray") + ray(-R, 0, "ray");
    g += line(X(L.front), Y(0), X(0), Y(0), "axis");

    // Primary and its cell
    var sag = d.aperture / (16 * d.ratio), th = d.thickness;
    g += '<path class="glass" d="M' + n(X(sag)) + " " + n(Y(R)) + "Q" + n(X(-sag)) + " " + n(Y(0)) + " " + n(X(sag)) + " " + n(Y(-R)) + "L" + n(X(-th)) + " " + n(Y(-R)) + "L" + n(X(-th)) + " " + n(Y(R)) + 'Z"/>';
    g += '<path class="silver" d="M' + n(X(sag)) + " " + n(Y(R)) + "Q" + n(X(-sag)) + " " + n(Y(0)) + " " + n(X(sag)) + " " + n(Y(-R)) + '"/>';
    g += rect(X(-th - 6), Y(R * 0.8), Math.max(3, 9 * s), R * 1.6 * s, "metal", 1);
    [0.6, -0.6].forEach(function (k) { g += line(X(-th - 6), Y(R * k), X(Math.max(L.back - 12, -th - 60)), Y(R * k), "bolt"); });

    // Secondary on its spider
    var a = d.secondary / 2, of = L.offset, tk = Math.max(5, d.secondary * 0.17);
    if (d.vanes) g += line(X(L.zs + a * 0.5), Y(-id), X(L.zs + a * 0.5), Y(id), "vane");
    g += rect(X(L.zs + a + 24), Y(a * 0.42 - of), 24 * s + a * 0.55 * s, a * 0.84 * s, "metal", 1);
    var z1 = L.zs - a - of, y1 = -a - of, z2 = L.zs + a - of, y2 = a - of;
    g += poly([[X(z1), Y(y1)], [X(z2), Y(y2)], [X(z2 + tk), Y(y2 - tk * 0.4)], [X(z1 + tk * 1.2), Y(y1)]], "glass") + line(X(z1), Y(y1), X(z2), Y(y2), "silver");

    // Focuser, extension, accessory
    var b = d.focuserBore / 2, base = od, up = od + d.focuserHeight, tubeTop = up + Math.max(0, Math.min(d.travel, o.rack)), low = tubeTop - d.focuserHeight - 5;
    g += rect(X(L.zs + b + 5), Y(tubeTop), 5 * s, (tubeTop - low) * s, "draw") + rect(X(L.zs - b), Y(tubeTop), 5 * s, (tubeTop - low) * s, "draw");
    g += rect(X(L.zs + b + 20), Y(base + d.focuserHeight * 0.75), 14 * s, d.focuserHeight * 0.75 * s, "metal", 1) + rect(X(L.zs - b - 6), Y(base + d.focuserHeight * 0.75), 14 * s, d.focuserHeight * 0.75 * s, "metal", 1);
    g += rect(X(L.zs + b + 30), Y(base + 5), (2 * b + 60) * s, 5 * s, "metal");
    var e = tubeTop;
    if (d.extension) { g += rect(X(L.zs + b + 4), Y(e + d.extension), (2 * b + 8) * s, d.extension * s, "ext", 1); e += d.extension; }
    var back = o.item.kind === "camera" ? Math.max(o.item.back || 0, o.need, 12) : 0, stack = o.stack || 0;
    if (stack) { g += rect(X(L.zs + b + 2), Y(e + stack), (2 * b + 4) * s, stack * s, "ext", 1); e += stack; }
    if (o.item.kind === "camera") {
      var cw = Math.max(70, o.item.w * 1.7), sit = o.item.back || 17;
      g += rect(X(L.zs + b), Y(e + Math.max(2, sit - 12)), 2 * b * s, Math.max(2, sit - 12) * s, "ext") + rect(X(L.zs + cw / 2), Y(e + sit + 30), cw * s, 42 * s, "body", 3) + rect(X(L.zs + o.item.w / 2), Y(e + sit), o.item.w * s, Math.max(2, 1.5 * s), "sensor");
    } else {
      var ew = o.item.barrel > 1.5 ? 31 : 20, eh = o.item.barrel > 1.5 ? 75 : 52;
      g += rect(X(L.zs + o.item.barrel * 12.7), Y(e), o.item.barrel * 25.4 * s, 24 * s, "chrome") + rect(X(L.zs + ew), Y(e + eh), 2 * ew * s, eh * s, "body", 3) + rect(X(L.zs + ew * 0.72), Y(e + eh + 7), ew * 1.44 * s, 7 * s, "cup", 2);
    }
    // Where the light comes to focus
    g += line(X(L.zs + b + 24), Y(L.focalY), X(L.zs - b - 24), Y(L.focalY), "focal");

    if (o.close) {
      g += text(X(L.zs - b - 28), Y(L.focalY) + 4, "Focus", "lab brass", "start");
      if (!o.reach.ok) {
        var gapY = o.reach.short ? L.focalY + o.reach.short : L.focalY - o.reach.long, xx = X(L.zs + b + 34);
        g += line(xx, Y(L.focalY), xx, Y(gapY), "miss") + text(xx - 6, (Y(L.focalY) + Y(gapY)) / 2 + 4, o.len(o.reach.short || o.reach.long), "lab bad", "end");
      }
    } else {
      // Dimensions
      var yb = Y(-od) + 20;
      g += dim(X(L.front), X(L.back), yb, "Tube " + o.len(L.tubeLen));
      if (W > 560) g += text(X(0) - 8, Y(-R) - 7, o.len(d.aperture) + " f/" + o.ratio, "lab", "end") + text(X(L.zs), Y(-a - of) + 16, o.len(d.secondary), "lab");
    }
    if (o.handles && !o.close) {
      g += grip("ratio", X(-th / 2), Y(0), "ew", "Drag to change focal length") + grip("aperture", X(-th / 2), Y(R), "ns", "Drag to change mirror size");
      g += grip("secondary", X(z1), Y(y1), "ns", "Drag to change secondary size") + grip("frontLen", X(L.front), Y(-od * 0.5), "ew", "Drag to change the tube's front length") + grip("focusAbove", X(L.zs), Y(L.focalY), "ns", "Drag to move focus in or out");
    }
    return { svg: '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + (o.close ? "Close-up of the secondary mirror and focuser" : "Cutaway drawing of the telescope, to scale") + '">' + g + "</svg>", scale: s };
    function dim(x1, x2, y, t) { return line(x1, y, x2, y, "dim") + line(x1, y - 5, x1, y + 5, "dim") + line(x2, y - 5, x2, y + 5, "dim") + '<text x="' + n((x1 + x2) / 2) + '" y="' + n(y + 4) + '" class="lab halo" text-anchor="middle">' + t + "</text>"; }
    function grip(id, x, y, dir, tip) { return '<g class="grip ' + dir + '" data-grip="' + id + '" transform="translate(' + n(x) + " " + n(y) + ')"><title>' + tip + '</title><circle r="16" class="hit"/><circle r="6"/></g>'; }
  }

  /** The telescope on a Dobsonian base beside a person. */
  function ground(o) {
    var d = o.d, L = o.lay, b = o.bal, W = o.w, H = o.h, al = o.alt * ENGINE.DEG, st = o.stance;
    var tall = Math.max(o.person * 1.06, st.pivot + (L.front - b.z) * Math.sin(Math.PI / 2), 900), s = Math.min((H - 26) / tall, W / Math.max(1900, L.tubeLen * 1.5)), gy = H - 16;
    var px = W * 0.4, py = gy - st.pivot * s;
    function P(z, y) { var u = z - b.z; return [px - (u * Math.cos(al) - y * Math.sin(al)) * s, py - (u * Math.sin(al) + y * Math.cos(al)) * s]; } // the focuser is on top, toward the person
    var r = L.od / 2, g = line(6, gy, W - 6, gy, "floor");
    g += rect(px - r * 1.15 * s, py - 4, r * 2.3 * s, gy - py - 8 * s, "wood", 2);
    g += poly([P(L.front, r), P(L.back, r), P(L.back, -r), P(L.front, -r)], "ota") + '<circle cx="' + n(px) + '" cy="' + n(py) + '" r="' + n(Math.max(4, r * 0.55 * s)) + '" class="bear"/>';
    var f1 = P(L.zs, r), f2 = P(L.zs, r + d.focuserHeight + 50); g += line(f1[0], f1[1], f2[0], f2[1], "foc");
    // Person: feet on the ground, or on a step when the eyepiece is above eye level.
    var eye = o.person * 0.935, step = Math.max(0, st.eye - eye), k = o.person * s, x = Math.min(W - 30, Math.max(px + r * 2 * s, px + r * s) + 0.42 * k + 6), y0 = gy - step * s;
    if (step > 20) g += rect(x - 0.13 * k, y0, 0.26 * k, step * s, "wood", 1);
    var c = "man"; // drawn in fractions of the person's height
    g += '<circle cx="' + n(x) + '" cy="' + n(y0 - 0.93 * k) + '" r="' + n(0.062 * k) + '" class="' + c + '"/><path class="' + c + '" d="M' + [[-0.1, 0.83], [0.1, 0.83], [0.12, 0.48], [0.075, 0.47], [0.07, 0.01], [0.012, 0.01], [0, 0.44], [-0.012, 0.01], [-0.07, 0.01], [-0.075, 0.47], [-0.12, 0.48]].map(function (q) { return n(x + q[0] * k) + " " + n(y0 - q[1] * k); }).join("L") + 'Z"/>';
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="The telescope beside a person, to scale">' + g + "</svg>";
  }

  /** Line chart. o: { w, h, x: [min, max], y: [min, max], xt, yt: ticks as [value, label], lines: [{ pts, c, name }], marks: [{ x, label, c }], xl, yl } */
  function chart(o) {
    var l = o.left || 40, r = 12, t = 12, b = 36, W = o.w, H = o.h;
    function X(v) { return l + ((v - o.x[0]) / (o.x[1] - o.x[0])) * (W - l - r); }
    function Y(v) { return H - b - ((v - o.y[0]) / (o.y[1] - o.y[0])) * (H - t - b); }
    var g = "";
    o.yt.forEach(function (k) { g += line(l, Y(k[0]), W - r, Y(k[0]), "grid") + text(l - 6, Y(k[0]) + 4, k[1], "tick", "end"); });
    o.xt.forEach(function (k) { var end = X(k[0]) > W - r - 4; g += text(X(k[0]) + (end ? r : 0), H - b + 16, k[1], "tick", end ? "end" : "middle"); });
    if (o.xl) g += text((l + W - r) / 2, H - 3, o.xl, "tick");
    (o.marks || []).forEach(function (m) { if (m.x > o.x[1] || m.x < o.x[0]) return; var far = X(m.x) + 8 + 6 * (m.label || "").length > W; g += line(X(m.x), t, X(m.x), H - b, "mark " + (m.c || "")) + (m.label ? text(X(m.x) + (far ? -5 : 5), H - b - 8 - (m.row || 0) * 15, m.label, "tick", far ? "end" : "start") : ""); });
    o.lines.forEach(function (q) { g += '<path class="plot ' + q.c + '" d="M' + q.pts.map(function (p) { return n(X(p[0])) + " " + n(Y(p[1])); }).join("L") + '"/>'; });
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + o.label + '">' + g + "</svg>";
  }
  return { cutaway: cutaway, ground: ground, chart: chart };
})();

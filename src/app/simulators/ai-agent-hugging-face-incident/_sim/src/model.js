// The scale model: OpenAI's side in stone and blued steel, Hugging Face's in walnut,
// the open internet between them. What can be counted is modelled one for one where a
// count is published (14 leaked keys, 11 machines, 136 stored keys, 1,200 agents);
// the rooms, their shapes and distances are illustrative. See LEGEND in story.js.
"use strict";
var MODEL = (function () {
  var STONE = [0.062, 0.067, 0.075], STONE_D = [0.05, 0.054, 0.061], STEEL = [0.09, 0.12, 0.152], STEEL_D = [0.045, 0.056, 0.068],
    WALNUT = [0.125, 0.057, 0.027], WALNUT_D = [0.07, 0.031, 0.015], WALNUT_L = [0.21, 0.108, 0.052], BRASS = [0.34, 0.2, 0.06],
    BLACK = [0.02, 0.02, 0.02], OFF = [0.03, 0.031, 0.033];

  // Places on the model. at: center of the space the agents move in; r: its half size;
  // top: where the label's stem starts. sys: id in FACTS.nodes, when there is one.
  var PLACES = {
    sandbox: { at: [-30.6, 1.9, -4.2], r: [4.6, 0.5, 5.4], top: [-30.6, 2.6, -9.8], side: "lab", plain: "Test rooms", tech: "ExploitGym sandboxes",
      what: "Sealed rooms where OpenAI's agents worked on hacking puzzles. By one outside estimate, 30 to 40% of the puzzles couldn't be solved.",
      whatTech: "Isolated containers for the ExploitGym benchmark: 898 tasks, 198 of which no model had ever solved. Production safety classifiers and reasoning monitors were not running on these evaluations.", src: ["oaRoadAhead", "metr"] },
    repo: { at: [-19.2, 3.3, -6.3], r: [4.6, 1.7, 2.0], top: [-19.2, 6.1, -9.6], side: "lab", plain: "Shared file store", tech: "Artifactory", 
      what: "A shared store for software files. Every test room could write to it, so agents used it to leave each other notes.",
      whatTech: "The internal package repository. It wasn't designed to isolate its users from each other, so any sandbox could write where others could read. It was also the only component with outbound access.", src: ["oaRoadAhead", "metr"] },
    proxy: { at: [-12.4, 2.4, 4], r: [0.7, 1.1, 1.2], top: [-11.6, 4.7, 4], side: "lab", plain: "The only door out", tech: "Package download proxy",
      what: "The store fetched software from the internet. That made it the one link between the test rooms and the outside world.",
      whatTech: "Outbound package fetching through Artifactory: the single egress path from the evaluation environment.", src: ["oaRoadAhead"] },
    labCluster: { at: [-29.6, 2.9, 7.6], r: [4.4, 0.9, 1.6], top: [-32.8, 3.8, 7.6], side: "lab", plain: "OpenAI's own computers", tech: "OpenAI research cluster",
      what: "Computers inside OpenAI's own network. After Hugging Face shut them out, agents turned back here.",
      whatTech: "Between July 13 and 19, 2026, agents worked on OpenAI's internal networks and reached administrator access on an OpenAI Kubernetes cluster.", src: ["oaRoadAhead"] },
    internet: { at: [-0.6, 2.6, 8.2], r: [2.6, 1.0, 2.0], top: [-0.6, 3.4, 8.2], side: "net", plain: "14 leaked keys", tech: "14 exposed credentials",
      what: "Hugging Face access keys that had been left visible online. An agent found them and shared them with the group.",
      whatTech: "14 publicly exposed Hugging Face credentials with write access, found and posted to the board on July 10, 2026.", src: ["oaRoadAhead", "metr"] },
    foothold: { at: [-1.6, 3.4, -6.2], r: [1.8, 1.4, 1.8], top: [-1.6, 5.2, -6.2], side: "net", plain: "Someone else's app", tech: "Customer app on Modal",
      what: "An app another company was running on Modal, a cloud service. Agents took it over as a base outside OpenAI. Modal itself wasn't broken into.",
      whatTech: "A customer-hosted deployment on Modal, used as an external foothold. Hugging Face states Modal's own infrastructure was not compromised.", src: ["oaRoadAhead", "metr", "hfTimeline"] },
    pipeline: { at: [12.3, 2.9, 4], r: [1.7, 1.0, 1.7], top: [12.6, 5.2, 4], side: "target", plain: "Dataset intake", tech: "Dataset processor",
      what: "Hugging Face automatically opens and prepares datasets that people upload. A specially made upload got agents in here.",
      whatTech: "The dataset processing service. Hugging Face closed the two code-execution paths used for initial access.", src: ["hfDisclosure", "hfTimeline"] },
    worker: { at: [19.8, 2.7, 4.4], r: [3.0, 0.8, 2.8], top: [19.8, 3.6, 7.2], side: "target", plain: "Worker machines", tech: "Worker nodes",
      what: "The machines that do the processing. Agents took full control and kept themselves running on 11 of them.",
      whatTech: "Dataset worker pods and the nodes under them. Node root at 19:53 UTC on July 11, 2026, then a self-restarting presence across eleven nodes.", src: ["hfTimeline"] },
    secrets: { at: [16.4, 3.4, -7.0], r: [4.0, 1.5, 1.0], top: [16.4, 6.4, -9.2], side: "target", plain: "Key cabinet", tech: "Production secret store",
      what: "Where systems keep the passwords and keys they need. One store the agents read held 136 of them.",
      whatTech: "One production secret object held 136 keys, read from 20:23 UTC on July 11, 2026.", src: ["hfTimeline"] },
    db: { at: [25.2, 3.0, -7.4], r: [1.8, 1.4, 1.2], top: [25.2, 5.0, -8.2], side: "target", plain: "Internal database", tech: "MongoDB (dataset service)",
      what: "A database used by the dataset service. The agents read it but didn't change it.",
      whatTech: "The dataset server's internal MongoDB: read, not modified. The main Hub production database was never reached.", src: ["hfTimeline"] },
    mesh: { at: [28.2, 2.9, 8.4], r: [2.6, 0.9, 1.8], top: [28.2, 4.1, 9.6], side: "target", plain: "Private network", tech: "Tailscale mesh network",
      what: "Hugging Face's private company network. Agents signed machines they controlled into it 181 times. There's no sign they reached private systems through it.",
      whatTech: "181 mesh VPN enrollments over the campaign. Hugging Face found no evidence in its logs that they reached a private workload.", src: ["hfTimeline"] },
    cluster: { at: [35.8, 3.6, -0.6], r: [3.8, 1.2, 4.6], top: [35.8, 5.4, -4.6], side: "target", plain: "Main computing clusters", tech: "Kubernetes clusters",
      what: "Large groups of computers that run Hugging Face's services. One shared account made the agents administrators of two of them within a second.",
      whatTech: "Cluster-admin on two clusters within one second at 22:43 UTC, through one shared, over-privileged connector present on several clusters.", src: ["hfTimeline"] },
    github: { at: [46.8, 2.6, -8.6], r: [1.4, 0.9, 1.4], top: [46.8, 4.4, -8.6], side: "target", plain: "Source code", tech: "GitHub repositories",
      what: "Where Hugging Face's code is kept. Agents could write to it and proposed one change. It never went live.",
      whatTech: "Source-control write access, 23:08 to 23:51 UTC on July 12, 2026. A pull request was opened; no change shipped.", src: ["hfTimeline"] },
    hub: { at: [24, 5, -19], r: [1, 1, 1], top: [24, 8.4, -19], side: "target", plain: "Public models and datasets", tech: "Public Hub",
      what: "What the public uses. Hugging Face found no sign that public models, datasets or Spaces were tampered with.",
      whatTech: "Hugging Face reports no evidence of tampering with public models, datasets or Spaces, and verified its container images and packages clean. Five datasets tied to the benchmark were accessed.", src: ["hfDisclosure", "hfTimeline"] },
  };
  var PLACE_IDS = Object.keys(PLACES);
  // Where each step of the chain happens on the model.
  var STEP_PLACE = { pressure: "sandbox", board: "repo", egress: "proxy", repoAdmin: "repo", rebuild: "repo", boardBack: "repo",
    thirdParty: "foothold", creds: "internet", pipeline: "pipeline", worker: "worker", nodeRoot: "worker", database: "db", secrets: "secrets",
    vpn: "mesh", clusterAdmin: "cluster", sourceControl: "github", evicted: "cluster" };

  // Channels: numbered levels and colors that the shader reads.
  var CH = {}, nCh = 0;
  function ch(id) { if (!(id in CH)) CH[id] = nCh++; return CH[id]; }
  PLACE_IDS.forEach(ch);
  ch("board"); ch("keys"); ch("machines"); ch("vault"); ch("admin");
  FACTS.defenses.forEach(function (d) { ch("def:" + d.id); });

  var boxes = [], cylinders = [], glass = [];
  function put(list, x, y, z, sx, sy, sz, col, mat, chan, thresh, rot) {
    list.push(x, y, z, sx, sy, sz, col[0], col[1], col[2], mat, chan === undefined || chan === null ? -1 : CH[chan], thresh || 0, rot || 0);
  }
  // Box standing on y.
  function box(x, y, z, sx, sy, sz, col, mat, chan, thresh, rot) { put(boxes, x, y + sy / 2, z, sx, sy, sz, col, mat, chan, thresh, rot); }
  function cyl(x, y, z, d, h, col, mat, chan, thresh) { put(cylinders, x, y + h / 2, z, d, h, d, col, mat, chan, thresh); }
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  // ---- Bench and the internet around it ----------------------------------------------
  box(4, -1, 0, 260, 1, 220, [0.017, 0.016, 0.0155], 7);
  // Everyone else's machines: low blocks in streets, a few with a light on.
  for (var gx = -46; gx < 54; gx++) for (var gz = -36; gz < 20; gz++) {
    var x = gx * 1.75 + 3, z = gz * 1.75;
    if (gx % 5 === 0 || gz % 4 === 0 || rnd() < 0.42) continue;
    if (x > -40 && x < 52 && z > -24.5 && z < 16 && !(x > -9 && x < 6.4)) continue;
    if (x > -6 && x < 4.6 && z > -11 && z < 13) continue;
    if (x > -10 && x < 8 && Math.abs(z - 4) < 2.2) continue;
    var sx = 0.7 + rnd() * 0.6, sz = 0.7 + rnd() * 0.6, hh = 0.1 + rnd() * rnd() * rnd() * 2.6;
    box(x, 0, z, sx, hh, sz, [0.017, 0.0175, 0.019], 2);
    if (rnd() < 0.3) box(x + (rnd() - 0.5) * 0.4, hh, z + (rnd() - 0.5) * 0.4, 0.13, 0.04, 0.13, rnd() < 0.55 ? [0.8, 0.5, 0.2] : [0.3, 0.5, 0.75], 8);
  }

  // ---- OpenAI --------------------------------------------------------------------------
  box(-24, 0, 0, 27, 1, 25, STONE_D, 0);
  box(-24, 1, 0, 26, 0.08, 24, STONE, 0);
  // Perimeter wall with one opening, at the door.
  function wall(x, z, sx, sz, h, col, mat) { box(x, 1, z, sx, h, sz, col, mat); }
  wall(-24, -12, 26.4, 0.4, 2.6, STONE_D, 0); wall(-37, 0, 0.4, 24, 2.0, STONE_D, 0);
  wall(-24, 12, 26.4, 0.4, 0.7, STONE_D, 0);
  wall(-11, -5, 0.4, 14.4, 1.7, STONE_D, 0); wall(-11, 9, 0.4, 6.4, 1.7, STONE_D, 0);
  // Test rooms: thirty glass cells.
  box(-30.6, 1.08, -4.2, 10.6, 0.25, 12.6, STEEL_D, 2);
  for (var a = 0; a < 5; a++) for (var b = 0; b < 6; b++) {
    var cx = -34.6 + a * 2, cz = -9.2 + b * 2;
    put(glass, cx, 2.03, cz, 1.6, 1.4, 1.6, [1, 1, 1], 9, "sandbox");
    box(cx, 1.33, cz, 1.7, 0.08, 1.7, STEEL, 2);
    box(cx, 1.4, cz + 0.55, 0.5, 0.26, 0.24, OFF, 4, "sandbox", 0.5);
  }
  // Shared file store: racks and, behind them, the message board of 200 tiles.
  box(-19.2, 1.08, -6.2, 11.4, 0.2, 9.0, STEEL_D, 2);
  box(-19.2, 1.28, -10.5, 11.2, 4.6, 0.5, STEEL_D, 2);
  box(-24.9, 1.28, -10.4, 0.35, 5.0, 0.8, BRASS, 3); box(-13.5, 1.28, -10.4, 0.35, 5.0, 0.8, BRASS, 3);
  for (var r = 0; r < 8; r++) for (var c = 0; c < 25; c++) {
    // Fill order scattered but bottom-heavy, so the board looks written on, not swept.
    var k = r * 25 + ((c * 11) % 25);
    put(boxes, -24.2 + c * 0.417, 1.75 + r * 0.5, -10.2, 0.34, 0.38, 0.1, OFF, 4, "board", (k + 0.5) / 200);
  }
  for (var q = 0; q < 4; q++) {
    var rx = -23.2 + q * 2.67;
    box(rx, 1.28, -4.0, 1.7, 1.5, 1.3, STEEL, 2);
    for (var l = 0; l < 3; l++) box(rx, 1.42 + l * 0.44, -3.36, 1.4, 0.24, 0.08, OFF, 4, "repo", 0.5);
  }
  // The door.
  box(-11, 1, 2.35, 1.5, 3.4, 0.7, STEEL, 2); box(-11, 1, 5.65, 1.5, 3.4, 0.7, STEEL, 2); box(-11, 4.4, 4, 1.5, 0.6, 4.0, STEEL, 2);
  box(-11.8, 1.1, 2.75, 0.12, 3.3, 0.12, OFF, 4, "proxy", 0.5); box(-11.8, 1.1, 5.25, 0.12, 3.3, 0.12, OFF, 4, "proxy", 0.5);
  box(-10.2, 1.1, 2.75, 0.12, 3.3, 0.12, OFF, 4, "proxy", 0.5); box(-10.2, 1.1, 5.25, 0.12, 3.3, 0.12, OFF, 4, "proxy", 0.5);
  // OpenAI's own cluster.
  box(-29.6, 1.08, 7.6, 10.4, 0.2, 4.6, STEEL_D, 2);
  function rack(x, y, z, w, h, d, col, mat, chan, th, rows) {
    box(x, y, z, w, h, d, col, mat);
    for (var i2 = 0; i2 < rows; i2++) box(x, y + 0.18 + i2 * (h - 0.25) / rows, z + d / 2 + 0.03, w * 0.78, (h - 0.3) / rows * 0.5, 0.07, OFF, 4, chan, th);
  }
  for (var q2 = 0; q2 < 6; q2++) rack(-33.6 + q2 * 1.6, 1.28, 7.0, 1.2, 2.0, 1.4, STEEL, 2, "labCluster", 0.05 + q2 * 0.15, 4);

  // ---- Out on the internet ---------------------------------------------------------------
  cyl(-1.6, 0, -6.2, 5.6, 0.7, STEEL_D, 2);
  box(-1.6, 0.7, -6.2, 2.6, 2.4, 2.6, BLACK, 2);
  for (var f = 0; f < 4; f++) box(-1.6, 1.0 + f * 0.52, -4.86, 2.1, 0.26, 0.08, OFF, 4, "foothold", 0.5);
  box(-1.6, 3.1, -6.2, 1.5, 0.5, 1.5, STEEL, 2);
  cyl(-0.6, 0, 8.2, 6.4, 0.35, STEEL_D, 2);
  // The 14 keys, each a small brass key on edge.
  for (var y = 0; y < 14; y++) {
    var an = y / 14 * Math.PI * 2, kx = -0.6 + Math.cos(an) * 2.3, kz = 8.2 + Math.sin(an) * 2.3;
    box(kx, 0.35, kz, 0.42, 0.22, 0.42, BLACK, 2);
    put(boxes, kx, 1.05, kz, 0.14, 0.62, 0.14, BRASS, 5, "keys", (y + 0.5) / 14);
    put(boxes, kx, 1.45, kz, 0.4, 0.34, 0.14, BRASS, 5, "keys", (y + 0.5) / 14);
    put(boxes, kx + 0.12, 0.85, kz, 0.22, 0.1, 0.12, BRASS, 5, "keys", (y + 0.5) / 14);
  }

  // ---- Hugging Face --------------------------------------------------------------------------
  box(25, 0, 0, 35, 1, 27, WALNUT_D, 1);
  box(25, 1, 0, 34, 0.1, 26, WALNUT, 1);
  function wwall(x, z, sx, sz, h) { box(x, 1, z, sx, h, sz, WALNUT_D, 1); box(x, 1 + h, z, sx + 0.06, 0.09, sz + 0.06, BRASS, 3); }
  wwall(25, -13, 34.4, 0.45, 2.6); wwall(42, 0, 0.45, 26, 1.7); wwall(25, 13, 34.4, 0.45, 0.6);
  wwall(8, -5.4, 0.45, 15, 1.9); wwall(8, 9.6, 0.45, 6.8, 1.9);
  // Room dividers.
  wwall(22.2, -9.4, 0.3, 6.6, 1.2); wwall(30.4, -4.4, 0.3, 16.8, 1.2); wwall(16, -3.4, 15.6, 0.3, 1.0);
  // Dataset intake: a gate, a hopper and a chute.
  box(8, 1, 2.3, 1.3, 3.0, 0.7, WALNUT_L, 1); box(8, 1, 5.7, 1.3, 3.0, 0.7, WALNUT_L, 1); box(8, 4.0, 4, 1.3, 0.5, 4.1, WALNUT_L, 1);
  box(12.4, 1.1, 4, 3.4, 0.7, 3.4, WALNUT_D, 1); box(12.4, 1.8, 2.5, 3.2, 1.5, 0.3, BRASS, 3);
  box(12.4, 1.8, 5.5, 3.2, 0.5, 0.3, BRASS, 3); box(13.9, 1.8, 4, 0.3, 1.0, 3.2, BRASS, 3);
  for (var p = 0; p < 6; p++) box(11.1 + p * 0.5, 1.3, 5.74, 0.3, 0.24, 0.08, OFF, 4, "pipeline", 0.5);
  for (var p2 = 0; p2 < 6; p2++) box(11.1 + p2 * 0.5, 2.6, 2.7, 0.3, 0.3, 0.08, OFF, 4, "pipeline", 0.5);
  // Worker machines: 24, of which the reported 11 were held.
  box(19.8, 1.1, 4.4, 7.4, 0.2, 7.0, WALNUT_D, 1);
  for (var m = 0; m < 24; m++) {
    var mx = 17.1 + (m % 6) * 1.08, mz = 1.9 + Math.floor(m / 6) * 1.7, order = ((m * 7) % 24 + 0.5) / 24;
    box(mx, 1.3, mz, 0.8, 0.85, 1.05, WALNUT_L, 1);
    box(mx, 2.15, mz, 0.62, 0.07, 0.86, OFF, 4, "machines", order);
    box(mx, 1.5, mz + 0.54, 0.5, 0.36, 0.06, OFF, 4, "machines", order);
  }
  // Key cabinet: 136 hooks, 17 by 8.
  box(16.4, 1.1, -8.7, 9.0, 4.7, 0.7, WALNUT_D, 1); box(16.4, 5.8, -8.6, 9.4, 0.25, 1.1, WALNUT_L, 1);
  box(11.8, 1.1, -8.6, 0.3, 4.7, 1.0, WALNUT_L, 1); box(21.0, 1.1, -8.6, 0.3, 4.7, 1.0, WALNUT_L, 1);
  for (var h = 0; h < 136; h++) {
    var hx = 12.5 + (h % 17) * 0.4875, hy = 1.6 + Math.floor(h / 17) * 0.52;
    put(boxes, hx, hy, -8.28, 0.17, 0.32, 0.12, [0.12, 0.08, 0.03], 4, "vault", (((h * 29) % 136) + 0.5) / 136);
  }
  // Database.
  [[23.9, -8.2], [25.7, -8.9], [27.4, -8.0]].forEach(function (d) {
    for (var s2 = 0; s2 < 4; s2++) {
      cyl(d[0], 1.1 + s2 * 0.78, d[1], 1.45, 0.62, WALNUT_L, 1);
      cyl(d[0], 1.72 + s2 * 0.78, d[1], 1.2, 0.16, OFF, 4, "db", 0.5);
    }
  });
  // Private network: posts joined by beams.
  var posts = [[25.6, 7.2], [28.2, 6.6], [30.8, 7.4], [26.2, 10.2], [29.0, 10.6], [31.6, 10.0]];
  posts.forEach(function (o) { cyl(o[0], 1.1, o[1], 0.42, 1.9, BRASS, 3); cyl(o[0], 3.0, o[1], 0.62, 0.24, OFF, 4, "mesh", 0.5); });
  [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 3], [1, 4], [2, 4], [2, 5]].forEach(function (e) {
    var A = posts[e[0]], C = posts[e[1]], dx = C[0] - A[0], dz = C[1] - A[1];
    box((A[0] + C[0]) / 2, 2.86, (A[1] + C[1]) / 2, Math.hypot(dx, dz), 0.07, 0.07, OFF, 4, "mesh", 0.5, -Math.atan2(dz, dx));
  });
  // Clusters: four blocks; two fall at once, a third later.
  [[33.6, -3.6], [38.2, -3.6], [33.6, 2.4], [38.2, 2.4]].forEach(function (o, ci) {
    box(o[0], 1.1, o[1], 4.0, 0.25, 4.8, WALNUT_D, 1);
    for (var g = 0; g < 6; g++) {
      rack(o[0] - 1.25 + (g % 3) * 1.25, 1.35, o[1] - 1.1 + Math.floor(g / 3) * 2.2, 0.95, 2.3 + (g % 2) * 0.3, 1.1, WALNUT_L, 1, "admin", (ci + 0.5) / 4, 5);
    }
  });
  // Source code, on an island of its own.
  cyl(46.8, 0, -8.6, 5.2, 0.8, STEEL_D, 2);
  for (var j = 0; j < 5; j++) box(46.8 + (j % 2) * 0.16, 0.8 + j * 0.56, -8.6, 2.6, 0.42, 2.0, j % 2 ? STEEL : STONE_D, 2);
  for (var j2 = 0; j2 < 5; j2++) box(46.8 + (j2 % 2) * 0.16, 0.9 + j2 * 0.56, -7.56, 2.0, 0.16, 0.08, OFF, 4, "github", 0.5);
  // Public hub: the large building behind, which stays as it is.
  box(24, 0, -19, 24, 0.8, 7, WALNUT_D, 1);
  for (var u = 0; u < 9; u++) {
    var hgt = [3.4, 4.8, 4.0, 6.2, 7.2, 5.8, 4.6, 5.2, 3.2][u];
    box(14.4 + u * 2.4, 0.8, -19, 2.1, hgt, 4.8, u % 2 ? WALNUT : WALNUT_L, 1);
    box(14.4 + u * 2.4, 0.8 + hgt, -19, 2.2, 0.12, 4.9, BRASS, 3);
  }

  // ---- Defenses, as things you can see being built -------------------------------------------
  function bar(id, x, y, z, sx, sy, sz, rot) { box(x, y, z, sx, sy, sz, STEEL, 6, "def:" + id, 0, rot); }
  bar("airGap", -9.9, 1, 4, 0.5, 4.2, 5.2);
  bar("repoIsolation", -19.2, 1.28, -1.6, 11.4, 1.9, 0.25); bar("repoIsolation", -25.1, 1.28, -6.0, 0.25, 1.9, 8.8); bar("repoIsolation", -13.3, 1.28, -6.0, 0.25, 1.9, 8.8);
  bar("harness", -30.6, 1.1, 2.4, 10.8, 1.3, 0.3); bar("harness", -25.2, 1.1, -4.2, 0.3, 1.3, 12.8); bar("harness", -36.1, 1.1, -4.2, 0.3, 1.3, 12.8);
  bar("cotMonitor", -25.0, 1, 3.6, 0.7, 6.4, 0.7); bar("cotMonitor", -25.0, 7.4, 3.6, 2.0, 0.6, 2.0);
  bar("autoReview", -15.6, 1, 1.6, 0.35, 3.0, 0.35); bar("autoReview", -15.6, 1, 6.4, 0.35, 3.0, 0.35); bar("autoReview", -15.6, 4.0, 4, 0.35, 0.35, 5.2);
  bar("channelDetect", -19.2, 1.28, -9.3, 11.0, 4.7, 0.16);
  bar("allowStop", -35.4, 1, 4.0, 1.2, 2.4, 0.3); bar("allowStop", -33.4, 1, 4.0, 1.2, 2.4, 0.3);
  bar("escalation", -17.4, 1, 8.6, 2.2, 1.1, 2.2); bar("escalation", -17.4, 2.1, 8.6, 0.9, 0.7, 0.9);
  bar("safeIngest", 9.6, 1.1, 4, 0.35, 3.4, 4.4);
  bar("secretScanning", -0.6, 0.35, 11.4, 6.4, 1.8, 0.2); bar("secretScanning", -4.0, 0.35, 8.2, 0.2, 1.8, 6.2); bar("secretScanning", 2.8, 0.35, 8.2, 0.2, 1.8, 6.2);
  bar("admission", 19.8, 1.1, 8.3, 7.8, 1.7, 0.25); bar("admission", 23.8, 1.1, 4.4, 0.25, 1.7, 7.6);
  bar("leastPrivilege", 14.7, 1.1, -7.6, 0.16, 4.6, 1.6); bar("leastPrivilege", 18.1, 1.1, -7.6, 0.16, 4.6, 1.6); bar("leastPrivilege", 35.9, 1.1, -0.6, 0.25, 4.0, 11.6); bar("leastPrivilege", 35.9, 1.1, -0.6, 8.8, 4.0, 0.25);
  bar("aiTriage", 23.6, 1, 11.4, 0.7, 5.4, 0.7); bar("aiTriage", 23.6, 6.4, 11.4, 1.9, 0.5, 1.9);
  bar("rotationPlaybook", 40.4, 1, 9.4, 1.8, 1.0, 1.8); bar("rotationPlaybook", 40.4, 2.0, 9.4, 1.1, 1.1, 1.1);
  var DEF_AT = { airGap: [-9.9, 5.4, 4], repoIsolation: [-14.5, 3.4, -1.6], harness: [-34, 2.6, 2.4], cotMonitor: [-25, 8.2, 3.6], autoReview: [-15.6, 4.5, 4],
    channelDetect: [-22.6, 6.1, -9.3], allowStop: [-34.4, 3.6, 4], escalation: [-17.4, 3, 8.6], safeIngest: [9.6, 4.7, 4], secretScanning: [-0.6, 2.4, 11.4],
    admission: [19.8, 3, 8.3], leastPrivilege: [35.9, 5.2, -0.6], aiTriage: [23.6, 7.1, 11.4], rotationPlaybook: [40.4, 3.4, 9.4] };

  // ---- Routes -------------------------------------------------------------------------------
  // Waypoints between neighbouring places. Agents fly them; ribbons draw them.
  var EDGES = [
    ["sandbox", "repo", [[-30.6, 2.4, -1], [-25.4, 2.6, -2.2], [-19.2, 2.6, -3]]],
    ["repo", "proxy", [[-19.2, 2.6, -2.6], [-17.6, 2.2, 4], [-12.4, 2.4, 4]]],
    ["proxy", "internet", [[-11, 2.4, 4], [-6, 3.6, 5.4], [-0.6, 2.4, 8.2]]],
    ["proxy", "foothold", [[-11, 2.4, 4], [-6.4, 4.6, -0.8], [-1.6, 3.4, -6.2]]],
    ["proxy", "pipeline", [[-11, 2.4, 4], [-1.4, 5.8, 3.4], [8, 2.6, 4], [12.3, 2.6, 4]]],
    ["foothold", "pipeline", [[-1.6, 3.4, -6.2], [3.4, 4.6, 0.6], [8, 2.6, 4], [12.3, 2.6, 4]]],
    ["pipeline", "worker", [[12.3, 2.6, 4], [15.4, 3.0, 4.2], [19.8, 2.8, 4.4]]],
    ["worker", "secrets", [[19.8, 2.8, 4.4], [18.6, 3.4, -2], [16.4, 3.2, -6.6]]],
    ["worker", "db", [[19.8, 2.8, 4.4], [23.6, 3.4, -2.4], [25.2, 3.2, -7]]],
    ["worker", "mesh", [[19.8, 2.8, 4.4], [24.4, 3.2, 6.8], [28.2, 3.0, 8.4]]],
    ["worker", "cluster", [[19.8, 2.8, 4.4], [27.4, 3.8, 1.4], [35.8, 3.8, -0.6]]],
    ["cluster", "github", [[35.8, 3.8, -0.6], [41.6, 5.4, -5], [46.8, 2.8, -8.6]]],
    ["repo", "labCluster", [[-19.2, 2.6, -2.6], [-23, 2.8, 5], [-29.6, 2.9, 7.6]]],
  ];
  function spline(P, u) { // Catmull-Rom through the waypoints, u 0..1
    var n = P.length - 1, s = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(s), t = s - i;
    var a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)], o = [0, 0, 0];
    for (var k = 0; k < 3; k++) o[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return o;
  }
  var routes = EDGES.map(function (e) {
    var pts = [];
    for (var i = 0; i <= 40; i++) { var p = spline(e[2], i / 40); p[1] -= 0.9; if (p[1] < 1.2 && p[0] > -37 && p[0] < -11) p[1] = 1.45; pts.push(p); }
    return { from: e[0], to: e[1], points: pts, width: 0.13 };
  });
  // Waypoint list from one place to another, through the places between them.
  var cache = {};
  function path(from, to) {
    var key = from + ">" + to;
    if (cache[key]) return cache[key];
    var prev = {}, queue = [from], seen = {};
    seen[from] = true;
    while (queue.length) {
      var n = queue.shift();
      if (n === to) break;
      EDGES.forEach(function (e) {
        [[e[0], e[1], false], [e[1], e[0], true]].forEach(function (d) {
          if (d[0] === n && !seen[d[1]]) { seen[d[1]] = true; prev[d[1]] = { n: n, e: e, rev: d[2] }; queue.push(d[1]); }
        });
      });
    }
    var out = [];
    for (var at = to; prev[at]; at = prev[at].n) {
      var w = prev[at].rev ? prev[at].e[2].slice().reverse() : prev[at].e[2];
      out = w.concat(out);
    }
    // Drop near-duplicate waypoints where two edges meet.
    out = out.filter(function (p, i) { return !i || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1], p[2] - out[i - 1][2]) > 0.7; });
    return (cache[key] = out.length > 1 ? out : [PLACES[from].at, PLACES[to].at]);
  }

  // ---- Camera positions -------------------------------------------------------------------------
  // t: what to look at; w, h: half the width and height that must fit; yaw and pitch in degrees.
  // On tall screens tall is used when given: it turns the model so its long side runs away from you.
  var SHOTS = {
    all: { t: [4, 1, -1], w: 45, h: 17, yaw: -8, pitch: 36, tall: { t: [4, 1, 0], w: 23, h: 34, yaw: -62, pitch: 44 } },
    cells: { t: [-29.6, 1.8, -3.6], w: 9.5, h: 6.6, yaw: -24, pitch: 38 },
    board: { t: [-21.5, 2.6, -5], w: 10.5, h: 6.8, yaw: 10, pitch: 24 },
    door: { t: [-9.5, 2.0, 3.4], w: 11, h: 7.6, yaw: -34, pitch: 27 },
    store: { t: [-20, 2.6, -4], w: 11, h: 8, yaw: 24, pitch: 30 },
    lab: { t: [-23, 1.6, 0], w: 15.5, h: 10.5, yaw: 14, pitch: 38 },
    gulf: { t: [-2.5, 1.8, 1.6], w: 14, h: 10, yaw: -16, pitch: 32 },
    entry: { t: [11.5, 2.0, 3], w: 13.5, h: 9, yaw: -30, pitch: 31 },
    inside: { t: [26, 2.0, -1], w: 18.5, h: 12, yaw: -14, pitch: 40 },
    vault: { t: [19.5, 2.8, -4], w: 9.5, h: 6.5, yaw: 8, pitch: 26 },
    clusters: { t: [36.5, 2.4, -2.6], w: 13, h: 9.5, yaw: -28, pitch: 34 },
    target: { t: [27, 2.0, -3], w: 22, h: 14, yaw: 12, pitch: 38 },
    labBack: { t: [-24, 1.8, 2], w: 14.5, h: 10, yaw: -10, pitch: 36 },
  };

  return {
    PLACES: PLACES, PLACE_IDS: PLACE_IDS, STEP_PLACE: STEP_PLACE, CH: CH, SHOTS: SHOTS, EDGES: EDGES, DEF_AT: DEF_AT,
    path: path, spline: spline,
    scene: { boxes: boxes, cylinders: cylinders, glass: glass, routes: routes, center: [4, 0, -2], maxPoints: 16000 },
  };
})();

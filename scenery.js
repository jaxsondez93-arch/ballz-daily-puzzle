/* The scenery. Every ten levels of the climb is a new land, from the meadow at the bottom up into space: twenty five of them.
   The level map paints them as one tall picture behind a winding trail; the game and result screens take on the land of the
   level being played. Everything is drawn here with plain shapes, in real screen pixels, with a fixed random seed so a place
   always looks the same. Past the last land they return remixed: new colours, mirrored, and numbered. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg", PER_LAND = 10;
  var LANDS = [
    ["Sunny Meadow", "#bdeaff", "#8fd3f7", "#7cc24a", "#4f8a28", meadow],
    ["Windmill Fields", "#e4f7ff", "#9cd8f5", "#8fc84f", "#5f9a2e", windmills],
    ["Pine Forest", "#c9efe0", "#86cdc0", "#3f8f5c", "#245c3c", forest],
    ["Autumn Woods", "#ffe9c4", "#f2c27a", "#a8642e", "#7a431f", autumn],
    ["Mushroom Grove", "#d9c8f2", "#8f7ac8", "#5f7a58", "#37523c", mushrooms],
    ["Misty Swamp", "#cfe0c0", "#8aa590", "#4f7a6a", "#2f4f38", swamp],
    ["Deep Jungle", "#c8f2d4", "#7fd0b0", "#2a7a45", "#145230", jungle],
    ["Rainbow Falls", "#d8f4ff", "#8fd0ff", "#4fb0e0", "#4f9a4a", falls],
    ["Coral Reef", "#1f7fb8", "#5fd0e8", "#2f7f90", "#e6cf8f", reef],
    ["Palm Beach", "#bff4ff", "#5cc8ee", "#2f9fd0", "#f2d894", beach],
    ["Wild Savanna", "#ffe3a8", "#f9b870", "#d9a040", "#a8761f", savanna],
    ["Golden Desert", "#ffeebb", "#ffd27a", "#e9b35c", "#c98a36", desert],
    ["Sunset Canyon", "#ffc58a", "#f0788a", "#b8503c", "#7e2f2c", canyon],
    ["Cherry Blossom", "#ffe3ee", "#b9c8f2", "#9cc06a", "#6f9a45", blossom],
    ["Castle Hills", "#d4ecff", "#8fc0f0", "#6fa84a", "#3f7a30", castle],
    ["Candy Land", "#ffe6f4", "#bfa8ff", "#ff9cc8", "#e8609c", candy],
    ["Snowy Peaks", "#e8f4ff", "#9cc3ea", "#b9d4ee", "#f4faff", snow],
    ["Crystal Cave", "#2a3a66", "#141a36", "#2f2a58", "#1a1533", crystals],
    ["Lava Mountain", "#8c3b3b", "#3d2038", "#4a2530", "#241218", volcano],
    ["City Night", "#3b4a86", "#1b2150", "#242a55", "#12152f", city],
    ["Northern Lights", "#143a52", "#0a1c36", "#1d4a66", "#cfe9f2", aurora],
    ["Sky Islands", "#d9f2ff", "#5f9ee8", "#7cc24a", "#fff", islands],
    ["Moon Base", "#2a2c4a", "#07081a", "#8f93a8", "#b9bcce", moonbase],
    ["Alien World", "#5a2a7a", "#150a36", "#6a3a8f", "#2f1a52", alien],
    ["Deep Space", "#14133a", "#05040f", "#2a2360", "#6a5aa8", space]
  ].map(function (r) { return { name: r[0], sky: r[1], high: r[2], back: r[3], front: r[4], art: r[5] }; });

  function el(parent, name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }
  function random(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function poly(g, points, fill, opacity) { el(g, "polygon", { points: points.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "), fill: fill, opacity: opacity == null ? 1 : opacity }); }
  function dot(g, x, y, r, fill, opacity) { el(g, "circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: r, fill: fill, opacity: opacity == null ? 1 : opacity }); }
  function box(g, x, y, w, h, fill, round) { el(g, "rect", { x: x.toFixed(1), y: y.toFixed(1), width: w, height: h, rx: round || 0, fill: fill }); }
  /* A rolling ridge from edge to edge whose crest sits near y, closed down to the bottom of the picture. */
  function ridge(g, W, H, y, height, fill, rnd) {
    var d = "M0," + y, step = Math.max(90, W / 4);
    for (var x = 0; x < W; x += step) d += " Q" + (x + step / 2) + "," + (y - height * (0.3 + rnd())) + " " + (x + step) + "," + (y + (rnd() - 0.5) * height * 0.5);
    el(g, "path", { d: d + " L" + (W + step) + "," + H + " L0," + H + " Z", fill: fill });
  }
  /* Calls draw(x) for places spread across the width, about one every `spacing` pixels. */
  function across(W, spacing, rnd, draw) { for (var x = spacing * rnd() * 0.6; x < W; x += spacing * (0.6 + rnd() * 0.8)) draw(x); }
  function scatter(g, W, top, bottom, n, rnd, draw) { for (var i = 0; i < n; i++) draw(rnd() * W, top + rnd() * (bottom - top), rnd()); }
  function stars(g, W, H, n, rnd) { scatter(g, W, 0, H, n, rnd, function (x, y, s) { dot(g, x, y, 0.6 + s * 1.6, "#fff", 0.45 + s * 0.55); }); }
  function cloudAt(g, x, y, s) {
    el(g, "ellipse", { cx: x, cy: y + 6 * s, rx: 42 * s, ry: 12 * s, fill: "#fff", opacity: 0.85 });
    [[-20, 2, 13], [-4, -8, 18], [18, -2, 14]].forEach(function (p) { dot(g, x + p[0] * s, y + p[1] * s, p[2] * s, "#fff", 0.85); });
  }
  function pine(g, x, base, h, fill, cap) {
    box(g, x - h * 0.05, base - h * 0.18, h * 0.1, h * 0.2, "#6b4423");
    for (var i = 0; i < 3; i++) poly(g, [[x - h * (0.34 - i * 0.08), base - h * (0.14 + i * 0.24)], [x, base - h * (0.56 + i * 0.22)], [x + h * (0.34 - i * 0.08), base - h * (0.14 + i * 0.24)]], fill);
    if (cap) poly(g, [[x - h * 0.08, base - h * 0.88], [x, base - h], [x + h * 0.08, base - h * 0.88]], "#fff");
  }

  function round(g, x, y, trunk, r, colours) { box(g, x - r * 0.18, y - trunk, r * 0.36, trunk + 4, "#7a4f2a"); dot(g, x, y - trunk - r * 0.6, r, colours[0]); dot(g, x - r * 0.65, y - trunk - r * 0.1, r * 0.65, colours[1]); dot(g, x + r * 0.65, y - trunk - r * 0.1, r * 0.65, colours[1]); }
  function windmills(g, W, H, rnd, L) {
    cloudAt(g, W * 0.25, H * 0.2, 1); cloudAt(g, W * 0.75, H * 0.34, 0.7);
    ridge(g, W, H, H - 150, 50, "#a6d46a", rnd);
    across(W, 170, rnd, function (x) { var b = H - 105 - rnd() * 30, h = 76 + rnd() * 30; poly(g, [[x - 20, b], [x - 11, b - h], [x + 11, b - h], [x + 20, b]], "#f3e6c8"); box(g, x - 6, b - 22, 12, 22, "#8a5a2c", 5);
      var a = rnd() * 90; for (var k = 0; k < 4; k++) el(g, "rect", { x: x - 4, y: b - h - 48, width: 8, height: 44, fill: "#c9854a", rx: 3, transform: "rotate(" + (a + k * 90) + " " + x + " " + (b - h) + ")" }); dot(g, x, b - h, 5, "#6b4423"); });
    ridge(g, W, H, H - 80, 36, L.back, rnd); ridge(g, W, H, H - 40, 24, L.front, rnd);
    for (var r = 0; r < 3; r++) across(W, 26, rnd, function (x) { dot(g, x, H - 30 + r * 11, 4, ["#e5483b", "#ffd23f", "#ff8fc2"][r]); });
  }
  function autumn(g, W, H, rnd, L) {
    dot(g, W * 0.78, H * 0.2, 32, "#ffd98a");
    ridge(g, W, H, H - 140, 56, "#c98a4a", rnd);
    across(W, 52, rnd, function (x) { round(g, x, H - 95 - rnd() * 35, 26, 18 + rnd() * 8, ["#e0662b", "#c94a24"]); });
    ridge(g, W, H, H - 80, 36, L.back, rnd);
    across(W, 90, rnd, function (x) { round(g, x, H - 42 - rnd() * 20, 34, 24 + rnd() * 10, ["#f2a62c", "#e8862a"]); });
    ridge(g, W, H, H - 34, 20, L.front, rnd);
    scatter(g, W, H * 0.25, H - 12, 46, rnd, function (x, y, s) { el(g, "ellipse", { cx: x, cy: y, rx: 5, ry: 2.6, fill: s > 0.5 ? "#e0662b" : "#f2b02c", transform: "rotate(" + s * 180 + " " + x + " " + y + ")" }); });
  }
  function mushrooms(g, W, H, rnd, L) {
    scatter(g, W, H * 0.08, H * 0.7, 36, rnd, function (x, y, s) { dot(g, x, y, 2 + s * 2, "#fff2a6", 0.7); });
    ridge(g, W, H, H - 110, 50, L.back, rnd);
    across(W, 100, rnd, function (x) { var b = H - 48 - rnd() * 36, h = 50 + rnd() * 90, r = 28 + rnd() * 30, c = ["#e5483b", "#a05ad0", "#ff8a3c"][Math.floor(rnd() * 3)];
      box(g, x - r * 0.22, b - h, r * 0.44, h + 6, "#f3e6c8", 6); el(g, "path", { d: "M" + (x - r) + "," + (b - h + 6) + " Q" + x + "," + (b - h - r * 1.5) + " " + (x + r) + "," + (b - h + 6) + " Z", fill: c }); dot(g, x - r * 0.4, b - h - r * 0.2, r * 0.13, "#fff"); dot(g, x + r * 0.25, b - h - r * 0.45, r * 0.16, "#fff"); });
    ridge(g, W, H, H - 36, 22, L.front, rnd);
  }
  function swamp(g, W, H, rnd, L) {
    dot(g, W * 0.2, H * 0.2, 28, "#eef2c8", 0.8);
    across(W, 95, rnd, function (x) { var b = H - 60, h = 110 + rnd() * 110; el(g, "path", { d: "M" + x + "," + b + " q-10," + -h * 0.5 + " 4," + -h + " M" + (x - 3) + "," + (b - h * 0.55) + " q-22,-8 -30,-30 M" + (x + 1) + "," + (b - h * 0.75) + " q22,-6 28,-28", fill: "none", stroke: "#3d4a2e", "stroke-width": 8, "stroke-linecap": "round" }); for (var v = 0; v < 3; v++) box(g, x - 24 + v * 18, b - h * 0.8, 3, 24 + rnd() * 30, "#6f8f4a", 2); });
    box(g, 0, H - 76, W, 76, L.back);
    across(W, 60, rnd, function (x) { el(g, "ellipse", { cx: x, cy: H - 14 - rnd() * 44, rx: 16 + rnd() * 10, ry: 5, fill: "#7ea84a" }); });
    [0.3, 0.55].forEach(function (p) { el(g, "ellipse", { cx: W * 0.5, cy: H - 76 - p * 60, rx: W * 0.7, ry: 13, fill: "#e8f2e0", opacity: 0.3 }); });
    across(W, 150, rnd, function (x) { var y = H - 30 - rnd() * 20; dot(g, x, y, 9, "#5f8f35"); dot(g, x - 5, y - 8, 3.4, "#fff"); dot(g, x + 5, y - 8, 3.4, "#fff"); dot(g, x - 5, y - 8, 1.5, "#222"); dot(g, x + 5, y - 8, 1.5, "#222"); });
  }
  function jungle(g, W, H, rnd, L) {
    ridge(g, W, H, H - 190, 60, "#4fae6a", rnd);
    across(W, 40, rnd, function (x) { var y = H - 150 - rnd() * 40; dot(g, x, y, 28 + rnd() * 16, "#2f8f4e"); });
    var tx = W * 0.62, tb = H - 70; for (var s = 0; s < 4; s++) box(g, tx - 70 + s * 16, tb - 24 - s * 24, 140 - s * 32, 24, s % 2 ? "#a99a72" : "#bcae85"); box(g, tx - 12, tb - 118, 24, 22, "#8b7d58"); box(g, tx - 6, tb - 110, 12, 14, "#3d3524");
    ridge(g, W, H, H - 76, 30, L.back, rnd); ridge(g, W, H, H - 36, 22, L.front, rnd);
    across(W, 54, rnd, function (x) { var y = H - 16; [-34, -12, 14, 36].forEach(function (dx) { el(g, "path", { d: "M" + x + "," + y + " q" + dx * 0.4 + "," + (-50 - rnd() * 20) + " " + dx + "," + (-26 - rnd() * 16) + " q" + -dx * 0.2 + ",-4 " + -dx + "," + 30 + " Z", fill: rnd() > 0.5 ? "#1f7a3d" : "#35a24f" }); }); });
    across(W, 90, rnd, function (x) { var len = 30 + rnd() * 90; box(g, x, 0, 3, len, "#2f6f3a", 2); dot(g, x + 1, len, 6, "#35a24f"); });
  }
  function falls(g, W, H, rnd, L) {
    ["#ff6b6b", "#ffb84d", "#ffe45c", "#6fd66f", "#5fb8ff", "#a98bff"].forEach(function (c, i) { el(g, "path", { d: "M" + W * 0.08 + "," + (H - 90) + " A" + W * 0.4 + "," + (H * 0.62 - i * 9) + " 0 0 1 " + W * 0.88 + "," + (H - 90), fill: "none", stroke: c, "stroke-width": 9, opacity: 0.75 }); });
    poly(g, [[0, H - 60], [0, H - 250], [W * 0.18, H - 225], [W * 0.3, H - 60]], "#6a7f8f"); poly(g, [[W, H - 60], [W, H - 230], [W * 0.84, H - 205], [W * 0.72, H - 60]], "#5c7282");
    [W * 0.12, W * 0.86].forEach(function (x) { box(g, x - 12, H - 222, 24, 170, "#bfeaff", 6); box(g, x - 4, H - 215, 5, 150, "#fff", 3); for (var k = 0; k < 5; k++) dot(g, x - 20 + k * 10, H - 58 - rnd() * 8, 9 + rnd() * 5, "#fff", 0.85); });
    box(g, 0, H - 58, W, 58, L.back); across(W, 60, rnd, function (x) { el(g, "path", { d: "M" + x + "," + (H - 30 - rnd() * 18) + " q10,-7 20,0 t20,0", fill: "none", stroke: "#dff6ff", "stroke-width": 3 }); });
    ridge(g, W, H, H - 18, 14, L.front, rnd);
  }
  function reef(g, W, H, rnd, L) {
    for (var r = 0; r < 4; r++) poly(g, [[W * (0.1 + r * 0.26), 0], [W * (0.18 + r * 0.26), 0], [W * (0.02 + r * 0.26), H], [W * (-0.14 + r * 0.26), H]], "#bff4ff", 0.14);
    scatter(g, W, 20, H - 90, 30, rnd, function (x, y, s) { el(g, "circle", { cx: x, cy: y, r: 2 + s * 6, fill: "none", stroke: "#e6fbff", "stroke-width": 1.5, opacity: 0.8 }); });
    scatter(g, W, H * 0.15, H - 120, 9, rnd, function (x, y, s) { var c = ["#ffb62e", "#ff6b8b", "#ffe45c"][Math.floor(s * 3)], d = s > 0.5 ? 1 : -1; el(g, "ellipse", { cx: x, cy: y, rx: 17, ry: 10, fill: c }); poly(g, [[x - 14 * d, y], [x - 29 * d, y - 10], [x - 29 * d, y + 10]], c); dot(g, x + 8 * d, y - 3, 2.4, "#222"); });
    ridge(g, W, H, H - 60, 36, L.back, rnd);
    across(W, 62, rnd, function (x) { var b = H - 26, c = ["#ff7aa2", "#ff9d3c", "#b06ae0", "#38b87c"][Math.floor(rnd() * 4)], h = 40 + rnd() * 70; el(g, "path", { d: "M" + x + "," + b + " q-8," + -h * 0.5 + " 0," + -h + " M" + x + "," + (b - h * 0.45) + " q-18,-6 -20,-28 M" + x + "," + (b - h * 0.6) + " q18,-4 20,-24", fill: "none", stroke: c, "stroke-width": 8, "stroke-linecap": "round" }); });
    ridge(g, W, H, H - 28, 18, L.front, rnd);
  }
  function savanna(g, W, H, rnd, L) {
    dot(g, W * 0.3, H - 190, 58, "#ffcf5c", 0.95);
    ridge(g, W, H, H - 110, 26, L.back, rnd);
    across(W, 150, rnd, function (x) { var b = H - 66 - rnd() * 30, h = 70 + rnd() * 50; el(g, "path", { d: "M" + x + "," + b + " l0," + -h * 0.6 + " l-22," + -h * 0.35 + " M" + x + "," + (b - h * 0.6) + " l24," + -h * 0.36, fill: "none", stroke: "#6b4423", "stroke-width": 7, "stroke-linecap": "round" }); el(g, "ellipse", { cx: x - 20, cy: b - h, rx: 38, ry: 12, fill: "#5f7f2a" }); el(g, "ellipse", { cx: x + 24, cy: b - h - 4, rx: 42, ry: 13, fill: "#6f922f" }); });
    ridge(g, W, H, H - 56, 24, L.front, rnd);
    var gx = W * 0.74, gy = H - 30; box(g, gx - 22, gy - 40, 44, 20, "#e8b04a", 8); [-18, -6, 8, 18].forEach(function (d) { box(g, gx + d - 2, gy - 24, 4, 26, "#e8b04a"); }); el(g, "path", { d: "M" + (gx + 14) + "," + (gy - 36) + " l16,-52", stroke: "#e8b04a", "stroke-width": 9, "stroke-linecap": "round" }); el(g, "ellipse", { cx: gx + 34, cy: gy - 91, rx: 12, ry: 7, fill: "#e8b04a" }); [[-10, -33], [6, -28], [20, -62]].forEach(function (p) { dot(g, gx + p[0], gy + p[1], 3.4, "#8a5a2c"); });
    across(W, 24, rnd, function (x) { poly(g, [[x - 6, H - 6], [x, H - 22 - rnd() * 12], [x + 6, H - 6]], "#b8862a"); });
  }
  function blossom(g, W, H, rnd, L) {
    poly(g, [[W * 0.2, H - 90], [W * 0.5, H - 280], [W * 0.8, H - 90]], "#9a8fc0"); poly(g, [[W * 0.42, H - 229], [W * 0.5, H - 280], [W * 0.58, H - 229], [W * 0.53, H - 235], [W * 0.49, H - 222], [W * 0.46, H - 236]], "#fff");
    ridge(g, W, H, H - 100, 36, L.back, rnd);
    across(W, 84, rnd, function (x) { round(g, x, H - 52 - rnd() * 34, 34, 26 + rnd() * 10, ["#ffb7d1", "#ff9cc0"]); });
    ridge(g, W, H, H - 36, 20, L.front, rnd);
    var gx = W * 0.16, gy = H - 22; box(g, gx - 30, gy - 58, 7, 60, "#d0402f"); box(g, gx + 23, gy - 58, 7, 60, "#d0402f"); box(g, gx - 44, gy - 66, 88, 9, "#d0402f", 3); box(g, gx - 34, gy - 50, 68, 6, "#d0402f");
    scatter(g, W, 10, H - 10, 60, rnd, function (x, y, s) { el(g, "ellipse", { cx: x, cy: y, rx: 4.4, ry: 2.6, fill: "#ffd3e4", transform: "rotate(" + s * 180 + " " + x + " " + y + ")" }); });
  }
  function castle(g, W, H, rnd, L) {
    cloudAt(g, W * 0.16, H * 0.22, 0.9); cloudAt(g, W * 0.82, H * 0.16, 0.7);
    ridge(g, W, H, H - 130, 50, "#8fb86a", rnd);
    var x = W * 0.55, b = H - 84; box(g, x - 62, b - 78, 124, 84, "#c9c4d6");
    [[-76, 118], [52, 118], [-18, 150]].forEach(function (t) { box(g, x + t[0], b - t[1], t[0] === -18 ? 36 : 26, t[1] + 4, "#b7b1c8"); poly(g, [[x + t[0] - 6, b - t[1]], [x + t[0] + (t[0] === -18 ? 18 : 13), b - t[1] - 38], [x + t[0] + (t[0] === -18 ? 42 : 32), b - t[1]]], "#d0402f"); box(g, x + t[0] + 8, b - t[1] + 18, 8, 14, "#4a4560", 4); });
    for (var m = -62; m < 58; m += 22) box(g, x + m, b - 90, 13, 14, "#c9c4d6"); box(g, x - 15, b - 40, 30, 46, "#5a3a22", 14); poly(g, [[x, b - 188], [x + 26, b - 180], [x, b - 172]], "#ffd23f"); box(g, x - 1, b - 192, 2.5, 22, "#4a4560");
    ridge(g, W, H, H - 70, 28, L.back, rnd);
    across(W, 80, rnd, function (px) { pine(g, px, H - 34 - rnd() * 16, 34 + rnd() * 24, "#3f7f45"); });
    ridge(g, W, H, H - 32, 18, L.front, rnd);
  }
  function candy(g, W, H, rnd, L) {
    cloudAt(g, W * 0.3, H * 0.18, 1); cloudAt(g, W * 0.75, H * 0.3, 0.8);
    ridge(g, W, H, H - 130, 56, "#ffc1dc", rnd);
    across(W, 76, rnd, function (x) { var b = H - 80 - rnd() * 30, h = 56 + rnd() * 60, r = 18 + rnd() * 14, c = ["#ff5f9e", "#5fd0c8", "#ffb62e", "#a97be8"][Math.floor(rnd() * 4)]; box(g, x - 3, b - h, 6, h, "#fff", 3); dot(g, x, b - h, r, c); el(g, "path", { d: "M" + x + "," + (b - h) + " m0,-3 a6,6 0 1 1 -6,6 a11,11 0 1 1 12,-10 a" + r * 0.8 + "," + r * 0.8 + " 0 1 1 -" + r + "," + r * 0.5, fill: "none", stroke: "#fff", "stroke-width": 4, opacity: 0.85 }); });
    ridge(g, W, H, H - 70, 30, L.back, rnd); ridge(g, W, H, H - 34, 22, L.front, rnd);
    across(W, 56, rnd, function (x) { var y = H - 12 - rnd() * 14, c = ["#ff5f5f", "#5fb8ff", "#ffd23f"][Math.floor(rnd() * 3)]; el(g, "path", { d: "M" + (x - 10) + "," + y + " A10,12 0 0 1 " + (x + 10) + "," + y + " Z", fill: c }); });
  }
  function crystals(g, W, H, rnd, L) {
    across(W, 62, rnd, function (x) { var h = 30 + rnd() * 90; poly(g, [[x - 22, 0], [x + 22, 0], [x + rnd() * 10 - 5, h]], L.front); });
    scatter(g, W, 40, H - 60, 28, rnd, function (x, y, s) { dot(g, x, y, 1.5 + s * 2, "#c9f6ff", 0.8); });
    ridge(g, W, H, H - 100, 60, L.back, rnd);
    across(W, 74, rnd, function (x) { var b = H - 26 - rnd() * 30, c = ["#6fe8ff", "#c98bff", "#7dffb8"][Math.floor(rnd() * 3)]; [[-18, 46, -12], [0, 90, 2], [18, 58, 14]].forEach(function (p) { var h = p[1] * (0.6 + rnd() * 0.8); poly(g, [[x + p[0] - 10, b], [x + p[0] + p[2] - 9, b - h * 0.8], [x + p[0] + p[2], b - h], [x + p[0] + p[2] + 9, b - h * 0.8], [x + p[0] + 10, b]], c, 0.92); poly(g, [[x + p[0], b], [x + p[0] + p[2], b - h], [x + p[0] + p[2] + 9, b - h * 0.8], [x + p[0] + 10, b]], "#fff", 0.25); }); dot(g, x, b - 20, 34, c, 0.18); });
    ridge(g, W, H, H - 30, 20, L.front, rnd);
  }
  function islands(g, W, H, rnd, L) {
    cloudAt(g, W * 0.1, H * 0.5, 1.1); cloudAt(g, W * 0.9, H * 0.28, 0.8); cloudAt(g, W * 0.55, H * 0.14, 0.7);
    across(W, 170, rnd, function (x) { var y = H * 0.3 + rnd() * H * 0.4, w = 50 + rnd() * 40; poly(g, [[x - w, y], [x + w, y], [x + w * 0.45, y + w * 0.55], [x + w * 0.05, y + w * 1.05], [x - w * 0.5, y + w * 0.5]], "#8a6a4a"); el(g, "ellipse", { cx: x, cy: y, rx: w, ry: 12, fill: "#7cc24a" }); round(g, x - w * 0.35, y - 4, 18, 15, ["#3f8f35", "#4ea63f"]); box(g, x + w * 0.3, y - 34, 22, 30, "#f3e6c8"); poly(g, [[x + w * 0.3 - 5, y - 34], [x + w * 0.3 + 11, y - 52], [x + w * 0.3 + 27, y - 34]], "#d0402f"); box(g, x + w * 0.62, y + 6, 5, 30 + rnd() * 30, "#bfeaff", 3); });
    var bx = W * 0.34, by = H - 110; el(g, "ellipse", { cx: bx, cy: by - 34, rx: 28, ry: 33, fill: "#ff6b4a" }); el(g, "ellipse", { cx: bx, cy: by - 34, rx: 10, ry: 33, fill: "#ffd23f" }); box(g, bx - 9, by + 12, 18, 13, "#8a5a2c", 3); el(g, "path", { d: "M" + (bx - 16) + "," + (by - 8) + " L" + (bx - 7) + "," + (by + 12) + " M" + (bx + 16) + "," + (by - 8) + " L" + (bx + 7) + "," + (by + 12), stroke: "#4a3524", "stroke-width": 2 });
    across(W, 70, rnd, function (x) { cloudAt(g, x, H - 12 - rnd() * 16, 1 + rnd() * 0.5); });
  }
  function moonbase(g, W, H, rnd, L) {
    stars(g, W, H * 0.85, 80, rnd);
    var ex = W * 0.22, ey = H * 0.24; dot(g, ex, ey, 34, "#4a90e0"); dot(g, ex - 10, ey - 8, 12, "#5fc26a"); dot(g, ex + 14, ey + 10, 9, "#5fc26a"); dot(g, ex + 8, ey - 18, 6, "#fff", 0.8);
    ridge(g, W, H, H - 90, 36, L.back, rnd);
    [[0.52, 38], [0.7, 26]].forEach(function (p) { var x = W * p[0], b = H - 66, r = p[1]; el(g, "path", { d: "M" + (x - r) + "," + b + " A" + r + "," + r + " 0 0 1 " + (x + r) + "," + b + " Z", fill: "#bfeaff", opacity: 0.85, stroke: "#eef1ff", "stroke-width": 3 }); box(g, x - r - 4, b - 3, r * 2 + 8, 8, "#8f93a8", 3); });
    var ax = W * 0.88, ab = H - 62; box(g, ax - 2, ab - 74, 4, 74, "#c9ccd8"); el(g, "path", { d: "M" + (ax - 20) + "," + (ab - 84) + " Q" + ax + "," + (ab - 56) + " " + (ax + 20) + "," + (ab - 84) + " Z", fill: "#e8eaf4" });
    ridge(g, W, H, H - 44, 22, L.front, rnd);
    across(W, 64, rnd, function (x) { var y = H - 12 - rnd() * 24, r = 7 + rnd() * 14; el(g, "ellipse", { cx: x, cy: y, rx: r, ry: r * 0.35, fill: "#6f7388" }); });
  }
  function alien(g, W, H, rnd, L) {
    stars(g, W, H * 0.6, 45, rnd);
    dot(g, W * 0.72, H * 0.2, 40, "#ff9adf"); dot(g, W * 0.6, H * 0.34, 16, "#9affd0");
    ridge(g, W, H, H - 130, 76, L.back, rnd);
    across(W, 88, rnd, function (x) { var b = H - 40 - rnd() * 36, h = 60 + rnd() * 90; el(g, "path", { d: "M" + x + "," + b + " q-26," + -h * 0.4 + " 0," + -h * 0.6 + " q22," + -h * 0.2 + " 4," + -h * 0.4, fill: "none", stroke: "#38d6a8", "stroke-width": 7, "stroke-linecap": "round" }); dot(g, x + 4, b - h, 10 + rnd() * 8, rnd() > 0.5 ? "#ffe45c" : "#ff6bd0"); });
    ridge(g, W, H, H - 34, 22, L.front, rnd);
    var ux = W * 0.28, uy = H * 0.52; poly(g, [[ux - 14, uy], [ux + 14, uy], [ux + 40, uy + 90], [ux - 40, uy + 90]], "#fff7a8", 0.28); el(g, "ellipse", { cx: ux, cy: uy - 8, rx: 16, ry: 14, fill: "#bfeaff" }); el(g, "ellipse", { cx: ux, cy: uy, rx: 40, ry: 12, fill: "#c9ccd8" }); [-22, 0, 22].forEach(function (d) { dot(g, ux + d, uy + 3, 3.4, "#ff6b4a"); });
  }
  function meadow(g, W, H, rnd, L) {
    dot(g, W * 0.82, H * 0.2, 34, "#fff2a6"); dot(g, W * 0.82, H * 0.2, 46, "#fff2a6", 0.35);
    cloudAt(g, W * 0.18, H * 0.3, 0.9); cloudAt(g, W * 0.7, H * 0.52, 0.7);
    ridge(g, W, H, H - 120, 60, L.back, rnd);
    across(W, 110, rnd, function (x) { var y = H - 105 - rnd() * 25; box(g, x - 4, y - 26, 8, 30, "#7a4f2a"); dot(g, x, y - 38, 20, "#3f8f35"); dot(g, x - 12, y - 28, 13, "#4ea63f"); dot(g, x + 12, y - 28, 13, "#4ea63f"); });
    ridge(g, W, H, H - 62, 40, L.front, rnd);
    scatter(g, W, H - 52, H - 8, 30, rnd, function (x, y, s) { dot(g, x, y, 4, ["#fff", "#ffd23f", "#ff7aa2"][Math.floor(s * 3)]); dot(g, x, y, 1.6, "#a8641a"); });
    for (var x = W * 0.04; x < W * 0.34; x += 22) box(g, x, H - 74, 6, 28, "#d9a262", 2);
    box(g, W * 0.04, H - 66, W * 0.3, 5, "#c98a46");
  }
  function forest(g, W, H, rnd, L) {
    cloudAt(g, W * 0.66, H * 0.18, 0.8);
    ridge(g, W, H, H - 190, 70, "#5fae7c", rnd);
    across(W, 46, rnd, function (x) { pine(g, x, H - 140 - rnd() * 30, 70 + rnd() * 40, "#3f8f5c"); });
    ridge(g, W, H, H - 105, 40, L.back, rnd);
    across(W, 58, rnd, function (x) { pine(g, x, H - 50 - rnd() * 30, 90 + rnd() * 50, "#2c7048"); });
    ridge(g, W, H, H - 42, 26, L.front, rnd);
    across(W, 120, rnd, function (x) { var y = H - 16 - rnd() * 14; box(g, x - 3, y - 10, 6, 12, "#fff1d2", 2); el(g, "path", { d: "M" + (x - 13) + "," + (y - 8) + " Q" + x + "," + (y - 30) + " " + (x + 13) + "," + (y - 8) + " Z", fill: "#e5483b" }); dot(g, x - 4, y - 14, 2, "#fff"); dot(g, x + 5, y - 12, 1.6, "#fff"); });
  }
  function beach(g, W, H, rnd, L) {
    dot(g, W * 0.2, H * 0.22, 36, "#fff0a0");
    cloudAt(g, W * 0.72, H * 0.26, 0.9);
    box(g, 0, H - 175, W, 175, L.back);
    for (var row = 0; row < 4; row++) across(W, 70, rnd, function (x) { var y = H - 160 + row * 24; el(g, "path", { d: "M" + x + "," + y + " q10,-8 20,0 t20,0", fill: "none", stroke: "#bff1ff", "stroke-width": 3, "stroke-linecap": "round" }); });
    var bx = W * 0.68, by = H - 150; poly(g, [[bx - 34, by], [bx + 34, by], [bx + 22, by + 14], [bx - 22, by + 14]], "#a8532b"); poly(g, [[bx, by - 52], [bx, by - 4], [bx + 30, by - 4]], "#fff"); poly(g, [[bx - 3, by - 44], [bx - 3, by - 4], [bx - 24, by - 4]], "#ff6b4a");
    ridge(g, W, H, H - 56, 26, L.front, rnd);
    [W * 0.12, W * 0.9].forEach(function (x, i) {
      var top = H - 150, lean = i ? -22 : 22;
      el(g, "path", { d: "M" + x + "," + (H - 40) + " Q" + (x + lean * 0.2) + "," + (H - 100) + " " + (x + lean) + "," + top, fill: "none", stroke: "#8a5a2c", "stroke-width": 10, "stroke-linecap": "round" });
      [[-48, 8], [-34, -22], [4, -34], [40, -16], [48, 14]].forEach(function (p) { el(g, "path", { d: "M" + (x + lean) + "," + top + " Q" + (x + lean + p[0] * 0.5) + "," + (top + p[1] - 18) + " " + (x + lean + p[0]) + "," + (top + p[1]) + " Q" + (x + lean + p[0] * 0.5) + "," + (top + p[1] * 0.4) + " " + (x + lean) + "," + top + " Z", fill: "#2f9b46" }); });
      dot(g, x + lean - 5, top + 7, 6, "#7a4b22"); dot(g, x + lean + 7, top + 6, 6, "#7a4b22");
    });
    scatter(g, W, H - 36, H - 8, 14, rnd, function (x, y) { dot(g, x, y, 3, "#ff9d7a"); });
  }
  function desert(g, W, H, rnd, L) {
    dot(g, W * 0.75, H * 0.24, 44, "#fff3b0"); dot(g, W * 0.75, H * 0.24, 62, "#fff3b0", 0.35);
    [[0.26, 150, 110], [0.46, 100, 74]].forEach(function (p) { var x = W * p[0], base = H - 100; poly(g, [[x - p[1] / 1.4, base], [x, base - p[2]], [x + p[1] / 1.4, base]], "#d99a45"); poly(g, [[x, base - p[2]], [x + p[1] / 1.4, base], [x + 8, base]], "#b87a30"); });
    ridge(g, W, H, H - 100, 44, L.back, rnd);
    ridge(g, W, H, H - 50, 34, L.front, rnd);
    across(W, 130, rnd, function (x) {
      var base = H - 36 - rnd() * 30, h = 46 + rnd() * 30, c = "#3f7f45";
      box(g, x - 6, base - h, 12, h, c, 6); box(g, x - 22, base - h * 0.72, 10, h * 0.32, c, 5); box(g, x - 22, base - h * 0.48, 22, 9, c, 4); box(g, x + 12, base - h * 0.86, 10, h * 0.34, c, 5); box(g, x, base - h * 0.6, 22, 9, c, 4);
    });
  }
  function canyon(g, W, H, rnd, L) {
    dot(g, W * 0.5, H - 200, 70, "#ffe08a", 0.9); dot(g, W * 0.5, H - 200, 96, "#ffe08a", 0.3);
    scatter(g, W, H * 0.12, H * 0.4, 7, rnd, function (x, y) { el(g, "path", { d: "M" + x + "," + y + " q7,-7 14,0 q7,-7 14,0", fill: "none", stroke: "#5a2430", "stroke-width": 2.5, "stroke-linecap": "round" }); });
    across(W, 150, rnd, function (x) { var h = 100 + rnd() * 80, w = 60 + rnd() * 60, base = H - 80; poly(g, [[x - w * 0.7, base], [x - w * 0.5, base - h], [x + w * 0.5, base - h], [x + w * 0.7, base]], L.back); for (var s = 1; s < 4; s++) box(g, x - w * 0.52, base - h + s * h * 0.22, w * 1.04, 5, "#d4714a"); });
    ridge(g, W, H, H - 68, 30, "#9a3d32", rnd);
    ridge(g, W, H, H - 34, 22, L.front, rnd);
  }
  function snow(g, W, H, rnd, L) {
    across(W, 140, rnd, function (x) { var h = 150 + rnd() * 100, base = H - 80; poly(g, [[x - h * 0.7, base], [x, base - h], [x + h * 0.7, base]], "#6f93bd"); poly(g, [[x - h * 0.2, base - h * 0.72], [x, base - h], [x + h * 0.2, base - h * 0.72], [x + h * 0.07, base - h * 0.76], [x - h * 0.03, base - h * 0.68]], "#fff"); });
    ridge(g, W, H, H - 96, 34, L.back, rnd);
    across(W, 76, rnd, function (x) { pine(g, x, H - 48 - rnd() * 24, 48 + rnd() * 30, "#2f6a63", true); });
    ridge(g, W, H, H - 46, 26, L.front, rnd);
    var sx = W * 0.78, sy = H - 24; dot(g, sx, sy - 14, 18, "#fff"); dot(g, sx, sy - 40, 12, "#fff"); dot(g, sx - 4, sy - 43, 1.8, "#222"); dot(g, sx + 4, sy - 43, 1.8, "#222"); poly(g, [[sx, sy - 39], [sx + 14, sy - 36], [sx, sy - 35]], "#ff8a2a"); box(g, sx - 10, sy - 62, 20, 12, "#33374a");
    scatter(g, W, 0, H - 60, 60, rnd, function (x, y, s) { dot(g, x, y, 1 + s * 2.2, "#fff", 0.9); });
  }
  function volcano(g, W, H, rnd, L) {
    var x = W * 0.52, base = H - 70, h = 230;
    [[-26, 20, 0.35], [10, -26, 0.28], [-6, -62, 0.2]].forEach(function (p) { dot(g, x + p[0], base - h + p[1] - 40, 34, "#5b4450", p[2] + 0.25); });
    poly(g, [[x - 220, base], [x - 34, base - h], [x + 34, base - h], [x + 220, base]], L.back);
    el(g, "path", { d: "M" + (x - 34) + "," + (base - h) + " L" + (x + 34) + "," + (base - h) + " L" + (x + 18) + "," + (base - h + 50) + " L" + (x + 30) + "," + (base - h + 130) + " L" + (x + 6) + "," + (base - h + 70) + " L" + (x - 12) + "," + (base - h + 150) + " L" + (x - 18) + "," + (base - h + 44) + " Z", fill: "#ff7a1f" });
    dot(g, x, base - h, 24, "#ffb02e", 0.6);
    ridge(g, W, H, H - 74, 46, "#351a24", rnd);
    box(g, 0, H - 34, W, 34, "#ff6a1a");
    ridge(g, W, H, H - 36, 20, L.front, rnd);
    across(W, 80, rnd, function (px) { el(g, "ellipse", { cx: px, cy: H - 12, rx: 26, ry: 5, fill: "#ff9a2a" }); });
    scatter(g, W, H * 0.1, H - 90, 40, rnd, function (px, py, s) { dot(g, px, py, 1 + s * 2.4, s > 0.5 ? "#ffb347" : "#ff6a2a", 0.85); });
  }
  function city(g, W, H, rnd, L) {
    stars(g, W, H * 0.7, 60, rnd);
    dot(g, W * 0.8, H * 0.18, 30, "#f5f0c8"); dot(g, W * 0.8 + 12, H * 0.18 - 8, 26, L.high);
    [[H - 90, L.back, 150], [H - 30, L.front, 110]].forEach(function (row) {
      for (var x = 0; x < W;) {
        var w = 34 + rnd() * 34, h = 50 + rnd() * row[2];
        box(g, x, row[0] - h, w, h + H, row[1]);
        for (var wy = row[0] - h + 10; wy < row[0] - 8; wy += 17) for (var wx = x + 7; wx < x + w - 9; wx += 13) if (rnd() > 0.55) box(g, wx, wy, 6, 8, "#ffd86b", 1);
        x += w + 3;
      }
    });
  }
  function aurora(g, W, H, rnd, L) {
    stars(g, W, H * 0.8, 55, rnd);
    [["#4dffb0", 0.16, 0.4], ["#5fd8ff", 0.32, 0.3], ["#c08bff", 0.48, 0.24]].forEach(function (b) {
      var y = H * b[1];
      el(g, "path", { d: "M0," + y + " C" + W * 0.25 + "," + (y - 70) + " " + W * 0.5 + "," + (y + 80) + " " + W * 0.75 + "," + y + " S" + W + "," + (y - 40) + " " + W + "," + (y - 20) + " L" + W + "," + (y + 50) + " C" + W * 0.7 + "," + (y + 100) + " " + W * 0.3 + "," + y + " 0," + (y + 74) + " Z", fill: b[0], opacity: b[2] });
    });
    across(W, 130, rnd, function (x) { var h = 80 + rnd() * 90, base = H - 60; poly(g, [[x - h * 0.6, base], [x, base - h], [x + h * 0.6, base]], L.back); poly(g, [[x - h * 0.18, base - h * 0.7], [x, base - h], [x + h * 0.18, base - h * 0.7]], "#d8f6ff"); });
    ridge(g, W, H, H - 50, 30, L.front, rnd);
    var ix = W * 0.2, iy = H - 26; el(g, "path", { d: "M" + (ix - 30) + "," + iy + " A30,28 0 0 1 " + (ix + 30) + "," + iy + " Z", fill: "#f7fdff", stroke: "#8fc3d8", "stroke-width": 2 }); el(g, "path", { d: "M" + (ix - 9) + "," + iy + " A9,12 0 0 1 " + (ix + 9) + "," + iy + " Z", fill: "#24506a" });
  }
  function space(g, W, H, rnd, L) {
    stars(g, W, H, 110, rnd);
    var px = W * 0.76, py = H * 0.3; dot(g, px, py, 42, "#e8a25a"); el(g, "ellipse", { cx: px, cy: py, rx: 74, ry: 15, fill: "none", stroke: "#f5d9a0", "stroke-width": 6, transform: "rotate(-18 " + px + " " + py + ")" });
    dot(g, W * 0.16, H * 0.55, 24, "#6fb7e8"); dot(g, W * 0.16 - 7, H * 0.55 - 5, 8, "#8fe08a"); dot(g, W * 0.4, H * 0.12, 10, "#d8d3e8");
    var rx = W * 0.24, ry = H * 0.2, r = el(g, "g", { transform: "translate(" + rx + "," + ry + ") rotate(32)" });
    el(r, "path", { d: "M0,-34 C16,-16 14,10 10,22 L-10,22 C-14,10 -16,-16 0,-34 Z", fill: "#eef1ff" }); dot(r, 0, -8, 6, "#3f7fd0"); poly(r, [[-10, 10], [-20, 28], [-9, 22]], "#ff6b4a"); poly(r, [[10, 10], [20, 28], [9, 22]], "#ff6b4a"); poly(r, [[-7, 24], [0, 44], [7, 24]], "#ffb62e");
    ridge(g, W, H, H - 40, 24, L.back, rnd);
    scatter(g, W, H - 30, H - 8, 12, rnd, function (x, y, s) { el(g, "ellipse", { cx: x, cy: y, rx: 6 + s * 12, ry: 3 + s * 4, fill: L.front, opacity: 0.8 }); });
  }

  /* One picture of a land, W by H pixels, whose sky fades at the top into `above`. A second time round a land comes back
     with its colours turned and its picture mirrored, so no two pictures on the climb are alike. */
  var made = 0;
  var landAt = function (index) { return LANDS[index % LANDS.length]; };
  var skyAt = function (index) { return landAt(index).sky; };
  function picture(index, W, H, above) {
    var L = landAt(index), round = Math.floor(index / LANDS.length), svg = document.createElementNS(NS, "svg"), id = "sky" + (++made);
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("aria-hidden", "true");
    var fade = el(el(svg, "defs", {}), "linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    el(fade, "stop", { offset: 0, "stop-color": above || L.high }); el(fade, "stop", { offset: 0.3, "stop-color": L.high }); el(fade, "stop", { offset: 1, "stop-color": L.sky });
    el(svg, "rect", { x: 0, y: 0, width: W, height: H, fill: "url(#" + id + ")" });
    var scene = el(svg, "g", round % 2 ? { transform: "translate(" + W + ",0) scale(-1,1)" } : {});
    L.art(scene, W, H, random(1000 + index * 97), L);
    if (round) scene.setAttribute("style", "filter:hue-rotate(" + (round * 70) % 360 + "deg)");
    return svg;
  }
  var landOf = function (level) { return Math.floor((level - 1) / PER_LAND); }; // level counts from 1
  var nameOf = function (index) { var round = Math.floor(index / LANDS.length); return landAt(index).name + (round ? " " + (round + 1) : ""); };

  /* --- The trail. Each land's ten levels take their own shape: [across 0..1, pixels up from the land's first level]. --- */
  var SHAPES = [
    [[0, 0], [.33, 18], [.67, 6], [1, 34], [.82, 112], [.5, 98], [.18, 120], [0, 200], [.45, 214], [.9, 196]],            // snake
    [[.05, 0], [.3, 52], [.68, 66], [.95, 122], [.7, 178], [.32, 192], [.05, 248], [.3, 304], [.68, 318], [.95, 374]],    // wave
    [[0, 0], [.33, 30], [.67, 60], [1, 90], [.67, 146], [.33, 176], [0, 206], [.33, 262], [.67, 292], [1, 322]],          // switchback
    [[.18, 0], [.56, 18], [.9, 76], [.96, 164], [.68, 236], [.3, 244], [.02, 186], [.06, 100], [.36, 130], [.64, 148]],   // spiral
    [[0, 0], [.3, 4], [.36, 84], [.64, 88], [.7, 168], [1, 176], [.9, 256], [.6, 268], [.32, 300], [.02, 308]],           // steps
    [[.5, 0], [.85, 44], [.96, 128], [.64, 160], [.34, 128], [.04, 160], [.14, 244], [.45, 262], [.74, 296], [.5, 372]]   // bends
  ];
  /* Places `count` levels on a trail `width` pixels wide. Returns positions from the top of the map and each land's span. */
  var STRETCH = 2.4;   // how many times taller each land is than the first design (screen layout only: no physics, no saved numbers)
  function layout(count, width) {
    var edge = 34, gap = 96 * STRETCH, up = 0, points = [], spans = [];
    for (var land = 0; land * PER_LAND < count; land++) {
      var shape = SHAPES[land % SHAPES.length], mirror = Math.floor(land / SHAPES.length) % 2 === 1, here = Math.min(PER_LAND, count - land * PER_LAND), high = 0;
      for (var k = 0; k < here; k++) {
        var across01 = mirror ? 1 - shape[k][0] : shape[k][0];
        points.push({ x: edge + across01 * (width - edge * 2), up: up + shape[k][1] * STRETCH });
        high = Math.max(high, shape[k][1] * STRETCH);
      }
      spans.push({ from: up - gap / 2, to: up + high + gap / 2, firstLeft: (mirror ? 1 - shape[0][0] : shape[0][0]) < 0.5 });
      up += high + gap;
    }
    var pad = 56, height = up - gap + pad * 2, y = function (u) { return height - pad - u; };
    return { height: height, points: points.map(function (p) { return { x: p.x, y: y(p.up) }; }),
      spans: spans.map(function (s) { return { top: y(s.to), bottom: y(s.from), firstLeft: s.firstLeft }; }) };
  }
  /* A smooth line through the levels (a Catmull-Rom curve written as Bezier pieces). */
  function trail(points) {
    var d = "M" + points[0].x.toFixed(1) + "," + points[0].y.toFixed(1);
    for (var i = 0; i < points.length - 1; i++) {
      var a = points[i - 1] || points[i], b = points[i], c = points[i + 1], e = points[i + 2] || c;
      d += " C" + (b.x + (c.x - a.x) / 6).toFixed(1) + "," + (b.y + (c.y - a.y) / 6).toFixed(1) + " " + (c.x - (e.x - b.x) / 6).toFixed(1) + "," + (c.y - (e.y - b.y) / 6).toFixed(1) + " " + c.x.toFixed(1) + "," + c.y.toFixed(1);
    }
    return d;
  }

  /* The map: `plan` from layout(), inside a map that starts `top` pixels down the screen. Each land covers its own span; the
     lowest reaches the bottom of the screen and the highest the top. */
  function paintMap(holder, plan, top, width) {
    holder.innerHTML = "";
    var lands = plan.spans.length, total = Math.max(top + plan.height + 48, window.innerHeight);
    for (var i = lands - 1; i >= 0; i--) {
      var from = i === lands - 1 ? 0 : top + plan.spans[i].top;
      var to = i === 0 ? total : top + plan.spans[i].bottom;
      var h = Math.ceil(to - from) + 1, part = document.createElement("div");
      part.className = "land";
      part.style.top = Math.floor(from) + "px";
      part.appendChild(picture(i, width, Math.max(h, 120), i === lands - 1 ? null : skyAt(i + 1)));
      var sign = document.createElement("span");
      sign.className = "land-sign";
      sign.textContent = nameOf(i);
      sign.style.top = h - 34 + "px";                          // at the foot of its land, on the side away from its first level
      sign.style[plan.spans[i].firstLeft ? "right" : "left"] = "10px";
      if (i > 0) part.appendChild(sign);
      holder.appendChild(part);
    }
    holder.style.height = total + "px";
  }

  /* The game and result screens: the whole window takes the land of this level (null puts the everyday sky back). */
  var current = null, shown = "";
  function backdrop(level) {
    current = level;
    var mount = document.getElementById("land-backdrop");
    if (!mount) return;
    if (level == null) { mount.hidden = true; mount.innerHTML = ""; shown = ""; return; }
    var key = landOf(level) + ":" + window.innerWidth + "x" + window.innerHeight;
    mount.hidden = false;
    if (key === shown) return;
    shown = key;
    mount.innerHTML = "";
    var art = picture(landOf(level), window.innerWidth, Math.max(window.innerHeight, 560), null);
    art.setAttribute("preserveAspectRatio", "xMidYMax slice"); // fill the window, ground at the bottom
    mount.appendChild(art);
  }
  window.addEventListener("resize", function () { if (current != null) backdrop(current); });

  /* The same land, shaped to fill a game board `W` by `H`. */
  function boardArt(holder, level, W, H) {
    var art = picture(landOf(level), W, H, null);
    art.setAttribute("preserveAspectRatio", "xMidYMax slice"); art.removeAttribute("width"); art.removeAttribute("height");
    holder.innerHTML = ""; holder.appendChild(art);
  }
  function palette(level) { var L = landAt(landOf(level)); return { index: landOf(level), sky: L.sky, high: L.high, back: L.back, front: L.front }; }

  window.Scenery = { boardArt: boardArt, palette: palette, layout: layout, trail: trail, paintMap: paintMap, backdrop: backdrop, landName: function (level) { return nameOf(landOf(level)); } };
})();

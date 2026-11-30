/* The scenery. Every six levels of the climb is a new land, from the meadow at the bottom up into space. The level map
   paints them as one tall picture behind the trail; the game and result screens take on the land of the level being played.
   Everything is drawn here with plain shapes, in real screen pixels, with a fixed random seed so a place always looks the
   same. After the last land they come round again. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg", PER_LAND = 6;
  var LANDS = [
    { name: "Sunny Meadow", sky: "#bdeaff", high: "#8fd3f7", back: "#7cc24a", front: "#4f8a28", art: meadow },
    { name: "Pine Forest", sky: "#c9efe0", high: "#86cdc0", back: "#3f8f5c", front: "#245c3c", art: forest },
    { name: "Palm Beach", sky: "#bff4ff", high: "#5cc8ee", back: "#2f9fd0", front: "#f2d894", art: beach },
    { name: "Golden Desert", sky: "#ffeebb", high: "#ffd27a", back: "#e9b35c", front: "#c98a36", art: desert },
    { name: "Sunset Canyon", sky: "#ffc58a", high: "#f0788a", back: "#b8503c", front: "#7e2f2c", art: canyon },
    { name: "Snowy Peaks", sky: "#e8f4ff", high: "#9cc3ea", back: "#b9d4ee", front: "#f4faff", art: snow },
    { name: "Lava Mountain", sky: "#8c3b3b", high: "#3d2038", back: "#4a2530", front: "#241218", art: volcano },
    { name: "City Night", sky: "#3b4a86", high: "#1b2150", back: "#242a55", front: "#12152f", art: city },
    { name: "Northern Lights", sky: "#143a52", high: "#0a1c36", back: "#1d4a66", front: "#cfe9f2", art: aurora },
    { name: "Deep Space", sky: "#14133a", high: "#05040f", back: "#2a2360", front: "#6a5aa8", art: space }
  ];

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

  /* One picture of a land, W by H pixels, whose sky fades at the top into `above`. */
  var made = 0;
  function picture(index, W, H, above) {
    var L = LANDS[index % LANDS.length], svg = document.createElementNS(NS, "svg"), id = "sky" + (++made);
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("aria-hidden", "true");
    var fade = el(el(svg, "defs", {}), "linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    el(fade, "stop", { offset: 0, "stop-color": above || L.high }); el(fade, "stop", { offset: 0.35, "stop-color": L.high }); el(fade, "stop", { offset: 1, "stop-color": L.sky });
    el(svg, "rect", { x: 0, y: 0, width: W, height: H, fill: "url(#" + id + ")" });
    L.art(svg, W, H, random(1000 + (index % LANDS.length) * 97), L);
    return svg;
  }
  var landOf = function (level) { return Math.floor((level - 1) / PER_LAND); }; // level counts from 1

  /* The map: `levels` levels, level n's circle at y = height - pad - (n-1) * rowH inside a map that starts `top` pixels
     down the screen. Each land covers its own six rows; the lowest reaches the bottom of the screen and the highest the top. */
  function paintMap(holder, levels, height, pad, rowH, top, width) {
    holder.innerHTML = "";
    var lands = landOf(levels) + 1, total = Math.max(top + height + 48, window.innerHeight);
    for (var i = lands - 1; i >= 0; i--) {
      var from = i === lands - 1 ? 0 : top + height - pad - ((i + 1) * PER_LAND - 0.5) * rowH;
      var to = i === 0 ? total : top + height - pad - (i * PER_LAND - 0.5) * rowH;
      var h = Math.ceil(to - from) + 1, part = document.createElement("div");
      part.className = "land";
      part.style.top = Math.floor(from) + "px";
      part.appendChild(picture(i, width, Math.max(h, 120), i === lands - 1 ? null : LANDS[(i + 1) % LANDS.length].sky));
      var first = i * PER_LAND + 1, sign = document.createElement("span");
      sign.className = "land-sign";
      sign.textContent = LANDS[i % LANDS.length].name;
      sign.style.top = h - 38 + "px";                          // inside its own land, on the side away from its first level
      sign.style[(first - 1) % 4 < 2 ? "right" : "left"] = "10px";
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
    var key = landOf(level) % LANDS.length + ":" + window.innerWidth + "x" + window.innerHeight;
    mount.hidden = false;
    if (key === shown) return;
    shown = key;
    mount.innerHTML = "";
    var art = picture(landOf(level), window.innerWidth, Math.max(window.innerHeight, 560), null);
    art.setAttribute("preserveAspectRatio", "xMidYMax slice"); // fill the window, ground at the bottom
    mount.appendChild(art);
  }
  window.addEventListener("resize", function () { if (current != null) backdrop(current); });

  window.Scenery = { paintMap: paintMap, backdrop: backdrop, landName: function (level) { return LANDS[landOf(level) % LANDS.length].name; } };
})();

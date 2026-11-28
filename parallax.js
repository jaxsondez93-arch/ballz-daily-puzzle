/* The sky background: generated clouds that drift continuously (CSS animation, always on, any device), plus a
   gentle bounded parallax on pointer movement (desktop only, decorative extra depth). Built here instead of
   hand-typed as a wall of SVG so adding more clouds, or more puffs per cloud, is one line, not a page of markup. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function el(name, attrs) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  // One fluffy cloud: a soft blue-grey underside (peeks out below the white, giving it a lit-from-above shape),
  // then several overlapping white puffs of varied size so the silhouette is a real cumulus outline, not a blob.
  function cloud(cx, cy, scale, puffs) {
    var g = el("g", { transform: "translate(" + cx + "," + cy + ") scale(" + scale + ")" });
    g.appendChild(el("ellipse", { class: "cloud-shadow", cx: 0, cy: 10, rx: 46, ry: 13 }));
    g.appendChild(el("ellipse", { fill: "#fff", cx: 0, cy: 6, rx: 50, ry: 15 }));
    puffs.forEach(function (p) { g.appendChild(el("circle", { fill: "#fff", cx: p[0], cy: p[1], r: p[2] })); });
    return g;
  }

  var NEAR_CLOUDS = [
    { x: 55, y: 52, s: 1, puffs: [[-30, 4, 15], [-12, -10, 20], [10, -14, 23], [32, -4, 18], [48, 6, 13]] },
    { x: 300, y: 78, s: 0.8, puffs: [[-24, 6, 12], [-8, -8, 17], [14, -10, 18], [30, 2, 13]] },
  ];
  var FAR_CLOUDS = [
    { x: 190, y: 50, s: 0.6, puffs: [[-18, 4, 11], [-4, -7, 14], [14, -4, 12], [26, 4, 9]] },
    { x: 18, y: 86, s: 0.44, puffs: [[-10, 3, 8], [4, -5, 10], [14, 2, 7]] },
    { x: 358, y: 34, s: 0.42, puffs: [[-9, 3, 7], [4, -4, 9], [13, 2, 6]] },
  ];

  function buildLayer(svgId, clouds, opacity) {
    var svg = document.getElementById(svgId);
    if (!svg) return;
    var drift = el("g", { class: "cloud-drift " + (svgId === "cloud-layer-near" ? "fast" : "slow"), opacity: opacity });
    [0, 400].forEach(function (offset) { // the tile drawn twice, 400 units apart, is what makes the loop seamless
      clouds.forEach(function (c) { drift.appendChild(cloud(c.x + offset, c.y, c.s, c.puffs)); });
    });
    svg.appendChild(drift);
  }
  buildLayer("cloud-layer-near", NEAR_CLOUDS, "0.92");
  buildLayer("cloud-layer-far", FAR_CLOUDS, "0.72");

  // Depth parallax on pointer movement, not scroll: the sky is fixed to the viewport already (it must never
  // scroll away on a tall page), so coupling its own layers to scroll distance just pushes them steadily further
  // off than the viewport the longer a page is, with nothing to reset that drift. Pointer position is inherently
  // bounded (it can only ever be somewhere on screen), so nearer layers (the larger pixel budgets set per-layer
  // in the HTML) drift a little more than distant ones with no risk of ever running away.
  // Only the clouds drift sideways with the pointer -- never the ground. The ground layers are stretched
  // edge-to-edge (left:0; right:0) with nothing behind them to show, so a transform on them opens a real gap at
  // whichever edge they move away from (confirmed: this is exactly what was cutting the ground off on one
  // side). Clouds sit in open sky, so the same shift there is invisible as anything but motion.
  var layers = [document.getElementById("cloud-layer-near"), document.getElementById("cloud-layer-far")].filter(Boolean);
  if (!layers.length) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return; // touch devices: leave the background still

  function active() {
    var s = document.getElementById("screen-splash"), h = document.getElementById("screen-home");
    return (s && s.classList.contains("active")) || (h && h.classList.contains("active"));
  }
  function reset() { layers.forEach(function (lyr) { lyr.style.transform = ""; }); }

  document.addEventListener("pointermove", function (e) {
    if (!active()) { reset(); return; }
    var nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5; // -0.5..0.5
    layers.forEach(function (lyr) {
      var budget = parseFloat(lyr.dataset.depth) || 0;
      lyr.style.transform = "translate(" + (nx * budget) + "px, " + (ny * budget * 0.5) + "px)";
    });
  }, { passive: true });
  window.addEventListener("hashchange", function () { if (!active()) reset(); });
})();

/* Depth parallax on pointer movement, not scroll: the sky is fixed to the viewport already (it must never
   scroll away on a tall page), so coupling its own layers to scroll distance just pushes them steadily further
   off than the viewport the longer a page is, with nothing to reset that drift. Pointer position is inherently
   bounded (it can only ever be somewhere on screen), so nearer layers (the larger pixel budgets set per-layer
   in the HTML) drift a little more than distant ones with no risk of ever running away.
   Only active on the splash and menu screens, where it is pure decoration behind a few big words. Anywhere a
   visitor is reading small detail against the sky -- the level map's stars especially -- a moving backdrop
   behind them makes that harder to read for no benefit, so the sky holds still there instead. */
(function () {
  "use strict";
  var layers = Array.prototype.slice.call(document.querySelectorAll(".parallax .layer"));
  if (!layers.length) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return; // touch devices: leave the background still

  function active() {
    var s = document.getElementById("screen-splash"), h = document.getElementById("screen-home");
    return (s && s.classList.contains("active")) || (h && h.classList.contains("active"));
  }
  function reset() { layers.forEach(function (el) { el.style.transform = ""; }); }

  document.addEventListener("pointermove", function (e) {
    if (!active()) { reset(); return; }
    var nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5; // -0.5..0.5
    layers.forEach(function (el) {
      var budget = parseFloat(el.dataset.depth) || 0;
      el.style.transform = "translate(" + (nx * budget) + "px, " + (ny * budget * 0.5) + "px)";
    });
  }, { passive: true });
  window.addEventListener("hashchange", function () { if (!active()) reset(); });
})();

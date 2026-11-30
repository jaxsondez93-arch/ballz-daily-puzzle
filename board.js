/* Outshoot's own game screen: the board, the aiming, the flight and the sounds, all drawn and made here.
   The shot itself is worked out by physics/sim.js, the very code the level solver uses, so a shot on this screen does exactly
   what the same shot did when the level was counted. This file only draws what that code reports. Positions are in the
   board's own 720 x 1280 units; an aim is the point let go of, in the 480 x 853 view, as the solver's shots are written. */
(function () {
  "use strict";
  var LAUNCH = { x: 360, y: 90 }, STEPS_PER_SECOND = 60;
  /* Each land has its own set of target colours; the balls take turns through six colours, starting somewhere new in each land. */
  var TARGET_SETS = [
    [["#ffe17a", "#f0a420"], ["#ffa08a", "#e5503a"], ["#8ee8d8", "#1f9f94"], ["#d3b0ff", "#7a4fd0"], ["#9fd0ff", "#2f6fd0"]],
    [["#ff9ec4", "#e0407f"], ["#ffd06a", "#e07a18"], ["#a8e66a", "#4f9a22"], ["#9fd0ff", "#2f6fd0"], ["#d3b0ff", "#7a4fd0"]],
    [["#8ee8d8", "#1f9f94"], ["#c9a6ff", "#6a3fc4"], ["#ff9ec4", "#d43c78"], ["#ffe17a", "#e89a12"], ["#ffa08a", "#d8412c"]],
    [["#fff1d2", "#d9a24e"], ["#9fe0ff", "#2284c4"], ["#ffb08a", "#d95a2a"], ["#c4f08a", "#5a9c26"], ["#e8b0ff", "#9a4ac4"]]
  ];
  var BALLS = [["#ffd27a", "#ff6b4a", "#7a2a18"], ["#a8f4ff", "#1fa8d8", "#0b4a66"], ["#e6b8ff", "#9a4fe0", "#3f1a66"],
    ["#d8ff9a", "#5cbf2a", "#235c10"], ["#ffc2e0", "#ff4fa0", "#70143f"], ["#fff2a0", "#f2b705", "#6b4a00"]];
  var theme = { index: 0, front: "#7a4518", back: "#d98a3d" };
  function ballColour(id) { return BALLS[(theme.index + (id || 1) - 1) % BALLS.length]; }
  var canvas, ctx, sim, E, level = null, view = "idle", aim = null, run = null, sparks = [], done = null, frameAsked = false, speed = 1, last = 0, clock = 0;

  /* ---------- sound: a few tones made on the spot ---------- */
  var audio = null, muted = false;
  try { muted = localStorage.getItem("outshoot-muted") === "1"; } catch (e) { /* private window: sound stays on */ }
  function wake() { if (!audio && window.AudioContext) audio = new AudioContext(); if (audio && audio.state === "suspended") audio.resume(); }
  function tone(from, to, long, loud, shape, later) {
    if (muted || !audio) return;
    var t = audio.currentTime + (later || 0), o = audio.createOscillator(), g = audio.createGain();
    o.type = shape || "sine"; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + long);
  }
  var sounds = {
    launch: function () { tone(220, 660, 0.18, 0.12, "triangle"); },
    hit: function (n) { tone(520 + n * 40, 380 + n * 30, 0.09, 0.09, "triangle"); },
    smash: function () { tone(700, 90, 0.22, 0.12, "square"); tone(1400, 500, 0.12, 0.05); },
    pickup: function () { [660, 880, 1320].forEach(function (f, i) { tone(f, f * 1.01, 0.14, 0.09, "sine", i * 0.07); }); }
  };

  /* ---------- drawing ---------- */
  function path(points, x, y, grow) {
    ctx.beginPath();
    points.forEach(function (p, i) { ctx[i ? "lineTo" : "moveTo"](x + p[0] * grow, y + p[1] * grow); });
    ctx.closePath();
  }
  function target(x, y, hp, alpha) {
    var shape = E.block_vertices.map(function (v) { return [v[0] / E.ws, v[1] / E.ws]; }), set = TARGET_SETS[theme.index % TARGET_SETS.length], c = set[Math.max(0, Math.min(hp, set.length) - 1)];
    var r = Math.max.apply(null, shape.map(function (p) { return Math.hypot(p[0], p[1]); }));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(0,0,0,.28)"; path(shape, x, y + 7, 1); ctx.fill();
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
    ctx.fillStyle = g; path(shape, x, y, 1); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = "#4a2a12"; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.55)"; path(shape, x, y, 0.72); ctx.stroke();
    ctx.font = '40px "Luckiest Guy", cursive'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 7; ctx.strokeStyle = "#4a2a12"; ctx.strokeText(Math.max(0, hp), x, y + 4); ctx.fillStyle = "#fff"; ctx.fillText(Math.max(0, hp), x, y + 4);
    ctx.globalAlpha = 1;
  }
  function pickup(x, y, t) {
    var size = 70, r = Math.min.apply(null, E.pk_unit.map(function (v) { return Math.hypot(v[0], v[1]) * size; })), beat = 1 + Math.sin(t * 4) * 0.06;
    ctx.fillStyle = "rgba(122,240,150,.28)"; path(E.pk_unit, x, y, size * beat); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, 7); ctx.fillStyle = "#37c86a"; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = "#0f5c2c"; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.fillRect(x - r * 0.34, y - r * 0.09, r * 0.68, r * 0.18); ctx.fillRect(x - r * 0.09, y - r * 0.34, r * 0.18, r * 0.68);
  }
  function ball(x, y, id) {
    var c = ballColour(id);
    var shape = E.ball_vertices.map(function (v) { return [v[0] / E.ws, v[1] / E.ws]; }), r = Math.max.apply(null, shape.map(function (p) { return Math.hypot(p[0], p[1]); }));
    var glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2); glow.addColorStop(0, c[1]); glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 0.55; ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 2, x, y, r); g.addColorStop(0, "#fff"); g.addColorStop(0.45, c[0]); g.addColorStop(1, c[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = c[2]; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, 7); ctx.stroke();
  }
  function cannon(angle) {
    ctx.save(); ctx.translate(LAUNCH.x, LAUNCH.y); ctx.rotate(angle);
    ctx.fillStyle = theme.back; ctx.strokeStyle = "#4a2a12"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.rect(6, -22, 62, 44); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ffcf3f"; ctx.fillRect(54, -24, 12, 48); ctx.strokeRect(54, -24, 12, 48); ctx.restore();
    ctx.beginPath(); ctx.arc(LAUNCH.x, LAUNCH.y, 34, 0, 7); ctx.fillStyle = theme.front; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = "#4a2a12"; ctx.stroke();
    ctx.beginPath(); ctx.arc(LAUNCH.x, LAUNCH.y, 13, 0, 7); ctx.fillStyle = ballColour(1)[1]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
  function words(text, y, size) {
    ctx.font = size + 'px "Luckiest Guy", cursive'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 7; ctx.strokeStyle = "rgba(20,12,6,.75)"; ctx.strokeText(text, 360, y); ctx.fillStyle = "#fff6e6"; ctx.fillText(text, 360, y);
  }
  function burst(x, y, colour, n, push) {
    for (var i = 0; i < n; i++) { var a = Math.random() * 7, v = push * (0.3 + Math.random()); sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 1, colour: colour }); }
  }

  function draw(dt) {
    var w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !level) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 1280, 0, 0);
    // see-through, over the land's own picture, with a light shade so pieces stand out on pale skies and dark ones alike
    ctx.clearRect(0, 0, 720, 1280); ctx.fillStyle = "rgba(12,16,34,.26)"; ctx.fillRect(0, 0, 720, 1280);

    var frame = run && run.frames[run.at], blocks = frame ? frame.blocks : level.start;
    blocks.forEach(function (b) { target(b[1], b[2], b[3], b[3] > 0 ? 1 : 0.35); });
    (frame ? frame.pickups : level.pickups).forEach(function (p) { pickup(p[0], p[1], clock); });
    if (run && frame) {
      for (var back = 5; back > 0; back--) { var old = run.frames[run.at - back * 2]; if (old) old.balls.forEach(function (b) { ctx.globalAlpha = 0.4 - back * 0.06; ctx.fillStyle = ballColour(b[2])[1]; ctx.beginPath(); ctx.arc(b[0], b[1], 20 - back * 2.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }); }
      frame.balls.forEach(function (b) { ball(b[0], b[1], b[2]); });
    }
    sparks = sparks.filter(function (s) { s.life -= dt * 1.8; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; if (s.life <= 0) return false; ctx.globalAlpha = s.life; ctx.fillStyle = s.colour; ctx.fillRect(s.x - 5, s.y - 5, 10, 10); ctx.globalAlpha = 1; return true; });

    var angle = Math.PI / 2;
    if (aim) angle = Math.atan2(aim[1] * 1.5 - LAUNCH.y, aim[0] * 1.5 - LAUNCH.x);
    else if (run) angle = run.angle;
    if (view === "aim" && aim && below(aim)) {
      ctx.fillStyle = "#fff"; ctx.strokeStyle = ballColour(1)[2]; ctx.lineWidth = 3;
      for (var d = 90; d <= 330; d += 30) { ctx.globalAlpha = 1 - (d - 90) / 340; ctx.beginPath(); ctx.arc(LAUNCH.x + Math.cos(angle) * d, LAUNCH.y + Math.sin(angle) * d, 8, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    cannon(angle);
    if (!run && level.balls > 1) words("x" + level.balls, 160, 34);
    if (view === "aim" && aim && !below(aim)) words("Aim below the cannon", 185, 36);
  }

  /* ---------- the flight ---------- */
  // Any direction below the cannon's height can be fired, however flat, as in the solver; letting go on the cannon itself cancels.
  function below(p) { var x = p[0] * 1.5 - LAUNCH.x, y = p[1] * 1.5 - LAUNCH.y; return y > 0.001 && Math.hypot(x, y) > 40; }
  function record(shot, pickups) {
    var frames = [], watch = function (k, balls, blocks, left) {
      var b = [], t = [];
      balls.forEach(function (x) { if (x.active) b.push([x.x / E.ws, x.y / E.ws, x.id]); });
      blocks.forEach(function (x, uid) { t.push([uid, x.bx / E.ws, x.by / E.ws, x.hp]); });
      frames.push({ balls: b, blocks: t, pickups: left.map(function (p) { return [p[0], p[1]]; }) });
    };
    var result = sim.simulate(shot.blocks, shot.aim, shot.pickups, shot.pickups.length > 0, shot.balls, 3000 + 14 * shot.balls, watch);
    return { frames: frames, result: result };
  }
  /* What a shot achieved, counted exactly as the level solver counts it. */
  function score(puzzle, result) {
    var damage = puzzle.blocks.reduce(function (sum, b, i) { return sum + Math.min(b[2], result.hits[i + 1] || 0); }, 0);
    var got = puzzle.pickups.some(function (p) { return !result.pickups_left.some(function (q) { return q[0] === p[0] && q[1] === p[1]; }); });
    return { damage: damage, gotPickup: got };
  }
  function fire(point) {
    var puzzle = level.puzzle, shot = { blocks: level.shot, aim: point, pickups: puzzle.pickups, balls: puzzle.balls };
    var made = record(shot, puzzle.pickups);
    run = { frames: made.frames, at: 0, part: 0, angle: Math.atan2(point[1] * 1.5 - LAUNCH.y, point[0] * 1.5 - LAUNCH.x), outcome: score(puzzle, made.result) };
    view = "flight"; aim = null; sounds.launch(); buttons();
    if (done.fired) done.fired(run.outcome);                    // the score is settled now: keep it even if the page is closed mid-flight
  }
  function step(frame, before) {
    var was = {};
    before.blocks.forEach(function (b) { was[b[0]] = b; });
    frame.blocks.forEach(function (b) { var old = was[b[0]]; if (old && b[3] < old[3]) { if (b[3] <= 0) { burst(b[1], b[2], "#ffd27a", 18, 240); sounds.smash(); } else { burst(b[1], b[2], "#fff6e6", 6, 140); sounds.hit(b[3]); } } });
    if (frame.pickups.length < before.pickups.length) sounds.pickup();
  }
  function finish() {
    var outcome = run.outcome;
    run.at = run.frames.length - 1; view = "over"; buttons();
    if (done.over) done.over(outcome);
  }
  function tick(now) {
    frameAsked = false;
    var dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; clock += dt;
    if (view === "flight") {
      run.part += dt * STEPS_PER_SECOND * speed;
      while (run.part >= 1 && view === "flight") {
        run.part -= 1;
        if (run.at >= run.frames.length - 1) { var settled = run; setTimeout(function () { if (run === settled && view === "flight") finish(); }, 350); run.part = 0; break; }
        run.at += 1; step(run.frames[run.at], run.frames[run.at - 1]);
      }
    }
    draw(dt);
    if (level && canvas.clientWidth) ask();
  }
  function ask() { if (!frameAsked) { frameAsked = true; requestAnimationFrame(tick); } }

  /* ---------- touch and buttons ---------- */
  function where(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * 480 / r.width, (e.clientY - r.top) * 853 / r.height]; }
  function buttons() {
    document.getElementById("board-speed").textContent = speed + "x";
    document.getElementById("board-skip").hidden = view !== "flight";
    var m = document.getElementById("board-sound"); m.textContent = muted ? "Sound off" : "Sound on"; m.setAttribute("aria-pressed", String(!muted));
  }
  function wire() {
    canvas.addEventListener("pointerdown", function (e) { if (view !== "idle") return; wake(); view = "aim"; aim = where(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
    canvas.addEventListener("pointermove", function (e) { if (view === "aim") aim = where(e); });
    canvas.addEventListener("pointerup", function (e) { if (view !== "aim") return; var p = where(e); if (below(p)) fire(p); else { view = "idle"; aim = null; } });
    canvas.addEventListener("pointercancel", function () { if (view === "aim") { view = "idle"; aim = null; } });
    document.getElementById("board-speed").addEventListener("click", function () { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; buttons(); });
    document.getElementById("board-skip").addEventListener("click", function () { if (view === "flight") finish(); });
    document.getElementById("board-sound").addEventListener("click", function () { muted = !muted; try { localStorage.setItem("outshoot-muted", muted ? "1" : "0"); } catch (e) { /* not kept */ } wake(); buttons(); });
  }

  window.Board = {
    /* Puts a level's scene { balls, blocks: [[x, y, health]], pickups } on the board, ready for one shot.
       on.fired(outcome) runs the moment the shot is let go, on.over(outcome) when the flight has been shown. */
    show: function (scene, on, number) {
      // the board wears the same land as this level's stretch of the map
      theme = window.Scenery.palette(number || 1);
      window.Scenery.boardArt(document.getElementById("board-land"), number || 1, 480, 853);
      if (!canvas) {
        canvas = document.getElementById("board"); ctx = canvas.getContext("2d");
        wire();
      }
      var puzzle = { balls: scene.balls, blocks: scene.blocks.map(function (b) { return [b[0], b[1], b[2]]; }), pickups: (scene.pickups || []).map(function (p) { return [p[0], p[1]]; }) };
      var shot = puzzle.blocks.map(function (b, i) { return [i + 1, b[0], b[1], b[2]]; });
      level = { puzzle: puzzle, balls: puzzle.balls, shot: shot, pickups: puzzle.pickups, start: shot.map(function (b) { var c = sim.centre(b[1], b[2]); return [b[0], c[0], c[1], b[3]]; }) };
      done = on || {}; view = "idle"; aim = null; run = null; sparks = []; last = 0; buttons(); ask();
    },
    load: function () {
      if (sim) return Promise.resolve();
      return fetch("physics/engine_constants.json").then(function (r) { return r.json(); }).then(function (constants) { E = constants; sim = window.NNSim.createSimulator(window.Box2D, E); });
    }
  };
})();

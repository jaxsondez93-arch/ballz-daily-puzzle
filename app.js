/* Outshoot is built as separate screens -- splash, main menu, worlds, level map, the game, and a results
   screen -- switched by a tiny hash router (#, #menu, #sections, #section-B, #level-N) instead of one long
   scrolling page holding everything at once, the same shape as a mobile game's navigation. Levels are grouped
   into "worlds" by how many balls each shot gets (1, 2 or 3), and within a world ordered easiest to hardest by
   how many of the 781 possible aims actually clear each one -- only genuinely SOLVED levels appear at all
   (clearingAims >= 1). Every level can be shot as many times as you like; what's recorded is your BEST attempt,
   not your first or your latest, so trying again can only ever help your score, and it's saved to this
   browser's localStorage, which is still there next time you open the page, closed tab or not. The game is
   plain (no ?bot=1), so every tap is the visitor's own: there is no bot here and nothing is automated except
   placing the board itself, which is also why a star only ever gets filled in by a real tap finishing on this
   page -- not an unspoofable guarantee (devtools can edit localStorage directly, same as any client-only
   data), just a true description of the one code path that writes a result. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (s) => { if ($("status").textContent !== s) $("status").textContent = s; };

  // v2: the scoring had real bugs (wrong star thresholds, a concurrency bug that could save a result against
  // the wrong level's total) -- bumping the storage key makes every old, possibly-wrong result invisible rather
  // than trying to guess which saved numbers were ever actually correct. Scores made from here on use the fixed
  // logic throughout.
  // v4: every v3 result was scored against the game's starting board instead of the puzzle's own blocks.
  function resultKey(puzzleId) { return "nn-daily-result-v4-" + puzzleId; }
  function savedResult(puzzleId) { try { const s = localStorage.getItem(resultKey(puzzleId)); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveIfBetter(puzzleId, result) {
    const prior = savedResult(puzzleId);
    if (prior && prior.damage !== null) {
      if (result.damage === null) return prior;
      if (result.damage < prior.damage) return prior;
      // An equal-damage replay that also got the pickup upgrades the saved record (the pickup is strictly a
      // bonus on top of damage, never a reason to lose a saved result over), anything else keeps the old one.
      if (result.damage === prior.damage && !(result.gotPickup && !prior.gotPickup)) return prior;
    }
    try { localStorage.setItem(resultKey(puzzleId), JSON.stringify(result)); } catch (e) { /* private window or full storage: this attempt still shows once */ }
    return result;
  }
  // Stars are thirds of the board's total health, not of the solver's own best (a board the solver can't fully
  // clear would otherwise make 3 stars unreachable): 0 below a third, 1 at a third, 2 at two-thirds, 3 only for
  // clearing the board completely (nothing left). Getting the pickup ("the extra ball") is a separate bonus,
  // shown by coloring the earned stars blue instead of gold -- it never changes how many stars are earned.
  function starsFor(result, best) {
    if (!result || result.damage === null) return 0;
    if (result.damage >= best.totalHealth) return 3;
    if (result.damage >= best.totalHealth * (2 / 3)) return 2;
    if (result.damage >= best.totalHealth * (1 / 3)) return 1;
    return 0;
  }

  // The game iframe is always 480x853 (its own native size, matching every aim coordinate on this page);
  // below that width it must be scaled down visually and for hit-testing, or the right/bottom edge of the
  // board is clipped by .stage's overflow and cannot be tapped at all. transform-origin is already 0 0 in
  // CSS; only the scale factor is set here.
  function fitStage() {
    const stage = $("stage"), game = $("game");
    if (!stage || !game) return;
    stage.style.width = "";
    const box = stage.getBoundingClientRect();
    if (!box.width) return; // the game screen is not showing
    const room = window.innerHeight - (box.top + window.scrollY) - 10; // what is left below the header and status line
    stage.style.width = Math.max(240, Math.min(box.width, Math.floor(room * 480 / 853))) + "px";
    const scale = Math.min(1, stage.clientWidth / 480);
    if ($("start-disguise").hidden) { game.style.transform = "scale(" + scale + ")"; return; }
    // While the "Tap to begin" cover is up, the game is blown up behind it around its own Play button, so a real tap
    // anywhere on the cover lands on that button (a scripted tap does not register, so it has to be the visitor's own).
    const k = scale * PLAY_ZOOM;
    game.style.transform = "translate(" + (stage.clientWidth / 2 - PLAY.x * k) + "px," + (stage.clientHeight / 2 - PLAY.y * k) + "px) scale(" + k + ")";
  }
  const PLAY = { x: 240, y: 527 }, PLAY_ZOOM = 16; // the Play button's centre in the 480x853 game; it is about 327x72
  window.addEventListener("resize", fitStage);

  let PUZZLES = null, TODAY_INDEX = 0, SELECTED_INDEX = 0;

  function pickToday(puzzles) {
    const dayNumber = Math.floor(Date.now() / 86400000); // days since the Unix epoch, same for everyone on the same UTC day
    return dayNumber % puzzles.length;
  }

  /* A "world" is every puzzle sharing a ball count, ordered easiest (most of the 781 aims clear it) to hardest --
     the same order the level map climbs. Returns [{balls, indices: [globalIndex, ...]}, ...] sorted by balls. */
  function worlds() {
    const byBalls = new Map();
    PUZZLES.forEach((p, i) => {
      const b = p.scene.balls;
      if (!byBalls.has(b)) byBalls.set(b, []);
      byBalls.get(b).push(i);
    });
    return Array.from(byBalls.keys()).sort((a, b) => a - b).map((balls) => {
      const indices = byBalls.get(balls).sort((a, b) => PUZZLES[b].best.clearingAims - PUZZLES[a].best.clearingAims);
      return { balls, indices };
    });
  }
  function worldOf(globalIndex) {
    const w = worlds().find((w) => w.indices.includes(globalIndex));
    return { balls: w.balls, indices: w.indices, localRank: w.indices.indexOf(globalIndex) + 1 };
  }

  /* --- Screens & routing --- a visitor's URL hash is the single source of truth for which screen shows:
     #            splash (tap to continue)
     #menu        main menu
     #sections    choose a world
     #section-B   the level map for world B (B = balls per shot)
     #level-N     the game, for level N (1-based, global) -- shareable and survives a reload. */
  const SCREENS = ["splash", "home", "sections", "map", "game", "result"];
  function showScreen(name) { SCREENS.forEach((s) => $("screen-" + s).classList.toggle("active", s === name)); window.scrollTo(0, 0); }

  function route() {
    if (!PUZZLES) { showScreen("splash"); return; } // still loading puzzles.json -- re-run once it resolves
    const h = location.hash;
    let m = /^#level-(\d+)$/.exec(h);
    if (m) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < PUZZLES.length) { showScreen("game"); loadPuzzle(i); return; }
    }
    m = /^#section-(\d+)$/.exec(h);
    if (m) {
      const balls = Number(m[1]);
      if (worlds().some((w) => w.balls === balls)) { showScreen("map"); renderLevelMap(balls); return; }
    }
    if (h === "#sections") { showScreen("sections"); renderSections(); return; }
    if (h === "#menu") { showScreen("home"); renderHome(); return; }
    showScreen("splash");
  }

  function renderHome() {
    const earned = PUZZLES.reduce((s, p) => s + starsFor(savedResult(p.id), p.best), 0);
    $("home-star-total").textContent = `${earned} of ${PUZZLES.length * 3} stars`;
  }

  const WORLD_NAMES = { 1: "Single Shot", 2: "Double Trouble", 3: "Triple Threat", 4: "Quad Squad" };
  function renderSections() {
    const mount = $("sections-list");
    mount.innerHTML = "";
    worlds().forEach((w, worldRank) => {
      const earned = w.indices.reduce((s, i) => s + starsFor(savedResult(PUZZLES[i].id), PUZZLES[i].best), 0);
      const total = w.indices.length * 3;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "world-card";
      card.innerHTML = `<span class="world-icon">${w.balls}</span><span class="world-body"><h3>World ${worldRank + 1}: ${WORLD_NAMES[w.balls] || w.balls + "-Ball Levels"}</h3></span><span class="world-stars">${starIcon(true)}${earned} / ${total}</span>`;
      card.addEventListener("click", () => { location.hash = "#section-" + w.balls; });
      mount.appendChild(card);
    });
  }

  // Every button is wired immediately, with no dependency on puzzles.json having loaded yet -- a slow or failed
  // fetch should never leave navigation (starting with the splash screen's own "tap to play") silently dead.
  // Anything that actually needs the puzzle list checks PUZZLES itself and no-ops with a message if it isn't
  // there yet, rather than the handler never having been attached at all.
  function whenReady(fn) { if (!PUZZLES) { say("Still loading the puzzle list — try again in a moment."); return; } fn(); }
  function wireNav() {
    $("splash-tap").addEventListener("click", () => { location.hash = "#menu"; });
    $("splash-tap").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); location.hash = "#menu"; } });
    $("home-play-today").addEventListener("click", () => whenReady(() => { location.hash = "#level-" + (TODAY_INDEX + 1); }));
    $("home-choose").addEventListener("click", () => { location.hash = "#sections"; });
    $("sections-back").addEventListener("click", () => { location.hash = "#menu"; });
    $("map-back").addEventListener("click", () => { location.hash = "#sections"; });
    $("game-back").addEventListener("click", () => whenReady(() => { location.hash = "#section-" + worldOf(SELECTED_INDEX).balls; }));
    $("result-next").addEventListener("click", () => whenReady(goToNextLevel));
    $("result-replay").addEventListener("click", () => whenReady(() => { showScreen("game"); loadPuzzle(SELECTED_INDEX); }));
    $("result-map").addEventListener("click", () => whenReady(() => { location.hash = "#section-" + worldOf(SELECTED_INDEX).balls; }));
    window.addEventListener("hashchange", route);
  }

  async function main() {
    wireNav();
    route(); // shows the splash screen at once; screens that need PUZZLES show a loading note until it arrives
    try { PUZZLES = await (await fetch("puzzles.json")).json(); }
    catch (e) { say("Could not load the puzzle list (puzzles.json): " + e.message); return; }
    TODAY_INDEX = pickToday(PUZZLES);
    route(); // re-run once the data is in, in case the visitor already navigated past the splash screen
  }

  function goToNextLevel() {
    const w = worldOf(SELECTED_INDEX);
    const nextInWorld = w.indices[w.localRank]; // localRank is 1-based, so this is the next one up
    if (nextInWorld !== undefined) { location.hash = "#level-" + (nextInWorld + 1); return; }
    location.hash = "#sections"; // reached the top of this world
  }

  // Nothing of the embedded game's own screens is ever actually seen uncovered. The opaque curtain covers two
  // windows: the raw iframe reload (nothing useful to show yet), and the gap right after Play is pressed where
  // the game draws its OWN default starting row -- and any of its own one-time tutorial hint -- before our
  // puzzle is actually injected and settled. For the one window a visitor must genuinely interact with (the
  // real Play button on the game's own title screen, which a script can't safely press for them -- a synthetic
  // click there was already confirmed unreliable), the curtain hands off to a click-through disguise instead of
  // simply lifting: the real tap still lands on the real button underneath, but what's seen is our own
  // branding and instruction, never the embedded game's.
  function curtain(show) { $("board-curtain").hidden = !show; }
  function disguise(show) { if ($("start-disguise").hidden === !show) return; $("start-disguise").hidden = !show; fitStage(); }
  // This watcher's only job is the hand-off at the Start screen -- show the disguise there, and the moment
  // layout leaves "Start" (the real tap happened), show the curtain and STOP. It must not keep running through
  // the rest of "Game": that layout value covers both "just arrived, old default board still up" and "fully
  // settled, waiting on your shot" indefinitely, and a watcher that re-asserts curtain(true) on every tick for
  // as long as layout stays "Game" can never let the curtain come back down once the real shot-watching code
  // (buildWhenReady resolving) tries to hide it -- which is exactly why loading could get stuck showing forever.
  // Hiding it for real, once the board is actually ready, is loadPuzzle's own job after that await resolves.
  function watchLayoutForCurtain(stopToken) {
    const tick = () => {
      if (stopToken.stopped) return;
      let l; try { l = NNScene.layout(); } catch (e) { l = null; }
      if (l === "Start") { curtain(false); disguise(true); say("Tap the board to begin."); setTimeout(tick, 150); return; }
      if (l === "Game") { curtain(true); disguise(false); say("Setting up the level…"); return; } // done watching; loadPuzzle takes it from here
      setTimeout(tick, 150);
    };
    tick();
  }

  // Loading a level starts an async chain (iframe reload -> wait for Play -> inject -> watch for the shot) that
  // takes real time, and nothing before this stopped it from still running if the visitor picked a different
  // level in the meantime -- two overlapping watchers against the same iframe, one of them holding a stale
  // puzzle's "before" snapshot and totals, is exactly how a shot on level B gets reported against level A's
  // numbers. ACTIVE is the one token that is ever live; everything spawned by an older loadPuzzle() call checks
  // it and quietly stops instead of touching the screen.
  let ACTIVE = null;
  async function loadPuzzle(index) {
    const mine = { stopped: false };
    if (ACTIVE) ACTIVE.stopped = true;
    ACTIVE = mine;

    SELECTED_INDEX = index;
    const data = PUZZLES[index];
    const w = worldOf(index);
    const game = $("game");
    curtain(true); disguise(false);
    const reloaded = new Promise((r) => game.addEventListener("load", r, { once: true })); // until this fires, the iframe still holds the previous level's game
    game.src = game.src; // Construct 2 only resets to its own Start/Play screen on a fresh load of the iframe itself
    $("stage").style.pointerEvents = "auto"; // a fresh attempt gets to tap again; watchForShot freezes this the instant that tap's ball appears
    fitStage();

    document.title = `Outshoot — level ${w.localRank} of ${w.indices.length}`;
    $("the-rank").textContent = `World ${w.balls} · Level ${w.localRank} of ${w.indices.length}`;
    $("best-damage").textContent = data.best.damage;
    $("best-total").textContent = data.best.totalHealth;
    $("aims-tried").textContent = data.best.clearingAims.toLocaleString() + " of " + data.best.aimsTried.toLocaleString();
    $("selected-note").textContent = index === TODAY_INDEX ? "Today's featured level." : "";
    fitStage(); // after the title is in: it can wrap onto a second line and move the board down
    if (document.fonts) document.fonts.ready.then(fitStage);

    const saved = savedResult(data.id);
    $("your-best").textContent = saved && saved.damage !== null ? saved.damage + " of " + data.best.totalHealth : "not played yet";

    try {
      const v = NNScene.validate(data.scene);                 // puzzles.json's blocks are plain [x, y, hp]; validate() assigns the ids build() needs
      if (v.errors) throw new Error(v.errors.join(" "));
      say("Loading…");
      await reloaded;
      if (mine.stopped) return;
      watchLayoutForCurtain(mine);
      await NNScene.buildWhenReady(v.scene, () => {}, () => mine.stopped); // the "tap to begin" instruction lives on the board itself (the disguise overlay), not repeated down here
      if (mine.stopped) return; // a newer loadPuzzle() call already took over while this one was waiting
      curtain(false); // the board is actually ours now -- this is the one place that's allowed to say so
      say("Tap anywhere to aim. One shot.");
      watchForShot(data, mine);
    } catch (e) {
      if (!mine.stopped) { curtain(false); say("Could not set up the board: " + e.message); }
    }
  }

  /* The blocks that exist right now, by their own id: a turn ending appends a brand new row before the player's single shot is
     done settling, so "whatever is on the board afterward" is the wrong thing to sum -- only these original ids count, same as
     NNScene.fire() tracks internally for its own damage number (it just also sends the tap itself, which a visitor does here). */
  function blocksByUid() {
    const r = document.getElementById("game").contentWindow.cr_getC2Runtime(), map = new Map();
    for (const b of r.types_by_index[11].instances) map.set(b.uid, b.instance_vars[0]);
    return map;
  }
  // Pickups (type index 22, same as scene.js's own inject()) are plain objects with no id to track individually,
  // but a level only ever has zero or one on the board, so a simple before/after count tells us it was collected.
  function pickupCount() { return document.getElementById("game").contentWindow.cr_getC2Runtime().types_by_index[22].instances.length; }

  function watchForShot(data, stopToken) {
    let seen = false;
    const before = blocksByUid();
    const pickupsBefore = (() => { try { return pickupCount(); } catch (e) { return 0; } })();
    const poll = setInterval(() => {
      if (stopToken.stopped) { clearInterval(poll); return; } // a newer level took over; this watcher's board and totals are stale
      let settled, n9, ballStart, totalBall;
      try {
        const r = document.getElementById("game").contentWindow.cr_getC2Runtime();
        n9 = r.types_by_index[9].instances.length;
        settled = NNScene.isSettled();
        const g = {}; for (const v of r.all_global_vars) g[v.name] = v.data;
        ballStart = g.ballStart; totalBall = g.TotalBall;
      } catch (e) { return; }
      // The game itself never stops taking taps -- watching for a result is not the same as blocking a second
      // one. The instant the first ball appears (the official shot has actually launched), the stage is frozen
      // to real input so a second tap mid-flight, or in the gap before settling is confirmed, can't start another
      // turn underneath the result this page is about to show. loadPuzzle() unfreezes it for the next attempt.
      if (n9 > 0 && !seen) { seen = true; $("stage").style.pointerEvents = "none"; say("Shot in progress…"); }
      // NNScene.isSettled() alone looks at the physics only, which is fine at the sped-up speed every other page
      // on this project uses it at, but at native speed (no bot, no speed-up: a real visitor's own shot) the
      // real ~0.3s gap between each of several balls launching is long enough for a poll to land in that gap and
      // look done after only the first ball. Rather than guess that away with a fixed wait, ballStart itself only
      // reaches TotalBall once every ball for the turn has actually launched (confirmed by direct inspection of
      // the running game) -- an exact signal, so the result shows the instant the real last ball lands, no sooner
      // and with no extra delay either.
      if (seen && settled && n9 === 0 && ballStart >= totalBall) {
        clearInterval(poll);
        let damage = null, gotPickup = false;
        try {
          const after = blocksByUid(); damage = 0;
          for (const [uid, hp0] of before) damage += hp0 - (after.has(uid) ? after.get(uid) : 0);
          gotPickup = pickupsBefore > pickupCount();
        } catch (e) { /* game may have moved to another screen (a block reached the line) */ }
        const result = { damage, gotPickup, at: new Date().toISOString() };
        const kept = saveIfBetter(data.id, result);
        if (!stopToken.stopped) showResultScreen(result, kept, data);
      }
    }, 400);
  }

  const STAR_PATH = "M12 2l2.9 6.26 6.9.6-5.2 4.6 1.6 6.78L12 16.9l-6.2 3.34 1.6-6.78-5.2-4.6 6.9-.6z";
  let starIconSeq = 0;
  // Blue stars mean "and you also got the pickup" -- a bonus on top of the star count itself, never a reason a
  // star count changes, so it's purely a color swap on whatever stars were already earned.
  function starIcon(filled, pending, blue) {
    const id = "g" + starIconSeq++;
    const top = !filled ? "#efe6d2" : blue ? "#8fd8ff" : "#ffe17a", bottom = !filled ? "#d8cdb8" : blue ? "#1f8fd6" : "#ffb62e";
    const stroke = !filled ? "#bfae8e" : blue ? "#0d5e92" : "#b8720f";
    return `<svg viewBox="0 0 24 24" class="${pending ? "pending" : ""}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><path fill="url(#${id})" stroke="${stroke}" stroke-width="1" d="${STAR_PATH}"/></svg>`;
  }

  function showResultScreen(result, best, data) {
    showScreen("result");
    const total = data.best.totalHealth, knownBest = data.best.damage;
    if (result.damage === null) {
      $("result-title").textContent = "Hmm...";
      $("result-stars").innerHTML = "";
      $("result-damage").textContent = "?";
      $("result-total").textContent = total;
      $("result-verdict").textContent = "Couldn't read the result. Try again.";
      $("result-best-note").hidden = true;
      return;
    }
    const stars = starsFor(result, data.best);
    $("result-title").textContent = stars === 3 ? "Perfect shot!" : stars > 0 ? "Level complete!" : "So close!";
    $("result-stars").innerHTML = [0, 1, 2].map((s) => starIcon(s < stars, s >= stars)).join("");
    $("result-damage").textContent = result.damage;
    $("result-total").textContent = total;
    const tie = result.damage === knownBest, beat = result.damage > knownBest;
    $("result-verdict").textContent = tie ? "Matches the best of 781 aims." : beat ? "Beats every one of 781 aims." : `Search's best: ${knownBest}.`;
    if (result.at === best.at) {
      $("result-best-note").hidden = true;
    } else {
      $("result-best-note").hidden = false;
      $("result-best-note").textContent = `Your best stays ${best.damage}.`;
    }
    const w = worldOf(SELECTED_INDEX);
    $("result-next").hidden = w.localRank >= w.indices.length;
  }

  /* The map shows one world's levels on a hand-placed zigzag trail, level 1 (the easiest) at the bottom and harder
     ones above it, in worlds()'s own order so a node's number is the number the game screen shows -- the
     same layout idea as a mobile game's world map. Positions are computed, not hand-typed, so they stay correct
     if the puzzle count ever changes, and the map's own on-screen width is set to the exact pixel value its
     coordinates use, so the trail line and the level circles can never drift apart on a wider screen. */
  function renderLevelMap(balls) {
    const mount = $("level-map");
    const world = worlds().find((w) => w.balls === balls);
    const indices = world.indices; // easiest first: position 0 is level 1, at the bottom of the climb
    const n = indices.length;
    $("map-title").textContent = `World ${balls}: ${WORLD_NAMES[balls] || balls + "-ball levels"}`;

    const w = Math.max(260, Math.min(420, mount.parentElement.clientWidth || 340));
    const rowH = 84, pad = 40, h = n > 1 ? pad * 2 + (n - 1) * rowH : pad * 2 + 20;
    mount.style.width = w + "px";
    mount.style.height = h + "px";

    const pos = indices.map((globalIndex, rowFromBottom) => {
      const y = h - pad - rowFromBottom * rowH;
      const t = rowFromBottom % 4; // zigzag: left, center-left, center-right, right, repeat
      const x = pad + [0, 0.33, 0.67, 1][t] * (w - pad * 2);
      return { globalIndex, x, y };
    });

    let svg = `<svg class="trail" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pos.map((p) => p.x + "," + p.y).join(" ")}" fill="none" stroke="var(--card-line)" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/></svg>`;

    let nodes = "";
    pos.forEach((p, localRank) => {
      const data = PUZZLES[p.globalIndex];
      const result = savedResult(data.id), stars = starsFor(result, data.best);
      const classes = ["level-node"];
      if (p.globalIndex === TODAY_INDEX) classes.push("today");
      if (result) classes.push("played");
      const starRow = `<span class="stars">${[0, 1, 2].map((s) => starIcon(s < stars)).join("")}</span>`;
      const badge = p.globalIndex === TODAY_INDEX ? '<span class="today-badge">TODAY</span>' : "";
      nodes += `<button type="button" class="${classes.join(" ")}" style="left:${p.x}px;top:${p.y}px" data-index="${p.globalIndex}" aria-label="Level ${localRank + 1}${result ? ", played, " + stars + " of 3 stars" : ", not played yet"}">${starRow}${localRank + 1}${badge}</button>`;
    });

    mount.innerHTML = svg + nodes;
    mount.querySelectorAll(".level-node").forEach((btn) => {
      btn.addEventListener("click", () => { location.hash = "#level-" + (Number(btn.dataset.index) + 1); });
    });
  }

  fetch("game/index.html", { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => { $("missing").hidden = false; $("stage").hidden = true; });
  main();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();

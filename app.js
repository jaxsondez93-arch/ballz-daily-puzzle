/* Outshoot is built as separate screens -- splash, main menu, worlds, level map, the game, and a results
   screen -- switched by a tiny hash router (#, #menu, #sections, #section-B, #level-N) instead of one long
   scrolling page holding everything at once, the same shape as a mobile game's navigation. Levels are grouped
   into "worlds" by how many balls each shot gets (1, 2 or 3), and within a world ordered easiest to hardest by
   how many of the solver's shots actually clear each one -- only genuinely SOLVED levels appear at all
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

  // How likely a random one of the solver's shots is to clear a level, and the name for that chance. A level gets the
  // rarest name whose chance it still reaches; anything rarer than the last row keeps the last name.
  const RARITY = [[1, "Guaranteed"], [0.9, "Certain"], [0.8, "Infallible"], [0.75, "Abundant"], [2 / 3, "Frequent"], [1 / 2, "Standard"],
    [0.4, "Likely"], [1 / 3, "Familiar"], [1 / 4, "Unusual"], [1 / 5, "Occasional"], [1 / 6, "Scarce"], [1 / 7, "Select"], [1 / 8, "Limited"],
    [1 / 10, "Rare"], [1 / 12, "Elusive"], [1 / 15, "Precious"], [1 / 20, "Exceptional"], [1 / 25, "Exotic"], [1 / 30, "Prized"],
    [1 / 50, "Magnificent"], [1 / 100, "Extraordinary"], [1 / 200, "Mystical"], [1 / 500, "Ascendant"], [1 / 1000, "Divine"],
    [1 / 2000, "Celestial"], [1 / 3905, "Transcendent"]];
  const clearChance = (best) => best.aimsTried ? best.clearingAims / best.aimsTried : 0;
  function chanceText(best) {
    const chance = clearChance(best);
    if (!chance) return "0% · Unbeaten";
    const percent = 100 * chance;
    const shown = percent >= 10 ? +percent.toFixed(1) : percent >= 1 ? +percent.toFixed(2) : +percent.toPrecision(4);
    return shown + "% · " + (RARITY.find((r) => chance >= r[0] - 1e-12) || RARITY[RARITY.length - 1])[1];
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
    const seen = window.visualViewport ? window.visualViewport.height : window.innerHeight; // what a phone's toolbars leave
    const below = $("screen-game").querySelector(".under").offsetHeight;
    const room = seen - (box.top + window.scrollY) - below - 8;                              // between the status line and the numbers under the board
    stage.style.width = Math.max(150, Math.min(box.width, Math.floor(room * 480 / 853))) + "px";
    game.style.transform = "scale(" + Math.min(1, stage.clientWidth / 480) + ")";
  }
  window.addEventListener("resize", fitStage);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", fitStage);

  let PUZZLES = null, TODAY_INDEX = 0, SELECTED_INDEX = 0;

  /* Today's level is the board the solver has not beaten yet: the first one, in number order, that none of its shots clears (the level adder
     marks it). When it is beaten, the adder moves the mark to the next one. Without a mark, the levels take turns, one a day. */
  function pickToday(puzzles) {
    const open = puzzles.findIndex((p) => p.today);
    return open >= 0 ? open : Math.floor(Date.now() / 86400000) % puzzles.length;
  }

  /* A "world" is every puzzle sharing a ball count, in level-number order -- the order the level map climbs. Returns [{balls, indices: [globalIndex, ...]}, ...] sorted by balls. */
  function worlds() {
    const byBalls = new Map();
    PUZZLES.forEach((p, i) => {
      const b = p.scene.balls;
      if (!byBalls.has(b)) byBalls.set(b, []);
      byBalls.get(b).push(i);
    });
    return Array.from(byBalls.keys()).sort((a, b) => a - b).map((balls) => {
      // each level keeps the number the level adder gave it; new ones join on top, and today's level is always the highest
      const place = (i) => PUZZLES[i].today ? 1e12 : PUZZLES[i].order || 1e9 + (PUZZLES[i].treeBoard || 0);
      const indices = byBalls.get(balls).sort((a, b) => place(a) - place(b));
      return { balls, indices };
    });
  }
  function worldOf(globalIndex) {
    const w = worlds().find((w) => w.indices.includes(globalIndex));
    return { balls: w.balls, indices: w.indices, localRank: w.indices.indexOf(globalIndex) + 1 };
  }

  /* Adventure locks: in each world, level 1 is open and every later level opens once the level before it has at least one star.
     A level you already have a star on stays open. Today's level locks the same way on the map; the main menu's daily puzzle
     button (#daily) is the one way to play it early. */
  const starred = (i) => starsFor(savedResult(PUZZLES[i].id), PUZZLES[i].best) >= 1;
  function isOpen(globalIndex) {
    const w = worldOf(globalIndex), before = w.indices[w.localRank - 2]; // localRank is 1-based
    return before === undefined || starred(globalIndex) || starred(before);
  }

  /* --- Screens & routing --- a visitor's URL hash is the single source of truth for which screen shows:
     #            splash (tap to continue)
     #menu        main menu
     #sections    choose a world
     #section-B   the level map for world B (B = balls per shot)
     #level-N     the game, for level N (1-based, global) -- shareable and survives a reload. */
  const SCREENS = ["splash", "home", "sections", "map", "game", "result"];
  function showScreen(name) {
    if (name !== "game" && name !== "result") Scenery.backdrop(null);
    SCREENS.forEach((s) => $("screen-" + s).classList.toggle("active", s === name)); window.scrollTo(0, 0);
    document.body.classList.toggle("playing", name === "game");       // no page scrolling while aiming
  }

  function route() {
    if (!PUZZLES) { showScreen("splash"); return; } // still loading puzzles.json -- re-run once it resolves
    const h = location.hash;
    let m = /^#level-(\d+)$/.exec(h);
    if (m) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < PUZZLES.length) {
        if (isOpen(i)) { showScreen("game"); loadPuzzle(i); return; }
        history.replaceState(null, "", "#section-" + worldOf(i).balls); // a locked level: show its map instead
        showScreen("map"); renderLevelMap(worldOf(i).balls, "That level is still locked. Get a star on the level before it.");
        return;
      }
    }
    if (h === "#daily") { showScreen("game"); loadPuzzle(TODAY_INDEX); return; } // the daily puzzle: open to everyone
    m = /^#restore=(.+)$/.exec(h);
    if (m) { const message = restore(m[1]); history.replaceState(null, "", "#menu"); showScreen("home"); renderHome(); $("progress-note").textContent = message; return; }
    m = /^#section-(\d+)$/.exec(h);
    if (m) {
      const balls = Number(m[1]);
      if (worlds().some((w) => w.balls === balls)) { showScreen("map"); renderLevelMap(balls); return; }
    }
    if (h === "#sections") { showScreen("sections"); renderSections(); return; }
    if (h === "#menu") { showScreen("home"); renderHome(); return; }
    showScreen("splash");
  }

  /* Progress lives in this browser. A progress link carries it to another phone or computer: opening it adds those
     results there, keeping the better one for each level. Nothing is sent to any server. */
  function progressLink() {
    const mine = PUZZLES.map((p) => { const r = savedResult(p.id); return r && r.damage !== null ? [p.id, r.damage, r.gotPickup ? 1 : 0] : null; }).filter(Boolean);
    return location.href.split("#")[0] + "#restore=" + encodeURIComponent(btoa(JSON.stringify(mine)));
  }
  function restore(text) {
    let added = 0;
    try {
      for (const row of JSON.parse(atob(decodeURIComponent(text)))) {
        const p = PUZZLES.find((q) => q.id === row[0]), damage = row[1];
        if (!p || !Number.isInteger(damage) || damage < 0 || damage > p.best.totalHealth) continue;
        saveIfBetter(p.id, { damage, gotPickup: row[2] === 1, at: new Date().toISOString() }); added++;
      }
    } catch (e) { return "That progress link is damaged."; }
    return added ? `Progress added for ${added} level${added === 1 ? "" : "s"}.` : "That link holds no results for these levels.";
  }
  async function shareProgress() {
    const link = progressLink(), note = $("progress-note");
    try { await navigator.clipboard.writeText(link); note.textContent = "Link copied. Open it on your other device."; }
    catch (e) { note.textContent = "Copy this link and open it on your other device:"; $("progress-text").hidden = false; $("progress-text").value = link; $("progress-text").select(); }
  }

  function renderHome() {
    const earned = PUZZLES.reduce((s, p) => s + starsFor(savedResult(p.id), p.best), 0);
    $("home-star-total").textContent = `${earned} of ${PUZZLES.length * 3} stars`;
    document.querySelector("#screen-home .tagline").textContent = `${PUZZLES.length} levels. One shot each. Beat the search.`;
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
    $("home-play-today").addEventListener("click", () => whenReady(() => { location.hash = "#daily"; }));
    $("home-choose").addEventListener("click", () => { location.hash = "#sections"; });
    $("home-progress").addEventListener("click", () => whenReady(shareProgress));
    $("sections-back").addEventListener("click", () => { location.hash = "#menu"; });
    $("map-back").addEventListener("click", () => { location.hash = "#sections"; });
    $("game-back").addEventListener("click", () => whenReady(() => { location.hash = location.hash === "#daily" ? "#menu" : "#section-" + worldOf(SELECTED_INDEX).balls; }));
    $("result-next").addEventListener("click", () => whenReady(goToNextLevel));
    $("result-replay").addEventListener("click", () => whenReady(() => { showScreen("game"); loadPuzzle(SELECTED_INDEX); }));
    $("result-map").addEventListener("click", () => whenReady(() => { location.hash = "#section-" + worldOf(SELECTED_INDEX).balls; }));
    window.addEventListener("hashchange", route);
  }

  async function main() {
    wireNav();
    prepare(); // start the game in the background straight away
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

  function curtain(show) { $("board-curtain").hidden = !show; }

  /* The game gets itself ready in the background -- when the page opens, and again as soon as a shot has used it up -- so that picking a level only
     has to place its blocks. The loading cover appears only if someone picks a level before the game is ready. A game nobody has shot in stays
     ready for the next level. */
  let ENGINE = null;
  function prepare() {
    if (ENGINE && !ENGINE.used) return ENGINE;
    const game = $("game"), engine = { ready: null, done: false, used: false };
    ENGINE = engine;
    const loaded = new Promise((r) => game.addEventListener("load", r, { once: true })); // until this fires, the frame still holds the old game
    game.src = "game/index.html"; // Construct 2 only starts clean on a fresh load of the frame
    engine.ready = loaded.then(() => NNScene.getReady(() => ENGINE !== engine)).then(() => { engine.done = true; });
    engine.ready.catch(() => { if (ENGINE === engine) ENGINE = null; });
    return engine;
  }

  // Picking a level starts an async chain (wait for the game if need be -> place the blocks -> watch for the shot), and a visitor can pick another
  // level before it finishes -- two overlapping watchers against the same frame, one holding a stale level's "before" board and totals, is how a
  // shot on level B gets reported against level A's numbers. ACTIVE is the one token that is ever live; everything started by an older
  // loadPuzzle() call checks it and quietly stops instead of touching the screen.
  let ACTIVE = null;
  const HOW = "Drag to aim, let go to shoot. One shot.";
  async function loadPuzzle(index) {
    const mine = { stopped: false };
    if (ACTIVE) ACTIVE.stopped = true;
    ACTIVE = mine;

    SELECTED_INDEX = index;
    const data = PUZZLES[index];
    const w = worldOf(index);
    Scenery.backdrop(w.localRank);
    const game = $("game");
    const engine = prepare();
    curtain(!engine.done);                                   // already ready: no loading screen at all
    game.style.visibility = "hidden";                         // for the one frame it takes to swap the blocks in
    $("stage").style.pointerEvents = "none";                  // no taps until the board on screen is this level's
    fitStage();

    document.title = `Outshoot — level ${w.localRank} of ${w.indices.length}`;
    $("the-rank").textContent = `World ${w.balls} · Level ${w.localRank} of ${w.indices.length}`;
    const counted = data.best.aimsTried > 0; // false while the solver is still working on this board
    $("best-damage").textContent = counted ? data.best.damage : "?";
    $("best-total").textContent = data.best.totalHealth;
    $("aims-tried").textContent = counted ? chanceText(data.best) : "working on it";
    $("selected-note").textContent = index !== TODAY_INDEX ? "" : !data.today ? "Today's level." : data.best.aimsTried > 0 ? "Today's level: the solver has not cleared it. Can you?" : "Today's level: the solver is working on it. Beat it first!";
    fitStage(); // after the title is in: it can wrap onto a second line and move the board down
    if (document.fonts) document.fonts.ready.then(fitStage);

    const saved = savedResult(data.id);
    $("your-best").textContent = saved && saved.damage !== null ? saved.damage + " of " + data.best.totalHealth : "not played yet";

    try {
      const v = NNScene.validate(data.scene);                 // puzzles.json's blocks are plain [x, y, hp]; validate() assigns the ids build() needs
      if (v.errors) throw new Error(v.errors.join(" "));
      say(engine.done ? HOW : "Setting up the level…");
      await engine.ready;
      if (mine.stopped) return; // a newer loadPuzzle() call already took over while this one was waiting
      await NNScene.place(v.scene, () => mine.stopped);
      if (mine.stopped) return;
      game.style.visibility = "";
      curtain(false); // the board is actually ours now -- this is the one place that's allowed to say so
      $("stage").style.pointerEvents = "auto";
      say(HOW);
      watchForShot(data, mine, engine);
    } catch (e) {
      if (!mine.stopped) { game.style.visibility = ""; curtain(false); ENGINE = null; say("Could not set up the board: " + e.message); }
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

  function watchForShot(data, stopToken, engine) {
    let seen = false;
    const before = blocksByUid();
    const pickupsBefore = (() => { try { return pickupCount(); } catch (e) { return 0; } })();
    let last = before, lastPickups = pickupsBefore, still = 0;
    const score = () => { let d = 0; for (const [uid, hp0] of before) d += hp0 - (last.has(uid) ? last.get(uid) : 0); return d; };
    const poll = setInterval(() => {
      if (stopToken.stopped) { clearInterval(poll); return; } // a newer level took over; this watcher's board and totals are stale
      let layout, settled, n9, ballStart, totalBall;
      try {
        const r = document.getElementById("game").contentWindow.cr_getC2Runtime();
        layout = r.running_layout.name;
        n9 = r.types_by_index[9].instances.length;
        settled = NNScene.isSettled();
        const g = {}; for (const v of r.all_global_vars) g[v.name] = v.data;
        ballStart = g.ballStart; totalBall = g.TotalBall;
        if (layout === "Game") { last = blocksByUid(); lastPickups = pickupCount(); }
      } catch (e) { return; }
      // The game itself never stops taking taps -- watching for a result is not the same as blocking a second
      // one. The instant the first ball appears (the official shot has actually launched), the stage is frozen
      // to real input so a second tap mid-flight, or in the gap before settling is confirmed, can't start another
      // turn underneath the result this page is about to show. loadPuzzle() unfreezes it for the next attempt.
      if (n9 > 0 && !seen) { seen = true; engine.used = true; $("stage").style.pointerEvents = "none"; say("Shot in progress…"); }
      if (!seen) return;
      // Damage only ever goes up during a shot, so what has been done so far is already earned: keep it now, in
      // case the visitor leaves, locks their phone or closes the page before the last ball lands.
      if (score() > 0) saveIfBetter(data.id, { damage: score(), gotPickup: pickupsBefore > lastPickups, at: new Date().toISOString() });
      // NNScene.isSettled() looks at the physics only, and at native speed the ~0.3s gap between balls is long enough
      // to look done after the first one; ballStart reaches TotalBall only once every ball has launched. If the game
      // left its game screen, or no ball has been in play for 4 seconds, the shot is over whatever the flags say.
      still = n9 === 0 ? still + 1 : 0;
      if ((settled && n9 === 0 && ballStart >= totalBall) || layout !== "Game" || still >= 40) {
        clearInterval(poll);
        const result = { damage: score(), gotPickup: pickupsBefore > lastPickups, at: new Date().toISOString() };
        const kept = saveIfBetter(data.id, result);
        if (stopToken.stopped) return;
        if ($("screen-game").classList.contains("active")) showResultScreen(result, kept, data); // not if the visitor has gone to another screen meanwhile
        prepare(); // get the next game ready while the score is being read
      }
    }, 100);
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
    const tried = data.best.aimsTried.toLocaleString();
    $("result-verdict").textContent = !data.best.aimsTried ? "The solver has not finished this board yet." : tie ? "Matches the best of " + tried + " shots." : beat ? "Beats every one of the solver's " + tried + " shots!" : `Search's best: ${knownBest}.`;
    if (result.at === best.at) {
      $("result-best-note").hidden = true;
    } else {
      $("result-best-note").hidden = false;
      $("result-best-note").textContent = `Your best stays ${best.damage}.`;
    }
    const w = worldOf(SELECTED_INDEX), next = w.indices[w.localRank];
    $("result-next").hidden = next === undefined || !isOpen(next);
    $("result-locked").hidden = next === undefined || isOpen(next);
  }

  /* The map shows one world's levels on a hand-placed zigzag trail, level 1 (the easiest) at the bottom and harder
     ones above it, in worlds()'s own order so a node's number is the number the game screen shows -- the
     same layout idea as a mobile game's world map. Positions are computed, not hand-typed, so they stay correct
     if the puzzle count ever changes, and the map's own on-screen width is set to the exact pixel value its
     coordinates use, so the trail line and the level circles can never drift apart on a wider screen. */
  function renderLevelMap(balls, message) {
    const mount = $("level-map");
    const world = worlds().find((w) => w.balls === balls);
    const indices = world.indices; // easiest first: position 0 is level 1, at the bottom of the climb
    const n = indices.length;
    $("map-title").textContent = `World ${balls}: ${WORLD_NAMES[balls] || balls + "-ball levels"}`;
    $("map-message").textContent = message || "";
    $("map-message").hidden = !message;

    const box = getComputedStyle(mount.parentElement), inside = mount.parentElement.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
    const w = Math.max(260, Math.min(420, inside || 340));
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
      const open = isOpen(p.globalIndex), classes = ["level-node"];
      if (!open) classes.push("locked");
      if (p.globalIndex === TODAY_INDEX) classes.push("today");
      if (result) classes.push("played");
      const starRow = `<span class="stars">${[0, 1, 2].map((s) => starIcon(s < stars)).join("")}</span>`;
      const badge = p.globalIndex === TODAY_INDEX ? '<span class="today-badge">TODAY</span>' : "";
      const lock = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="currentColor"/></svg>';
      const label = !open ? ", locked" : result ? ", played, " + stars + " of 3 stars" : ", not played yet";
      nodes += `<button type="button" class="${classes.join(" ")}" style="left:${p.x}px;top:${p.y}px" data-index="${p.globalIndex}"${open ? "" : " disabled"} aria-label="Level ${localRank + 1}${label}">${open ? starRow + (localRank + 1) : lock}${badge}</button>`;
    });

    mount.innerHTML = svg + nodes;
    // the lands behind the trail, then start the view at the highest level that is open (not counting today's)
    Scenery.paintMap($("map-scenery"), n, h, pad, rowH, Math.round(mount.getBoundingClientRect().top - $("screen-map").getBoundingClientRect().top), $("screen-map").clientWidth);
    let reached = 0;
    indices.forEach((g, k) => { if (g !== TODAY_INDEX && isOpen(g)) reached = k; });
    window.scrollTo(0, Math.max(0, mount.getBoundingClientRect().top + window.scrollY + pos[reached].y - window.innerHeight * 0.65));
    mount.querySelectorAll(".level-node").forEach((btn) => {
      btn.addEventListener("click", () => { location.hash = "#level-" + (Number(btn.dataset.index) + 1); });
    });
  }

  fetch("game/index.html", { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => { $("missing").hidden = false; $("stage").hidden = true; });
  main();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();

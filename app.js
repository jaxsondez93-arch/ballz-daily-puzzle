/* Outshoot is built as separate screens -- home, level map, and the game itself -- switched by a tiny hash
   router (#, #map, #level-N) instead of one long scrolling page holding everything at once, the same shape as
   a mobile game's navigation. The daily rotation picks from the project's own SOLVED levels only (clearingAims
   >= 1), ordered hardest first by how few of the 781 possible aims actually clear each one. Every level can be
   shot as many times as you like; what's recorded is your BEST attempt, not your first or your latest, so
   trying again can only ever help your score. The game is plain (no ?bot=1), so every tap is the visitor's
   own: there is no bot here and nothing is automated except placing the board itself, which is also why a star
   only ever gets filled in by a real tap finishing on this page -- not an unspoofable guarantee (devtools can
   edit localStorage directly, same as any client-only data), just a true description of the one code path
   that writes a result. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (s) => { $("status").textContent = s; };

  function resultKey(puzzleId) { return "nn-daily-result-" + puzzleId; }
  function savedResult(puzzleId) { try { const s = localStorage.getItem(resultKey(puzzleId)); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveIfBetter(puzzleId, result) {
    const prior = savedResult(puzzleId);
    if (prior && prior.damage !== null && (result.damage === null || result.damage <= prior.damage)) return prior;
    try { localStorage.setItem(resultKey(puzzleId), JSON.stringify(result)); } catch (e) { /* private window or full storage: this attempt still shows once */ }
    return result;
  }
  function starsFor(result, best) {
    if (!result || result.damage === null) return 0;
    if (result.damage >= best.damage) return 3;
    if (result.damage >= best.damage * 0.66) return 2;
    return result.damage > 0 ? 1 : 0;
  }

  // The game iframe is always 480x853 (its own native size, matching every aim coordinate on this page);
  // below that width it must be scaled down visually and for hit-testing, or the right/bottom edge of the
  // board is clipped by .stage's overflow and cannot be tapped at all. transform-origin is already 0 0 in
  // CSS; only the scale factor is set here.
  function fitStage() {
    const stage = $("stage"), game = $("game");
    if (!stage || !game) return;
    const scale = Math.min(1, stage.clientWidth / 480);
    game.style.transform = "scale(" + scale + ")";
  }
  window.addEventListener("resize", fitStage);

  let PUZZLES = null, TODAY_INDEX = 0, SELECTED_INDEX = 0;

  function pickToday(puzzles) {
    const dayNumber = Math.floor(Date.now() / 86400000); // days since the Unix epoch, same for everyone on the same UTC day
    return dayNumber % puzzles.length;
  }

  /* --- Screens & routing --- a visitor's URL hash is the single source of truth for which screen shows:
     #            home
     #map         the level map
     #level-N     the game, for level N (1-based) -- shareable and survives a reload, unlike in-memory state. */
  function showScreen(name) {
    ["home", "map", "game"].forEach((s) => $("screen-" + s).classList.toggle("active", s === name));
  }

  function route() {
    const h = location.hash;
    const m = /^#level-(\d+)$/.exec(h);
    if (m) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < PUZZLES.length) { showScreen("game"); loadPuzzle(i); return; }
    }
    if (h === "#map") { showScreen("map"); renderLevelMap(); return; }
    showScreen("home");
    renderHome();
  }

  function renderHome() {
    const earned = PUZZLES.reduce((s, p) => s + starsFor(savedResult(p.id), p.best), 0);
    $("home-star-total").textContent = `${earned} of ${PUZZLES.length * 3} stars`;
  }

  async function main() {
    try { PUZZLES = await (await fetch("puzzles.json")).json(); }
    catch (e) { say("Could not load the puzzle list (puzzles.json): " + e.message); return; }
    TODAY_INDEX = pickToday(PUZZLES);

    $("home-play-today").addEventListener("click", () => { location.hash = "#level-" + (TODAY_INDEX + 1); });
    $("home-choose").addEventListener("click", () => { location.hash = "#map"; });
    $("map-back").addEventListener("click", () => { location.hash = ""; });
    $("game-back").addEventListener("click", () => { location.hash = "#map"; });
    $("back-to-map").addEventListener("click", () => { location.hash = "#map"; });
    $("play-again").addEventListener("click", playAgain);
    window.addEventListener("hashchange", route);

    route();
  }

  async function loadPuzzle(index) {
    SELECTED_INDEX = index;
    const data = PUZZLES[index];
    const game = $("game");
    game.src = game.src; // Construct 2 only resets to its own Start/Play screen on a fresh load of the iframe itself
    fitStage();

    document.title = `Outshoot — level ${index + 1} of ${PUZZLES.length}`;
    $("the-rank").textContent = `Level #${index + 1} of ${PUZZLES.length}`;
    $("best-damage").textContent = data.best.damage;
    $("best-total").textContent = data.best.totalHealth;
    $("aims-tried").textContent = data.best.clearingAims.toLocaleString() + " of " + data.best.aimsTried.toLocaleString();
    $("selected-note").textContent = index === TODAY_INDEX
      ? "Today's featured level."
      : `Today's featured level is #${TODAY_INDEX + 1}.`;
    $("played").hidden = true;

    const saved = savedResult(data.id);
    $("your-best").textContent = saved && saved.damage !== null ? saved.damage + " of " + data.best.totalHealth : "not played yet";

    try {
      const v = NNScene.validate(data.scene);                 // puzzles.json's blocks are plain [x, y, hp]; validate() assigns the ids build() needs
      if (v.errors) throw new Error(v.errors.join(" "));
      say("Press Play on the game below to begin.");
      await NNScene.buildWhenReady(v.scene, () => say("Press Play on the game below to begin."));
      say("Your one official shot: tap anywhere on the game below to aim. (You can look, but only your first shot counts — it is recorded on this device the moment it finishes.)");
      watchForShot(data);
    } catch (e) {
      say("Could not set up the board: " + e.message);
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

  function watchForShot(data) {
    let seen = false, quietSince = null;
    const before = blocksByUid();
    say("Playing out your shot… this can take a little while with several balls -- the board does not move on until every one has landed.");
    const poll = setInterval(() => {
      let settled, n9;
      try {
        const r = document.getElementById("game").contentWindow.cr_getC2Runtime();
        n9 = r.types_by_index[9].instances.length;
        settled = NNScene.isSettled();
      } catch (e) { return; }
      if (n9 > 0) seen = true;
      // NNScene.isSettled() looks at the physics alone, which is fine at the sped-up speed every other page on
      // this project uses it at, but at native speed (no bot, no speed-up: a real visitor's own shot) the real
      // 0.3s gap between each of several balls launching is long enough for a single poll to land in that gap
      // and look done after only the first ball -- so this also requires the quiet (no balls, settled) state to
      // hold for 1.5s straight (multiple polls in a row) before accepting it, which that gap alone can't satisfy.
      const quietNow = seen && settled && n9 === 0;
      if (quietNow) { if (quietSince === null) quietSince = Date.now(); }
      else { quietSince = null; }
      if (quietNow && Date.now() - quietSince >= 1500) {
        clearInterval(poll);
        let damage = null;
        try {
          const after = blocksByUid(); damage = 0;
          for (const [uid, hp0] of before) damage += hp0 - (after.has(uid) ? after.get(uid) : 0);
        } catch (e) { /* game may have moved to another screen (a block reached the line) */ }
        const result = { damage, at: new Date().toISOString() };
        const kept = saveIfBetter(data.id, result);
        showResult(result, kept, data);
        $("your-best").textContent = kept.damage !== null ? kept.damage + " of " + data.best.totalHealth : "not played yet";
      }
    }, 400);
  }

  function showResult(result, best, data) {
    $("played").hidden = false;
    if (result.damage === null) {
      say("Shot finished, but the result could not be read (the board may have ended the game). Press play again to retry.");
      return;
    }
    const total = data.best.totalHealth, knownBest = data.best.damage;
    const tie = result.damage === knownBest, beat = result.damage > knownBest;
    const verdict = tie
      ? `That matches the best damage an exhaustive search found across all ${data.best.aimsTried.toLocaleString()} possible aims — nice shot.`
      : beat
      ? `That is MORE damage than the best of all ${data.best.aimsTried.toLocaleString()} aims the search tried. You found something it missed.`
      : `The best any of ${data.best.aimsTried.toLocaleString()} tried aims found was ${knownBest}.`;
    const line = result.at === best.at ? "" : `Your best stays ${best.damage} of ${total}. `;
    say(`Done: you dealt ${result.damage} damage, out of ${total} total on the board. ${verdict} ${line}Play again any time — your best is what's kept.`);
  }

  function playAgain() { loadPuzzle(SELECTED_INDEX); }

  const STAR_PATH = "M12 2l2.9 6.26 6.9.6-5.2 4.6 1.6 6.78L12 16.9l-6.2 3.34 1.6-6.78-5.2-4.6 6.9-.6z";
  function starIcon(filled) {
    return `<svg viewBox="0 0 24 24" class="${filled ? "full" : "empty"}"><path d="${STAR_PATH}"/></svg>`;
  }

  /* The map shows levels easiest (bottom) to hardest (top) -- the reverse of puzzles.json's own hardest-first
     order, which only matters for picking today's rotation -- on a hand-placed zigzag trail, the same layout
     idea as a mobile game's world map. Positions are computed, not hand-typed, so they stay correct if the
     puzzle count ever changes. */
  function renderLevelMap() {
    const mount = $("level-map");
    const n = PUZZLES.length;
    const w = Math.max(260, Math.min(420, mount.clientWidth || 340));
    const rowH = 84, pad = 40, h = pad * 2 + (n - 1) * rowH;
    mount.style.height = h + "px";

    const order = PUZZLES.map((p, i) => i).sort((a, b) => PUZZLES[a].best.clearingAims - PUZZLES[b].best.clearingAims); // easiest (most clearing aims) first
    const pos = order.map((puzzleIndex, rowFromBottom) => {
      const y = h - pad - rowFromBottom * rowH;
      const t = rowFromBottom % 4; // zigzag: left, center-left, center-right, right, repeat
      const x = pad + [0, 0.33, 0.67, 1][t] * (w - pad * 2);
      return { puzzleIndex, x, y };
    });
    const byPuzzleIndex = new Map(pos.map((p) => [p.puzzleIndex, p]));

    let svg = `<svg class="trail" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pos.map((p) => p.x + "," + p.y).join(" ")}" fill="none" stroke="var(--line)" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/></svg>`;

    let nodes = "";
    for (let i = 0; i < n; i++) {
      const p = byPuzzleIndex.get(i), data = PUZZLES[i];
      const result = savedResult(data.id), stars = starsFor(result, data.best);
      const classes = ["level-node"];
      if (i === TODAY_INDEX) classes.push("today");
      if (result) classes.push("played");
      const starRow = `<span class="stars">${[0, 1, 2].map((s) => starIcon(s < stars)).join("")}</span>`;
      const badge = i === TODAY_INDEX ? '<span class="today-badge">TODAY</span>' : "";
      nodes += `<button type="button" class="${classes.join(" ")}" style="left:${p.x}px;top:${p.y}px" data-index="${i}" aria-label="Level ${i + 1}${result ? ", played, " + stars + " of 3 stars" : ", not played yet"}">${starRow}${i + 1}${badge}</button>`;
    }

    mount.innerHTML = svg + nodes;
    mount.querySelectorAll(".level-node").forEach((btn) => {
      btn.addEventListener("click", () => { location.hash = "#level-" + (Number(btn.dataset.index) + 1); });
    });
  }

  fetch("game/index.html", { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => { $("missing").hidden = false; $("stage").hidden = true; });
  main();
})();

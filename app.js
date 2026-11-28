/* The daily puzzle rotates through the project's own SOLVED levels only (clearingAims >= 1), ordered hardest
   first by how few of the 781 possible aims actually clear each one. The game is plain (no ?bot=1), so every
   tap is the visitor's own: there is no bot here and nothing is automated except placing the board itself,
   which is also why the score list beneath it only ever gets filled in by a real tap finishing on this page --
   not an unspoofable guarantee (devtools can edit localStorage directly, same as any client-only data), just a
   true description of the one code path that writes a result. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (s) => { $("status").textContent = s; };

  function resultKey(puzzleId) { return "nn-daily-result-" + puzzleId; }
  function savedResult(puzzleId) { try { const s = localStorage.getItem(resultKey(puzzleId)); return s ? JSON.parse(s) : null; } catch (e) { return null; } }

  // The game iframe is always 480x853 (its own native size, matching every aim coordinate on this page);
  // below that width it must be scaled down visually and for hit-testing, or the right/bottom edge of the
  // board is clipped by .stage's overflow and cannot be tapped at all. transform-origin is already 0 0 in
  // CSS; only the scale factor is set here.
  function fitStage() {
    const stage = $("stage"), game = $("game");
    const scale = Math.min(1, stage.clientWidth / 480);
    game.style.transform = "scale(" + scale + ")";
  }
  window.addEventListener("resize", fitStage);
  fitStage();

  let PUZZLES = null, TODAY_INDEX = 0;

  function pickToday(puzzles) {
    const dayNumber = Math.floor(Date.now() / 86400000); // days since the Unix epoch, same for everyone on the same UTC day
    return dayNumber % puzzles.length;
  }

  async function main() {
    try { PUZZLES = await (await fetch("puzzles.json")).json(); }
    catch (e) { say("Could not load the puzzle list (puzzles.json): " + e.message); return; }

    TODAY_INDEX = pickToday(PUZZLES);
    const data = PUZZLES[TODAY_INDEX];

    document.title = `Today's puzzle (#${TODAY_INDEX + 1} of ${PUZZLES.length}) · Falling Ballz`;
    $("the-rank").textContent = `#${TODAY_INDEX + 1} of ${PUZZLES.length}`;
    $("best-damage").textContent = data.best.damage;
    $("best-total").textContent = data.best.totalHealth;
    $("aims-tried").textContent = data.best.clearingAims.toLocaleString() + " of " + data.best.aimsTried.toLocaleString();
    $("source-note").textContent = data.source;

    renderScores();

    const saved = savedResult(data.id);
    if (saved) { showResult(saved, data, true); return; }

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
        try { localStorage.setItem(resultKey(data.id), JSON.stringify(result)); } catch (e) { /* private window or full storage: the result still shows this once */ }
        showResult(result, data, false);
        renderScores();
      }
    }, 400);
  }

  function showResult(result, data, fromStorage) {
    $("played").hidden = false;
    if (result.damage === null) {
      say((fromStorage ? "Your recorded shot: " : "Shot finished, but ") + "the result could not be read (the board may have ended the game). Refresh to try reading it again.");
      return;
    }
    const total = data.best.totalHealth, best = data.best.damage;
    const tie = result.damage === best, beat = result.damage > best;
    const verdict = tie
      ? `That matches the best damage an exhaustive search found across all ${data.best.aimsTried.toLocaleString()} possible aims — nice shot.`
      : beat
      ? `That is MORE damage than the best of all ${data.best.aimsTried.toLocaleString()} aims the search tried. You found something it missed.`
      : `The best any of ${data.best.aimsTried.toLocaleString()} tried aims found was ${best}.`;
    say(`${fromStorage ? "Your recorded shot" : "Done"}: you dealt ${result.damage} damage, out of ${total} total on the board. ${verdict}`);
  }

  /* Your scores, not a shared leaderboard: this page has no server, so there is nowhere to send a result and
     nothing to compare against other people's devices. What is real: every row here reflects an actual tap on
     this page (watchForShot only ever runs after a real Play press and a real aim), so it is a true record of
     human play, just a personal one -- not a claim about anyone else's. */
  function renderScores() {
    const tbody = $("scores-body");
    tbody.innerHTML = "";
    PUZZLES.forEach((p, i) => {
      const r = savedResult(p.id);
      const tr = document.createElement("tr");
      if (i === TODAY_INDEX) tr.className = "today";
      const rank = document.createElement("td"); rank.textContent = "#" + (i + 1); tr.appendChild(rank);
      const best = document.createElement("td"); best.textContent = p.best.damage + " / " + p.best.totalHealth; tr.appendChild(best);
      const yours = document.createElement("td");
      if (r && r.damage !== null) { yours.textContent = r.damage; if (r.damage >= p.best.damage) yours.className = "hit"; }
      else { yours.textContent = i === TODAY_INDEX ? "play it below" : "not played yet"; yours.className = "muted"; }
      tr.appendChild(yours);
      tbody.appendChild(tr);
    });
  }

  fetch("game/index.html", { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => { $("missing").hidden = false; $("stage").hidden = true; });
  main();
})();

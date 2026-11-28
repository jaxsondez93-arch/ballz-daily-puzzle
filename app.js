/* Today's puzzle: build the one fixed board from puzzle.json into the real game, then just watch. The game is plain (no ?bot=1),
   so every tap is the visitor's own -- there is no bot here and nothing is automated except placing the board itself. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (s) => { $("status").textContent = s; };

  function resultKey(date) { return "nn-daily-result-" + date; }

  // The game iframe is always 480x853 (its own native size, matching every aim coordinate on this page);
  // below that width it must be scaled down visually and for hit-testing, or the right/bottom edge of the
  // board -- including real aim pixels like today's best, 439,181 -- is clipped by .stage's overflow and
  // cannot be tapped at all. transform-origin is already 0 0 in CSS; only the scale factor is set here.
  function fitStage() {
    const stage = $("stage"), game = $("game");
    const scale = Math.min(1, stage.clientWidth / 480);
    game.style.transform = "scale(" + scale + ")";
  }
  window.addEventListener("resize", fitStage);
  fitStage();

  async function main() {
    let data;
    try { data = await (await fetch("puzzle.json")).json(); }
    catch (e) { say("Could not load today's puzzle (puzzle.json): " + e.message); return; }

    document.title = `Today's puzzle (${data.date}) · Falling Ballz`;
    $("the-date").textContent = data.date;
    $("best-damage").textContent = data.best.damage;
    $("best-total").textContent = data.best.totalHealth;
    $("aims-tried").textContent = data.best.aimsTried.toLocaleString();
    $("source-note").textContent = data.source;

    const saved = localStorage.getItem(resultKey(data.date));
    if (saved) { showResult(JSON.parse(saved), data, true); return; }

    try {
      const v = NNScene.validate(data.scene);                 // puzzle.json's blocks are plain [x, y, hp]; validate() assigns the ids build() needs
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
    say("Playing out your shot\u2026 this can take a little while with several balls -- the board does not move on until every one has landed.");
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
        try { localStorage.setItem(resultKey(data.date), JSON.stringify(result)); } catch (e) { /* private window or full storage: the result still shows this once */ }
        showResult(result, data, false);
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

  fetch("game/index.html", { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => { $("missing").hidden = false; $("stage").hidden = true; });
  main();
})();

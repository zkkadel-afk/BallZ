# BallZ new-game starter

Copy this folder into the game source when adding a game. This is a starting
point, not a new game or a second controller stack. Do not ship the placeholder
route. Follow [the console contract](../../docs/CONSOLE-PLATFORM.md).

## 1. Register the page
Choose a unique launcher/route ID and follow the existing Putt Club launcher
and route wiring. Start with a single ball; opt into a second ball only in the
2-Ball section. Use the shared home artwork treatment, type, colors, and panels.
Create a dedicated game scene and a separate opaque choice screen. Do not put
a choice dialog on top of a still-playable game.

## 2. Use the shell
Load the copied `game-shell.js` after `platform.js` and `direct-menu.js`.
Call `createBallZGameShell` once before initial routing. Supply these hooks:
- `fresh()`: return a new plain serializable game state.
- `validate(state)`: validate all saved state fields and ranges.
- `render(view)`: render exactly one of setup, play, pause, results.
- `sample(state,a,g,dt,q)`: game-specific motion and simulation; use the
  existing gesture tools, not another Bluetooth connection. Game timers must
  run only during play; use `view.advance` for guarded clock/tick mutations.
- `menuSample(view,a,g,dt,q)`: optional existing motion-menu adapter for
  setup, pause and results. Call `shell.menuAction(color)` for short menus.
- `actions(view)`: return the actual visible buttons for pause/results.

Example markup pattern (use unique IDs for your game):
```html
<section data-page="my-game" id="my-game" hidden>
  <div id="mySetup"><h2>Choose a mode</h2><!-- choices --></div>
  <div id="myPlay" hidden>
    <!-- scene, score, and only the live gesture hints -->
    <div class="bz-screen-key">Shake · Pause</div>
  </div>
  <div id="myPause" class="panel" hidden>
    <h2>Paused</h2><p>Your round is safe.</p>
    <button id="myContinue">Continue</button>
    <button id="myExit">Arcade</button>
    <button id="myConnect" hidden>Connect ball</button>
  </div>
  <div id="myResults" class="panel" hidden>
    <h2>Great job!</h2><!-- actual score -->
    <button id="myReplay">Play again</button>
    <button id="mySetupAgain">Game setup</button>
  </div>
</section>
```
Render hides every inactive surface; wire real buttons to the shell actions.
Bind reconnect with `shell.bindRecovery(button)`. Set its visible state
when disconnected and let the native action supply the label. For direct
pause/results, pass actual buttons to `actions(view)`: shared direct menu
assigns blue continue/replay, red setup/back, green next. For navigation
lists use red previous, blue next, green choose, with the focused choice
visually highlighted. In the game-specific gesture adapter, call
`shell.menuAction(color)` first during short menus. Never map a separate
legend to a different action. Put instructions on the buttons.

Instruction pages need a fresh intentional confirmation after a practice
gesture. Destructive actions use the existing same-color confirmation pattern,
not a direct call to reset. The setup/exit button handlers remain your own.
Use `shell.start({physical:true})` or `shell.start({physical:false})` when the
mode is chosen. `shell.resume()` is explicit (no automatic play on reconnect).
Record the final score in your own game history, then call
`shell.finish()` to clear the checkpoint and present results. `shell.replay()` starts the same mode again.

## 3. Polish and test
- Use shared `BallZConsoleTone('confirm'|'back'|'success'|'mistake')` for
  everyday cues; use unique, original game sounds for special moments.
- Match Putt Club: large type, obvious single choice surface, readable TV
  control key, no instruction badges in conflicting colors, no mouse required
  for normal ball play. Use the existing CSS and focus treatment; don't add
  another global stylesheet or persistent legend.
- Test setup, first input, pause, disconnect while scoring, stale packets,
  hidden tab, save/restore, resume, results, replay, mute and TV layout.
  Do not silently discard a round or fall back to demo on reconnect.
- Add deterministic tests and run `node scripts/test-console.cjs`. Verify the
  game in a real browser and with a real ball before considering it hardware
  tested. Check from a couch, with a child and an adult.

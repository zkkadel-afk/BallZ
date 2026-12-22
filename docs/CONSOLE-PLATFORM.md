# BallZ console contract

Design for a child and parent sharing one ball. Keep the arcade and games' artwork,
physics, and input mappings intact. Single-ball games go in the main library; a
second ball is optional and only appears in the 2-Ball area.

## Player-facing presentation (priority)

- Design for a family across the room: one dominant action, ideally five words
  or fewer, with a large readable gesture cue. Don't repeat the headline in a
  subtitle, footer, or button. Use extra text only when it changes what to do.
- Prefer a live motion illustration and truthful progress over paragraphs.
  When Ball2 is connected, show fresh real orientation wherever practical;
  never label a target pose or stale data as live. Before alignment, gravity
  and relative rotation are known but absolute heading is not.
- A button that instructs a physical color press should match that color.
  Preserve intentional safety, recovery, and navigation instructions.
- Check both connected and demo screens, including connection, grip, practice,
  pause, handoff, and results. Do not wait for a player to report duplicate copy.

## New game integration

- Add an original game page and launcher card using a unique ID and the existing
  `data-page` contract. Register before the app's initial route.
- Register `BallZPlatform.register(id, {enter, leave, phase, sample, suspend,
  checkpoint, resumeLabel})`; all hooks are optional. Use these for new games
  instead of adding another Bluetooth connection. `sample(a,g,dt,q)` receives
  only ready, foreground, route-scoped primary motion. Existing games retain
  their well-tested adapters; Price and Trivia use the shared checkpoint store.
- Implement pause on loss of ready state and on `suspend`. Never advance a clock,
  award a point or resume from a background tab or a stale event. Explicit
  Continue restarts the game's own input pipeline and countdown.
- `BallZPlatform.createStore(id, {version,validate})` stores one bounded local
  checkpoint; `read`, `write`, `has`, `clear`. Save on scoring/round changes and
  leave; restore paused, validate schema, and never persist sensor buffers or
  credentials. Use a separate key for 2-Ball games.
- Use `BallZPlatform.bindRecovery(button)` on reconnect controls. The existing
  browser connection engine handles permissions, cancel and saved-device retry.
- Use `BallZDirectMenu.register` for short pause/confirm/result choices. Red is
  the destructive/exit action, blue resumes/keeps, green selects/advances.
  Keep ordinary navigation red/blue previous/next and green choose. Actions and
  color labels share a button. Explicit instruction confirmations require a fresh
  tap; never advance from a successful practice gesture alone.
- Use BallZConsoleTone and BallZMasterSound, respecting mute and hidden states.
  No cloud calls or haptic hardware assumptions. TV mode uses optional screen
  wake lock; unsupported browsers still work in the in-page layout.

Copy [the new-game starter](../templates/ballz-game/README.md) for the concrete
markup, lifecycle shell, shared audio and release checklist.

## Regression before publication

Run `node scripts/test-console.cjs` from the repository. It tests simulation,
connection retries, input gestures, timers, hidden-tab recovery, UI routing,
saving and restoration, audio, and release mirrors. Replay/export tools are
not tests. Browser preview and real Ball2 play are separate verification layers.

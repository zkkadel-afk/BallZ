# Spin the World

One-ball explore mode (library: More Games, route `#world`). Replaces the
EarthBall coming-soon card and reuses its art.

## Play
A free world explorer: one continuous flight. Nothing coasts, lands or moves by
itself, and nothing is random.
- **Lean = fly.** Hold blue left, red right. Lean left, right, forward (north /
  ahead) or back; more lean is faster; level out and it stops right there.
  Speed is a share of the screen per second, so it feels the same from space
  and over a street. Leaning past 68 degrees is a new grip, not a direction,
  and a ball that was put down counts as level.
- **Spin like a top = turn,** exactly as far as the hands turn. From space it
  rolls the globe; zoomed in it looks around, 360 degrees.
- **Tap red = closer, tap blue = farther** anywhere, from space to a street.
- **Pins:** 49 famous places stand on the globe. With one in the ring, tap green
  to visit: the view flies there in 3D with a card (time, weather, a fact).
  Fly off or zoom out and the card is gone.
- **Names:** when you stop, a banner and Ryan name the country, sea or ocean in
  the ring (bundled Natural Earth outlines, no network, no keys).
- **Shake or toss = back to space** (Escape, or the 🚀 button).
- Three short move cards teach lean, spin and tap; each steps aside after ten
  seconds.
- No ball: drag, wheel or pinch; hold the arrows to fly, A and D to turn, +/−,
  Space to visit, Escape.

## Ryan
`dist/world/world-voice.js` maps each line to a stock Ryan clip in
`dist/console-shell/voice/world/` (one line per country, sea, ocean and famous
place, plus six instructions). It registers under `window.BallZVoiceAddons.world`,
which the shared narrator (`ballz-voice.js`) merges with the main voice pack, so
priority, no-overlap and mute work as everywhere else. Lines come from
`scripts/world-voice-lines.cjs`; clips were rendered on the temporary branch
`ai/claude/ryan-world-render-20261224` with the pinned model and integrated with
`node scripts/build-world-voice.cjs <render-output>`. Levels, durations and
SHA-256 are in `docs/WORLD-VOICE-RECORDINGS.json`; a line without a clip stays
silent (the banner still shows).

## Files
- `dist/console-controls/world-route.js` (eager): registers the
  `BallZPlatform` route adapter before the first route.
- `dist/world/` (lazy template `data-bz-game="world"`): `world-motion.js`
  (pure flight math, tested), `places.js`, `world-game.js`, `world.css`,
  `vendor/maplibre-gl.js` 5.24.2 (BSD-3, license alongside).
- Tests: `tests/world.cjs`; `tests/world-visual-preview.cjs` plays it in real
  Chrome on pull requests (workflow `world-visual-preview.yml`).

## Data (free, no keys)
Country, sea and ocean outlines: Natural Earth 1:50m admin-0 countries and
1:110m marine polygons (public domain), simplified by
`scripts/build-world-geo.py`. Three seas with contested English names are
named by their ocean.
Esri World Imagery and World Boundaries and Places tiles, AWS Terrain Tiles
(terrarium), Open-Meteo current weather. Attribution shows in the map corner.
Photoreal 3D buildings (Google Photorealistic 3D Tiles) would need a Google
Maps Platform API key with billing; not used.

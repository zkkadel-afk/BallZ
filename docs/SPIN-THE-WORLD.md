# Spin the World

One-ball explore mode (library: More Games, route `#world`). Replaces the
EarthBall coming-soon card and reuses its art.

## Play
- **Loads first:** a short "Loading the world" screen fetches every satellite
  and label tile of the space view (zooms 0-3, the whole planet) and waits for
  the visible globe to draw before spinning is allowed, so it never turns with
  dark patches. After 20 seconds it opens anyway. No intro line, no Spin card,
  and the globe is never greyed out.
- **Spin:** twist Ball2 around the vertical like a top. The globe follows the
  hand, keeps spinning, clicks like a prize wheel while it slows, and lands
  exactly where it stops: the spot under the middle of the screen. It never
  moves you somewhere else, and a resting globe never turns by itself.
- **Zoom anywhere:** tap red = closer, tap blue = farther (also +/−, mouse
  wheel, pinch, the rail on the right). Every zoom step makes the same spin move
  you less: from space one spin turns the whole world, a little closer it takes
  about ten spins to go round, and all the way in a spin rolls you down the
  street. The rail shows where you are: 🌍 space, 🗺️ country, 🏙️ city, 🏠 street.
- **North and south:** tap green (the seam) to step north, toss the ball to
  step south. Each step glides about a third of the screen, at every zoom.
  Arrow up/down do the same on a keyboard. Tilting no longer slides the view
  (`glideRate` is 0; the old tilt glide code stays behind that setting).
- **Shake to pause:** a shake opens the shared BallZ pause menu (Keep playing,
  Leave) and the globe holds still until you pick. To get back to space, tap
  blue a few times.
- **Load ahead:** while a spin slows down, the game works out where it will
  stop and fetches the satellite and label photos for that spot at the current
  zoom and the next zoom in (`predictStop` + `tilesAround` in world-motion.js,
  `loadAhead` in world-game.js), so most landings arrive sharp. The whole world
  up close is far too big to preload, so only the landing spot is fetched.
- **Land anywhere:** a stop names the country, sea or ocean under the pin
  ("You found Brazil!"), with its flag, from bundled Natural Earth outlines (no
  network, no keys). Ryan says it once per new place. When one of the 49 famous
  places is right under the pin (about 18 screen pixels: 2.5° at most from
  space, about 90 m up close) its card opens instead, without moving you: live
  local time, weather, a fact, and tap green = 3D zoom.
- **Back to space:** tap blue to zoom out, or Escape / the 🚀 button. On a
  famous-place card a toss spins again; in Earth view a toss flies back to space.
- **Earth view** (famous places): 3D satellite photos on real terrain. Twist =
  look around (slow flyover when idle). Tap red = closer, tap blue = farther.
  "Open in Google Earth" opens earth.google.com at the same spot.
- No ball: Spin button, arrow keys (left/right spin a little, up/down move
  north/south), +/−, drag the globe, Space, Escape.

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
  (pure spin/look math, tested), `places.js`, `world-game.js`, `world.css`,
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

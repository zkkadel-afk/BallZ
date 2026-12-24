# Spin the World

One-ball explore mode (library: More Games, route `#world`). Replaces the
EarthBall coming-soon card and reuses its art.

## Play
- **Spin:** twist Ball2 around the vertical like a top. The globe follows the
  hand, keeps spinning, clicks like a prize wheel while it slows, and lands on
  the nearest of 49 famous places (never the last six again).
- **Tilt:** red pole toward the sky moves the view north, blue pole south
  (only while the ball is moving; a resting ball keeps its latitude).
- **Place card:** live local time, weather and day/night, one short fact.
  Tap green = zoom in. Twist or toss = spin again.
- **Earth view:** 3D satellite photos on real terrain. Twist = look around
  (slow flyover when idle). Tap red = closer, tap blue = farther, toss = back
  to space. "Open in Google Earth" opens earth.google.com at the same spot.
- No ball: Spin button, drag the globe, Space, Escape.

## Files
- `dist/console-controls/world-route.js` (eager): registers the
  `BallZPlatform` route adapter before the first route.
- `dist/world/` (lazy template `data-bz-game="world"`): `world-motion.js`
  (pure spin/look math, tested), `places.js`, `world-game.js`, `world.css`,
  `vendor/maplibre-gl.js` 5.24.2 (BSD-3, license alongside).
- Test: `tests/world.cjs`.

## Data (free, no keys)
Esri World Imagery and World Boundaries and Places tiles, AWS Terrain Tiles
(terrarium), Open-Meteo current weather. Attribution shows in the map corner.
Photoreal 3D buildings (Google Photorealistic 3D Tiles) would need a Google
Maps Platform API key with billing; not used.

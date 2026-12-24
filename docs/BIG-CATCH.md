# Big Catch

A relaxed fishing trip for the whole family, in More Games (`#big-catch`). Mostly one player at a time; pass the ball to take turns. Nothing is saved between visits: all three spots and all 60 fish are open from the start.

## How to play

| Step | Ball2 | Phone | Mouse / touch | Keyboard |
| --- | --- | --- | --- | --- |
| Cast | Flick (swing) the ball forward, or tap green | Flick the phone | Swipe up on the water, or tap **Cast** | Space |
| Change spot | Tap red or blue | Spot buttons | Spot buttons | ← → |
| Hook a bite | Any jolt: shake, flick or slap | Shake | Tap anywhere or **Hook it!** | Space |
| Move the bobber | Tip red down to go left, blue down to go right | Drag the bobber or the red/blue arrows | Drag the bobber, or hold the red/blue arrow buttons | Hold ← → |
| Reel | Turn the ball round and round like a reel | Spin the phone | Hold **Hold to reel**, or draw circles | Hold Space |

- Fish gather at bubble spots on the water. Steer the bobber over the bubbles and a bite comes in a couple of seconds; out in open water bites are slow and mostly small fish. Golden bubbles hold the rare fish. Arrows (red for left, blue for right) point to the nearest bubbles, and a dashed ring shows when the bobber is in place. Tilt steering is measured from how the ball was held when the bobber landed, and shakes or spins never steer.
- Wait for the bobber (red on top, blue underneath, like Ball2) to dip, then hook it. A missed bite just means that fish swims to a new spot.
- The fish fight is all on screen and in sound (Ball2 has no rumble): the rod bends, the line strains and the fish takes runs and leaps. Keep reeling to pull it to the boat. If nobody reels, or a big fish out-pulls a slow reel for a while, it gets away. A short pause or a wild, accidental motion never loses a fish by itself.
- Every catch flies into the cooler on the boat, where today's fish pile up.
- After five catches in a visit, "The legends are awake!" and the six super rare fish can bite.

## Fish

60 kinds: 20 per spot (11 common, 5 uncommon, 2 rare, 2 super rare). Sunny Lake (freshwater, daytime), Coral Reef (tropical, sunset) and Moonlight Lagoon (glowing fish at night). Rarer and bigger fish fight harder. The Fish book (top right) shows today's catches.

## Files

`dist/big-catch/core.js` (fish, spots, motion detectors, fight; pure logic), `art.js` (all drawing), `game.js` (screens, input, sound), `style.css`, route stub at the end of `dist/console-shell/eight-ballz-route.js` (shared so the first load stays within its request budget), test `tests/big-catch.cjs`.

## Credits

All fish, scenes, the boat, rod and cooler are drawn in code for this game, and all sound effects are synthesized in the browser; no third-party art, code or audio is used. Narration is stock Ryan (Qwen3-TTS, pinned revision, Apache-2.0), rendered on GitHub Actions like the rest of the BallZ voice pack.

## Not yet verified

Synthetic motion tests only. Flick, hook, tilt and spin thresholds still need a real Ball2 session to tune.

# Big Catch

A relaxed, playful fishing trip for the whole family in More Games (`#big-catch`). Take turns, explore three fishing spots, and discover 60 fish. Nothing is saved between visits.

## How to play

- Flick the Ball2 to cast, or tap green. The bobber looks like the Ball2: red on top, blue underneath.
- Start with the bobber in the middle. Each directional press moves it one step (10% of the playable width or height); five presses reach an edge.
- Watch the fish shadows glide beneath the surface. Move the bobber toward one; curious fish turn in toward it, circle nearby, and give little warning nibbles before a full bite. Fish only bite when the hook is close.
- Shake the ball when the bobber dips to hook the fish. Direction buttons only move the bobber while fishing.
- Spin the ball to reel the fish in. On a phone, spin the phone. With a mouse or touch, drag the bobber and circle to reel.
- If nobody steers, the nearest fish swims over to the bobber after about 10 seconds, so a bite always comes.
- Bounce the ball to pause at any moment; the bite, fight or catch freezes until you come back. A caught toss, a slap or a shake never pauses.
- A missed bite hides that fish briefly, then it returns to the school. Catching a fish makes room for a new shadow elsewhere.

The school changes with local time and randomness: 3–5 fish overnight and around midday, 5–7 in the morning, and 4–7 in the evening. Four is a common-sized school, not a fixed count.

Fish receive translucent scale crescents, fine tail-fin rays, a soft dorsal sheen, individually staggered blinks and delicate three-fold gill details. The sky now has layered cirrus wisps, moving bird flocks in daylight, and occasional shooting stars at night; thin foam glints animate along the near shoreline. The underwater world has drifting shoals, moving light shafts, caustic shimmer and rising bubbles. Layered shoreline reeds, stones, lily pads, coral and fireflies frame the casting lane; the interface uses a coordinated tactile arcade style across spot selection, prompts, fight meter, fish book and catch cards. The sky and water lighting shift between dawn, daylight and night using the local clock, while each spot keeps its own palette. Fish shadows patrol at different depths and react to a nearby bobber. Every catch reveal now features a large, species-specific animated fish portrait rather than only a name and size. The fish fight is visual and audible. The rod bends, the line strains, and fish run and leap. There is no penalty for accidental movement. The Ball2 has no rumble, screen, speaker, compass, or room-position tracking, so the game uses only its motion sensors and on-screen feedback.

## Spots and fish

- Sunny Lake, Coral Reef, and Moonlight Lagoon each have 20 fish.
- Common, uncommon, rare, and super-rare fish appear according to the spot and catch history. Super rares wake up after five catches.
- The fish book shows the kinds caught during the current visit. No profiles or progress are stored.

## Controls

| Action | Ball2 | Phone | Mouse / touch | Keyboard |
| --- | --- | --- | --- | --- |
| Cast | Flick or green tap | Flick | Swipe up or tap Cast | Space |
| Move left | Blue button | — | Drag bobber | Left arrow |
| Move right | Red button | — | Drag bobber | Right arrow |
| Move up | Green button | — | Drag bobber | Up arrow |
| Move down | Toss | — | Drag bobber | Down arrow |
| Hook | Shake, flick, or hard slap | Shake | Tap when it dips | Space |
| Reel | Spin | Spin | Circle / hold reel | Hold Space |
| Pause | Bounce the ball off the floor or a table (bounce again to keep playing) | — | Esc | Esc |
| Change spot | Red / blue | Spot buttons | Spot buttons | Left / right |

Ryan uses pre-recorded voice lines only.
## Fish pictures and title art (Dec 30)

- Every fish has a picture made in Blender, packed in `dist/big-catch/fish-atlas.webp` (one 300 KB file, fetched when Big Catch opens). `Art.SPRITE_RECTS` maps each fish id to its place in the atlas.
- Still fish use the pictures: the catch card, the leap after a catch and the flight into the cooler, the cooler pile and caught fish in the fish book. Swimming shadows, the fight, silhouettes in the book and anything drawn before the atlas loads stay drawn in code (`drawFish(..., {sprite:true})` falls back by itself).
- Rebuild the pictures with Blender 5.3 as a Python module (`pip install bpy`, Python 3.13): write `JSON.stringify(Core.FISH)` to `fish.json`, run `scripts/blender/big-catch-fish-60.py` (`python -c "import sys;sys.argv=['x','--','fish.json','render','560','48',''];exec(open('scripts/blender/big-catch-fish-60.py').read())"`), then `python3 scripts/blender/big-catch-fish-atlas.py` from the same folder and paste the printed map into `SPRITE_RECTS`.
- The title screen uses its own cartoon picture (`dist/big-catch/title.webp`, `title-mobile.webp`): the game's Sunny Lake art with the Blender golden trout leaping on the line. The More Games card keeps its photo cover like the other games.
- Fish shadows under the water are drawn darker so players can find the fish to steer toward.

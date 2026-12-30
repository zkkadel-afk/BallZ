# Ball Pet room made in Blender (a try)

Ball Pet's room is a picture made with free, scripted Blender (`dist/pet/room-blender.jpg`), live since Dec 30, 2026.

- `scripts/blender/ball-pet-room.py` builds the inside of Ball2 (blue half, green seam band with windows and moss, red half, plaster walls, rugs at both poles) with the same furniture the game draws in code (window nook with cushions, shelf with a book and a leaf, two small windows, lantern, toy ball, sprouting pot, floor cushion), lights it, and renders one panorama from the middle of the ball with Cycles. About 10 minutes on a 4-core CPU at 4096×2048.
- `scripts/blender/ball-pet-room-remap.py` turns Blender's panorama layout into three.js sphere layout.
- Run with Blender 5.3 as a Python module (`pip install bpy`, Python 3.13):
  `python -c "import sys;sys.argv=['x','--','room.png','4096','24'];exec(open('scripts/blender/ball-pet-room.py').read())"` then
  `python scripts/blender/ball-pet-room-remap.py room.png room-blender.jpg 80`
- `dist/pet/pet-scene.js` takes a `roomMap` picture: the room sphere shows it as is (its light is baked in) and only the swing is built in 3D. Without `roomMap` the room is drawn in code as today.

Cost: one 4096×2048 JPEG of about 380 KB, loaded when Ball Pet opens (the old code-drawn room downloaded nothing). Furniture baked into the picture looks painted onto the wall rather than standing out, because the picture is seen from the middle of the ball.

## A room and a look for every pet (preview, Dec 30, 2026)

- `ball-pet-room.py` takes a theme: `dragon` (den: stone walls, torches, treasure, nest), `jelly` (bubble lagoon: portholes, seaweed, shells), `hamster` (snug burrow: wheel, tunnel, hay, seeds), `robot` (workshop: gears, screens, bolts, charging dock), `puppy` (star base: stars, planets, rocket, moon bed). Walls keep Ball2's blue, green and red. Rendered at 3072 with 40 samples, saved as `dist/pet/room-<pet>.jpg` at width 2560, quality 72. Only the picked pet's room loads.
- `ball-pet-matcaps.py` renders five lit balls (clay, fur, gloss, metal, jelly) as `dist/pet/matcap-*.jpg` (about 5 KB each). `pet-scene.js` `petLook` shades each pet part with the matching one, tinted with the part's colour, so pets keep their live shapes, moves and faces.
- `docs/ball-pet-pets/preview/` compares today with the new rooms and look, pet by pet.

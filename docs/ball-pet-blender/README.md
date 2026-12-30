# Ball Pet room made in Blender (a try)

A test of free, scripted Blender for Ball Pet's room. The live game is unchanged: nothing here is merged.

- `scripts/blender/ball-pet-room.py` builds the inside of Ball2 (blue half, green seam band with windows and moss, red half, plaster walls, rugs at both poles) with the same furniture the game draws in code (window nook with cushions, shelf with a book and a leaf, two small windows, lantern, toy ball, sprouting pot, floor cushion), lights it, and renders one panorama from the middle of the ball with Cycles. About 10 minutes on a 4-core CPU at 4096×2048.
- `scripts/blender/ball-pet-room-remap.py` turns Blender's panorama layout into three.js sphere layout.
- Run with Blender 5.3 as a Python module (`pip install bpy`, Python 3.13):
  `python -c "import sys;sys.argv=['x','--','room.png','4096','24'];exec(open('scripts/blender/ball-pet-room.py').read())"` then
  `python scripts/blender/ball-pet-room-remap.py room.png room-blender.jpg 80`
- `dist/pet/pet-scene.js` takes a `roomMap` picture: the room sphere shows it as is (its light is baked in) and only the swing is built in 3D. Without `roomMap` the room is drawn in code as today.
- `preview/` is a side-by-side page: today's code room on the left, the Blender room on the right, both driven by the same ball moves.

Cost: one 4096×2048 JPEG of about 380 KB, loaded when Ball Pet opens (today's room is drawn in code and downloads nothing). Furniture baked into the picture looks painted onto the wall rather than standing out, because the picture is seen from the middle of the ball.

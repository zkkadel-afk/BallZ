# Big Catch fish made in Blender (a try)

A test of free, scripted Blender for Big Catch art. Nothing here is used by the game yet; `dist/` is unchanged.

- `scripts/blender/big-catch-fish.py` builds one fish from its entry in `dist/big-catch/core.js` (shape, colors, pattern) and renders a transparent PNG with Cycles and a Freestyle outline.
- Run with Blender 5.3 as a Python module (`pip install bpy`, Python 3.13):
  `python -c "import sys,json;sys.argv=['x','--',json.dumps(FISH_ENTRY),'out.png'];exec(open('scripts/blender/big-catch-fish.py').read())"`
- `compare.png`: the current code-drawn fish beside the Blender renders. Each render takes about 4 seconds on a CPU.

If it were adopted, the renders would be pre-made sprites (one image per fish), since the game draws in a 2D canvas and has no 3D engine. That would add about 60 image downloads, which load only when Big Catch opens, and the fish would lose the code-drawn tail wag unless several frames were rendered.

## Whole play screen (Dec 30)

`scripts/blender/big-catch-play-scene.py` builds Sunny Lake in 3D at the live play screen's framing: sky, sun and clouds, the far shore with trees and the cabin, the lake, lily pads, cattails, the dock and rope, the rod and reel, the line and bobber, fish shadows and the cooler with three caught fish (now with mouths). It renders in about 90 seconds at 1600×900 with Cycles on a CPU:
`python -c "import sys;sys.argv=['x','--','fish.json','out.png','1600','96'];exec(open('scripts/blender/big-catch-play-scene.py').read())"` where `fish.json` is `JSON.stringify(Core.FISH)`.

`play-screen-compare.png` shows the live screen above the Blender mockup, both with the same HUD drawn on top for comparison.

## The mix (Dec 30)

`scripts/blender/big-catch-fish-sprite.py` renders one fish with a mouth as a transparent picture. `mix-catch-card.png` shows the live lake with those pictures in the cooler and on the catch card, above the live game as it is today.

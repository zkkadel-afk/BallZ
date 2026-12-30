"""Turn Blender's equirectangular panorama into three.js SphereGeometry layout.
Blender column u_b and three.js column u_t point the same way when u_t = 0.25 - u_b (mod 1).
Usage: python ball-pet-room-remap.py in.png out.jpg [quality] [width]
The per-pet rooms use quality 72 at width 2560 (about 160-360 KB each)."""
import sys;from PIL import Image;import numpy as np
src=np.asarray(Image.open(sys.argv[1]).convert('RGB'));h,w,_=src.shape
ut=(np.arange(w)+.5)/w;ub=(0.25-ut)%1.0;cols=np.minimum((ub*w).astype(int),w-1)
im=Image.fromarray(src[:,cols])
if len(sys.argv)>4:W=int(sys.argv[4]);im=im.resize((W,W//2),Image.LANCZOS)
im.save(sys.argv[2],quality=int(sys.argv[3]) if len(sys.argv)>3 else 85,optimize=True,progressive=True)

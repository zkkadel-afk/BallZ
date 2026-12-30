"""Ball Pet room, made with scripted Blender (free, no outside assets).
Builds the inside of Ball2 (blue half, green seam band, red half, plaster walls)
with the same furniture the game draws in code (pet-scene.js furnish()), then
renders an equirectangular panorama from the middle of the ball. The game maps
that picture onto the room sphere, so the room still turns with the ball; the
pet, the swing, the lime seam ring and the fairy lights stay drawn in code.
Run:  python -c "import sys;sys.argv=['x','--','out.png','4096','64'];exec(open('scripts/blender/ball-pet-room.py').read())"
Output is in Blender's panorama layout; scripts/blender/ball-pet-room-remap.py
turns it into three.js sphere layout. """
import bpy, math, random, sys
from mathutils import Vector, Matrix, Euler
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
OUT=args[0] if args else '/tmp/ball-pet-room.png'; W=int(args[1]) if len(args)>1 else 1024; SAMPLES=int(args[2]) if len(args)>2 else 32
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
C4=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))  # three.js (Y up) -> Blender (Z up)
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple([x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]+[1])
def clay(name,color,rough=.85,emit=None,strength=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(color);b.inputs['Roughness'].default_value=rough
    if emit:b.inputs['Emission Color'].default_value=lin(emit);b.inputs['Emission Strength'].default_value=strength
    return m
def wall_dir(lat,lon):
    a=math.radians(lat);o=math.radians(lon);return Vector((math.cos(a)*math.sin(o),math.sin(a),math.cos(a)*math.cos(o)))
def group(lat,lon,inset=.012,size=1.4):
    p=wall_dir(lat,lon)*(1-inset);z=(-p).normalized();up=Vector((0,1,0))
    x=up.cross(z);x=x.normalized() if x.length>1e-4 else Vector((1,0,0));y=z.cross(x)
    R=Matrix((x,y,z)).transposed().to_4x4()
    return Matrix.Translation(p)@R@Matrix.Scale(size,4)
def part(prim,G,mat,pos=(0,0,0),rot=(0,0,0),scl=(1,1,1),smooth=True,**kw):
    getattr(bpy.ops.mesh,'primitive_'+prim+'_add')(**kw);o=bpy.context.object
    if smooth and prim not in('cube','circle'):bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    S=Matrix.Diagonal((*scl,1));Rl=Euler(rot,'ZYX').to_matrix().to_4x4()
    o.matrix_world=C4@G@Matrix.Translation(pos)@Rl@S
    return o
def sphere(G,mat,r,**k):return part('uv_sphere',G,mat,radius=r,segments=32,ring_count=16,**k)

# ---------------- the walls: inside of the ball ----------------
bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=192,ring_count=96);shell=bpy.context.object;bpy.ops.object.shade_smooth()
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.normals_make_consistent(inside=True);bpy.ops.object.mode_set(mode='OBJECT')
m=bpy.data.materials.new('walls');m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N['Principled BSDF']
tc=N.new('ShaderNodeTexCoord');sep=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Object'],sep.inputs[0])
ramp=N.new('ShaderNodeValToRGB');ramp.color_ramp.interpolation='CONSTANT';L.new(sep.outputs['Z'],ramp.inputs[0])
mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=-1;mr.inputs[2].default_value=1;L.new(sep.outputs['Z'],mr.inputs[0]);L.new(mr.outputs[0],ramp.inputs[0])
el=ramp.color_ramp.elements
def stop(z,c):
    e=el.new((z+1)/2);e.color=lin(c)
el[0].position=0;el[0].color=lin('#ffcdb8')        # floor rug (red pole)
el[1].position=1;el[1].color=lin('#6d9bff')        # ceiling rug (blue pole)
stop(-.985,'#ffb9a4');stop(-.975,'#ffcdb8');stop(-.962,'#f8b2a2')  # rug stripes
stop(-.95,'#e85068')                                # red half
s9=math.sin(math.radians(9));stop(-s9,'#7fd23a');stop(s9,'#2e62dc')  # green band, blue half
stop(.95,'#5f8ff5');stop(.962,'#6d9bff');stop(.975,'#5687f5')
# plaster: soft noise in colour and a little bump
noise=N.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=38;noise.inputs['Detail'].default_value=6;L.new(tc.outputs['Object'],noise.inputs['Vector'])
mix=N.new('ShaderNodeMix');mix.data_type='RGBA';mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.16
nr=N.new('ShaderNodeMapRange');nr.inputs[1].default_value=.3;nr.inputs[2].default_value=.7;nr.inputs[3].default_value=.82;nr.inputs[4].default_value=1.12;L.new(noise.outputs['Fac'],nr.inputs[0])
cmb=N.new('ShaderNodeCombineColor');L.new(nr.outputs[0],cmb.inputs[0]);L.new(nr.outputs[0],cmb.inputs[1]);L.new(nr.outputs[0],cmb.inputs[2])
L.new(ramp.outputs[0],mix.inputs[6]);L.new(cmb.outputs[0],mix.inputs[7]);mix.inputs[0].default_value=1;L.new(mix.outputs[2],b.inputs['Base Color'])
bump=N.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.004;L.new(noise.outputs['Fac'],bump.inputs['Height']);L.new(bump.outputs['Normal'],b.inputs['Normal'])
b.inputs['Roughness'].default_value=.92
shell.data.materials.append(m)
shell.matrix_world=Matrix.Identity(4)  # object Z = Blender up = the blue pole

# ---------------- carved rings, like the ball's own details ----------------
for lat,lon,c in [(34,30,'#1d3f9e'),(22,150,'#1d3f9e'),(44,260,'#1d3f9e'),(-30,70,'#b13650'),(-24,250,'#b13650'),(-40,330,'#b13650')]:
    G=group(lat,lon,inset=.004,size=1);mm=clay('ring',c)
    part('torus',G,mm,major_radius=.055,minor_radius=.007);part('torus',G,mm,major_radius=.028,minor_radius=.006);sphere(G,mm,.01)

# ---------------- green seam band: windows, moss and vines ----------------
frame=clay('bandframe','#4f9a25');glow=clay('daylight','#fbffe8',.5,'#f4ffd8',.8)
for k in range(12):
    G=group(0,(k+.5)*30,inset=.006,size=1)
    part('cube',G,frame,pos=(0,0,0),scl=(.062,.047,.006));part('cube',G,glow,pos=(0,0,.004),scl=(.05,.036,.004))
moss=[clay('moss1','#4c9a26'),clay('moss2','#86d83e')]
for i in range(150):
    lat=random.choice((-9,9))+random.uniform(-1,1);G=group(lat,random.uniform(0,360),inset=.002,size=1)
    sphere(G,random.choice(moss),1,scl=(random.uniform(.012,.03),random.uniform(.006,.012),.006))
vine=clay('vine','#3f8f2f');leaf=clay('leaf','#63c64a')
for i in range(26):
    top=random.random()<.5;lon=random.uniform(0,360)
    for j in range(5):
        lat=(9+j*1.6)*(1 if top else -1);G=group(lat,lon+math.sin(j)*1.2,inset=.003,size=1)
        sphere(G,vine,1,scl=(.004,.012,.003))
    G=group((9+5*1.6)*(1 if top else -1),lon,inset=.004,size=1);sphere(G,leaf,1,scl=(.014,.008,.004),rot=(0,0,.6))

# ---------------- furniture (same places as pet-scene.js furnish()) ----------------
wood=clay('wood','#9a6a3f',.7);woodDark=clay('woodDark','#6d4526',.7);frameBlue=clay('frame','#14307f',.6)
sky=clay('sky','#dff3c0',.6,'#e8f8cc',.9)
# 1. round window with a cushion nook
G=group(30,215)
part('circle',G,sky,pos=(0,0,-.005),vertices=48,radius=.15,fill_type='NGON')
part('torus',G,frameBlue,major_radius=.155,minor_radius=.024)
sphere(G,clay('cushion','#5d86e8'),.09,pos=(0,-.12,.04),scl=(1.7,.42,.75))
cush=clay('cush2','#86a8f5');sphere(G,cush,.05,pos=(-.06,-.085,.06),scl=(1.2,.8,.8));sphere(G,cush,.05,pos=(.06,-.088,.06),scl=(1.25,.75,.8))
# 2. shelf with a book and a leaf
G=group(24,148)
part('cube',G,wood,pos=(0,0,.04),scl=(.15,.012,.04));part('cube',G,woodDark,pos=(0,-.016,.04),scl=(.15,.005,.04))
part('cube',G,clay('pages','#f1e3c6'),pos=(-.06,.028,.045),scl=(.055,.016,.0325));part('cube',G,clay('cover','#c94f6d'),pos=(-.06,.046,.045),scl=(.056,.005,.0335))
sphere(G,leaf,.045,pos=(.07,.03,.05),scl=(1.4,.25,.7),rot=(0,0,.6))
# 3. two small round windows
for lat,lon in [(36,95),(40,300)]:
    G=group(lat,lon);part('circle',G,sky,pos=(0,0,-.004),vertices=40,radius=.09,fill_type='NGON');part('torus',G,frameBlue,major_radius=.094,minor_radius=.018)
# 4. warm lantern
G=group(52,175);sphere(G,clay('lamp','#ffe27a',.4,'#ffcf4a',14),.035,pos=(0,0,.04))
part('cylinder',G,woodDark,pos=(0,.04,.04),rot=(math.pi/2,0,0),radius=.016,depth=.03,vertices=12)
lp=(C4@G@Vector((0,0,.12)).to_4d()).to_3d()
bpy.ops.object.light_add(type='POINT',location=lp);li=bpy.context.object;li.visible_camera=False;li.data.energy=6;li.data.color=lin('#ffcf8a')[:3];li.data.shadow_soft_size=.05
# 5. toys on the red floor
G=group(-42,232);sphere(G,clay('toy','#ffd44f',.6),.045,pos=(0,0,.04));part('torus',G,clay('toyband','#ff8a3c',.6),pos=(0,0,.04),rot=(0,math.pi/2,0),major_radius=.046,minor_radius=.008)
G=group(-38,128);part('cylinder',G,clay('pot','#a8532f'),pos=(0,0,.045),rot=(math.pi/2,0,0),radius=.04,depth=.07,vertices=24)
for x,rz in [(-.015,.5),(.015,-.5),(0,0)]:sphere(G,leaf,.022,pos=(x,.06,.045),scl=(.55,1.4,.4),rot=(0,0,rz))
G=group(-30,300);sphere(G,clay('floorcush','#ffb3a0'),.08,pos=(0,0,.03),scl=(1.5,1.1,.4))

# ---------------- light ----------------
for loc,e,c in [((0,.25,.2),42,'#fff4e6'),((0,-.4,-.1),10,'#ffd9d0')]:
    bpy.ops.object.light_add(type='POINT',location=(C4@Vector(loc).to_4d()).to_3d());l=bpy.context.object;l.visible_camera=False;l.data.energy=e;l.data.color=lin(c)[:3];l.data.shadow_soft_size=.6
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[1].default_value=0

# ---------------- camera: a panorama from the middle of the ball ----------------
bpy.ops.object.camera_add(location=(0,0,0));cam=bpy.context.object;sc.camera=cam
cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR';cam.rotation_euler=(math.pi/2,0,0)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SAMPLES;sc.cycles.use_denoising=True
sc.cycles.max_bounces=6;sc.view_settings.view_transform='Standard';sc.view_settings.look='None';sc.view_settings.exposure=-.15
sc.render.resolution_x=W;sc.render.resolution_y=W//2;sc.render.image_settings.file_format='PNG'
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)
print('rendered',OUT)

"""Ball Pet room, made with scripted Blender (free, no outside assets).
Builds the inside of Ball2 (blue half, green seam band, red half, plaster walls)
with the same furniture the game draws in code (pet-scene.js furnish()), then
renders an equirectangular panorama from the middle of the ball. The game maps
that picture onto the room sphere, so the room still turns with the ball; the
pet, the swing, the lime seam ring and the fairy lights stay drawn in code.
Each pet can have its own room: pass a theme (cozy, dragon, jelly, hamster,
robot, puppy). The walls keep Ball2's colours so up and down still read; the
furniture, wall finish and lights change.
Run:  python -c "import sys;sys.argv=['x','--','out.png','4096','64','dragon'];exec(open('scripts/blender/ball-pet-room.py').read())"
Output is in Blender's panorama layout; scripts/blender/ball-pet-room-remap.py
turns it into three.js sphere layout. """
import bpy, math, random, sys
from mathutils import Vector, Matrix, Euler
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
OUT=args[0] if args else '/tmp/ball-pet-room.png'; W=int(args[1]) if len(args)>1 else 1024; SAMPLES=int(args[2]) if len(args)>2 else 32
THEME=args[3] if len(args)>3 else 'cozy'
SCALE=1 if THEME=='cozy' else 1.35  # themed props are a bit bigger so each room reads at a glance
# wall colours per theme: still Ball2's blue / green / red, in that room's mood
PAL={'cozy':('#2e62dc','#e85068','#6d9bff','#ffcdb8'),'dragon':('#2b3c9a','#c63a4c','#5a5f86','#8a5a4a'),'jelly':('#1e7ed6','#ff6b78','#7fd8ff','#ffe2c4'),
     'hamster':('#3d6fe0','#e5604e','#e8c27a','#d9a86a'),'robot':('#3460b8','#d6485a','#8fa3c4','#9aa6b8'),'puppy':('#1d2c86','#e04a78','#2a2f7a','#c6a8ff')}[THEME]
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
    size*=SCALE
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
el[0].position=0;el[0].color=lin(PAL[3])        # floor rug (red pole)
el[1].position=1;el[1].color=lin(PAL[2])        # ceiling rug (blue pole)
stop(-.985,PAL[3]);stop(-.975,PAL[3]);stop(-.962,PAL[3])  # rug stripes
stop(-.95,PAL[1])                                # red half
s9=math.sin(math.radians(9));stop(-s9,'#7fd23a');stop(s9,PAL[0])  # green band, blue half
stop(.95,PAL[2]);stop(.962,PAL[2]);stop(.975,PAL[2])
# plaster: soft noise in colour and a little bump
noise=N.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=38;noise.inputs['Detail'].default_value=6;L.new(tc.outputs['Object'],noise.inputs['Vector'])
mix=N.new('ShaderNodeMix');mix.data_type='RGBA';mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.16
nr=N.new('ShaderNodeMapRange');nr.inputs[1].default_value=.3;nr.inputs[2].default_value=.7;nr.inputs[3].default_value=.82;nr.inputs[4].default_value=1.12;L.new(noise.outputs['Fac'],nr.inputs[0])
cmb=N.new('ShaderNodeCombineColor');L.new(nr.outputs[0],cmb.inputs[0]);L.new(nr.outputs[0],cmb.inputs[1]);L.new(nr.outputs[0],cmb.inputs[2])
L.new(ramp.outputs[0],mix.inputs[6]);L.new(cmb.outputs[0],mix.inputs[7]);mix.inputs[0].default_value=1;L.new(mix.outputs[2],b.inputs['Base Color'])
bump=N.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.004;L.new(noise.outputs['Fac'],bump.inputs['Height']);L.new(bump.outputs['Normal'],b.inputs['Normal'])
b.inputs['Roughness'].default_value=.92
# each theme's wall finish: stones for the dragon, metal panels for the robot, smooth water for the jelly
if THEME in('dragon','robot'):
    br=N.new('ShaderNodeTexBrick');uvm=N.new('ShaderNodeMapping');uvm.inputs['Scale'].default_value=(6,3,1);L.new(tc.outputs['UV'],uvm.inputs['Vector']);L.new(uvm.outputs[0],br.inputs['Vector'])
    br.inputs['Scale'].default_value=7 if THEME=='dragon' else 5;br.inputs['Mortar Size'].default_value=.03 if THEME=='dragon' else .012
    br.inputs['Color1'].default_value=(1,1,1,1);br.inputs['Color2'].default_value=(.86,.86,.86,1) if THEME=='dragon' else (.94,.94,.94,1);br.inputs['Mortar'].default_value=(.55,.55,.55,1)
    m2=N.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs[0].default_value=1
    L.new(mix.outputs[2],m2.inputs[6]);L.new(br.outputs['Color'],m2.inputs[7]);L.new(m2.outputs[2],b.inputs['Base Color'])
    L.new(br.outputs['Fac'],bump.inputs['Height']);bump.inputs['Strength'].default_value=.5
    if THEME=='robot':b.inputs['Metallic'].default_value=.35;b.inputs['Roughness'].default_value=.45
elif THEME=='jelly':bump.inputs['Strength'].default_value=.06;b.inputs['Roughness'].default_value=.5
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

# ---------------- furniture: one set per theme ----------------
wood=clay('wood','#9a6a3f',.7);woodDark=clay('woodDark','#6d4526',.7);frameBlue=clay('frame','#14307f',.6)
sky=clay('sky','#dff3c0',.6,'#e8f8cc',.9)
def point_light(G,pos,energy,color,soft=.05):
    lp=(C4@G@Vector(pos).to_4d()).to_3d();bpy.ops.object.light_add(type='POINT',location=lp);li=bpy.context.object;li.visible_camera=False;li.data.energy=energy;li.data.color=lin(color)[:3];li.data.shadow_soft_size=soft
def cozy():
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



def emit(name,color,strength,base=None,rough=.4):return clay(name,base or color,rough,color,strength)
def star(G,mat,r,pos,depth=.012,rot=0):
    o=part('cylinder',G,mat,pos=pos,rot=(math.pi/2,0,rot),radius=r,depth=depth,vertices=10,smooth=False)
    for i,v in enumerate(o.data.vertices):
        if i%2: v.co.x*=.45; v.co.y*=.45
    return o

def dragon():
    # Dragon's den: stone walls, a treasure pile, torches, a castle window, a nest and a shield
    stone=clay('stone','#8f8a9e',.9);gold=clay('gold','#ffc93a',.25);gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.8
    G=group(30,215)  # arched castle window with a straw seat
    part('circle',G,clay('dusk','#ffd08a',.6,'#ffb85a',1.1),pos=(0,0,-.005),vertices=48,radius=.14,fill_type='NGON')
    for i in range(14):
        a=math.pi*2*i/14;sphere(G,stone,.03,pos=(math.cos(a)*.165,math.sin(a)*.165,.01),scl=(1.1,.9,.6))
    for x in (-.05,0,.05):part('cube',G,woodDark,pos=(x,0,.004),scl=(.006,.14,.006))
    sphere(G,clay('straw','#e8b64c'),.09,pos=(0,-.13,.04),scl=(1.7,.4,.75))
    G=group(24,148)  # shield with a flame badge
    part('cylinder',G,clay('shield','#b0283f',.6),pos=(0,0,.02),rot=(math.pi/2,0,0),radius=.085,depth=.02,vertices=40)
    part('torus',G,gold,pos=(0,0,.03),major_radius=.085,minor_radius=.01)
    sphere(G,clay('flame','#ffb02e',.5,'#ff8a1e',1.5),.03,pos=(0,0,.035),scl=(.8,1.3,.4))
    for lat,lon in [(36,95),(40,300),(50,160)]:  # torches with real warm light
        G=group(lat,lon,size=1.2)
        part('cylinder',G,woodDark,pos=(0,-.03,.035),rot=(math.pi/2-.4,0,0),radius=.012,depth=.09,vertices=10)
        sphere(G,emit('fire','#ffb43a',18),.024,pos=(0,.025,.055),scl=(1,1.4,1))
        point_light(G,(0,.03,.12),4,'#ff9a4a')
    G=group(-40,232,size=1.5)  # treasure: coins and gems
    for i in range(46):
        r=random.uniform(0,.08);a=random.uniform(0,6.28)
        part('cylinder',G,gold,pos=(math.cos(a)*r,math.sin(a)*r*.7,.01+random.uniform(0,.03)*(1-r/.08)),rot=(random.uniform(-.6,.6),random.uniform(-.6,.6),0),radius=.014,depth=.004,vertices=16)
    for c in ('#5ee0ff','#ff4f8a','#7dff6a','#b07cff'):
        part('ico_sphere',G,clay('gem'+c,c,.1),pos=(random.uniform(-.05,.05),random.uniform(-.03,.03),.045),scl=(1,1,1),smooth=False,radius=.016,subdivisions=1)
    part('cube',G,woodDark,pos=(.1,.03,.035),scl=(.04,.03,.03));part('cube',G,gold,pos=(.1,.03,.067),scl=(.042,.004,.032))
    G=group(-30,300)  # nest with a spotted egg
    part('torus',G,clay('nest','#c69a52',.95),pos=(0,0,.03),major_radius=.07,minor_radius=.028)
    sphere(G,clay('egg','#fff1d6',.5),.04,pos=(0,0,.05),scl=(1,1.25,1))
    for i in range(5):sphere(G,clay('spot','#9b6bff',.5),.009,pos=(random.uniform(-.02,.02),random.uniform(-.03,.03),.088))
    G=group(-38,128)  # bone-white rock pile
    for i in range(5):sphere(G,stone,.03,pos=(random.uniform(-.05,.05),random.uniform(-.03,.03),.02),scl=(1.2,.9,.8))

def jelly():
    # Bubble lagoon: portholes, seaweed, shells, a starfish and bubbles on the walls
    brass=clay('brass','#d9a441',.3);brass.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.7
    sea=clay('sea','#4fd8e8',.4,'#3ac7da',.9)
    for lat,lon,r in [(30,215,.15),(36,95,.09),(40,300,.09)]:
        G=group(lat,lon);part('circle',G,sea,pos=(0,0,-.005),vertices=48,radius=r,fill_type='NGON');part('torus',G,brass,major_radius=r+.005,minor_radius=.02)
        for i in range(8):a=6.28*i/8;sphere(G,brass,.008,pos=(math.cos(a)*(r+.005),math.sin(a)*(r+.005),.02))
        for i in range(4):sphere(G,clay('fishy','#ff9a3c',.5),.012,pos=(random.uniform(-r*.6,r*.6),random.uniform(-r*.6,r*.6),-.002),scl=(1.6,1,.4))
    bub=bpy.data.materials.new('bubble');bub.use_nodes=True;bb=bub.node_tree.nodes['Principled BSDF']
    bb.inputs['Base Color'].default_value=(.85,1,1,1);bb.inputs['Roughness'].default_value=.05;bb.inputs['Transmission Weight'].default_value=.9;bb.inputs['Coat Weight'].default_value=1;bb.inputs['Emission Color'].default_value=lin('#bffcff');bb.inputs['Emission Strength'].default_value=.15
    for i in range(90):
        lat=random.uniform(14,80);G=group(lat,random.uniform(0,360),inset=.01,size=1);sphere(G,bub,random.uniform(.008,.025),pos=(0,0,.01))
    weeds=[clay('weed1','#2fa85a'),clay('weed2','#57d36a')]
    for lon in range(0,360,24):
        lon+=random.uniform(-6,6);m=random.choice(weeds)
        for j in range(7):
            G=group(-62+j*4.2,lon+math.sin(j*.9)*2.5,inset=.006,size=1);sphere(G,m,1,scl=(.012,.026,.008))
    G=group(-40,232,size=1.5)  # shells and a starfish
    star(G,clay('starfish','#ff7a5c',.6),.05,(0,0,.012))
    for x,c in [(.08,'#ffd6e6'),(-.07,'#fff1c4')]:
        sphere(G,clay('shell'+c,c,.4),.03,pos=(x,.02,.012),scl=(1.2,1,.5))
        for k in range(5):part('cube',G,clay('shellline','#e8a0b8'),pos=(x-.02+k*.01,.02,.025),scl=(.002,.025,.002))
    G=group(-38,128)  # coral
    for i in range(6):
        sphere(G,clay('coral','#ff6fa8',.6),.014,pos=(random.uniform(-.03,.03),.02+i*.012,.04),scl=(1,2.2,1),rot=(0,0,random.uniform(-.7,.7)))
    G=group(-30,300)  # a big clam bed
    sphere(G,clay('clam','#b59cff',.5),.08,pos=(0,0,.02),scl=(1.5,1.1,.4));sphere(G,clay('pearl','#ffffff',.15),.025,pos=(0,.01,.05))
    G=group(24,148)  # glowing jelly lamp
    sphere(G,emit('jelly lamp','#7ffff0',6,'#c9fff8'),.04,pos=(0,0,.045),scl=(1,.8,1))
    for x in (-.02,0,.02):sphere(G,emit('tendril','#7ffff0',3),.006,pos=(x,-.05,.045),scl=(1,4,1))
    point_light(G,(0,0,.12),5,'#9ff6ff')
    G=group(52,175);sphere(G,emit('sun','#fff6c8',10),.035,pos=(0,0,.04));point_light(G,(0,0,.12),5,'#fff0c0')

def hamster():
    # Snug burrow: a running wheel, a tunnel, a hay bed, seeds, a water bottle and a ladder
    G=group(30,215)  # the exercise wheel
    wheelc=clay('wheel','#ff8a3c',.5)
    part('torus',G,wheelc,pos=(0,0,.05),major_radius=.14,minor_radius=.012)
    part('torus',G,wheelc,pos=(0,0,.09),major_radius=.14,minor_radius=.012)
    for i in range(18):a=6.28*i/18;part('cylinder',G,clay('rung','#ffd08a',.5),pos=(math.cos(a)*.14,math.sin(a)*.14,.07),radius=.005,depth=.04,vertices=8)
    for i in range(6):a=6.28*i/6;part('cube',G,wheelc,pos=(math.cos(a)*.07,math.sin(a)*.07,.05),rot=(0,0,a),scl=(.07,.006,.004))
    part('cylinder',G,woodDark,pos=(0,0,.025),rot=(0,0,0),radius=.016,depth=.05,vertices=12)
    G=group(40,300)  # tunnel hole
    part('circle',G,clay('dark','#2a1408',.9),pos=(0,0,-.003),vertices=40,radius=.085,fill_type='NGON')
    part('torus',G,clay('dirt','#9b6a3a',.95),major_radius=.09,minor_radius=.022)
    G=group(36,95);part('circle',G,sky,pos=(0,0,-.004),vertices=40,radius=.09,fill_type='NGON');part('torus',G,wood,major_radius=.094,minor_radius=.018)
    G=group(24,148)  # water bottle
    part('cylinder',G,clay('bottle','#bfe9ff',.1),pos=(0,.02,.04),radius=.025,depth=.09,vertices=24)
    part('cylinder',G,clay('cap','#4b7cf0',.4),pos=(0,-.035,.04),radius=.012,depth=.03,vertices=12)
    part('cube',G,wood,pos=(0,.08,.02),scl=(.04,.008,.03))
    hay=[clay('hay1','#f2cf68',.95),clay('hay2','#d9ae45',.95)]
    G=group(-30,300,size=1.5)  # hay bed
    for i in range(70):
        a=random.uniform(0,6.28);r=random.uniform(0,.07)
        part('cylinder',G,random.choice(hay),pos=(math.cos(a)*r*1.4,math.sin(a)*r,.015+random.uniform(0,.02)),rot=(math.pi/2,random.uniform(0,3),random.uniform(0,3)),radius=.003,depth=.06,vertices=6)
    G=group(-40,232,size=1.4)  # seed pile in a bowl
    part('cylinder',G,clay('bowl','#4b7cf0',.5),pos=(0,0,.015),rot=(math.pi/2,0,0),radius=.06,depth=.03,vertices=32)
    for i in range(36):
        a=random.uniform(0,6.28);r=random.uniform(0,.05)
        sphere(G,clay('seed','#3b3026',.6) if i%3 else clay('seedw','#efe6d2',.6),.009,pos=(math.cos(a)*r,math.sin(a)*r,.035),scl=(1,1.8,.6),rot=(0,0,random.uniform(0,3)))
    G=group(-38,128)  # carrot
    part('cone',G,clay('carrot','#ff8a2e',.6),pos=(0,0,.03),rot=(0,0,.4),radius1=.02,radius2=0,depth=.1,vertices=16)
    for x in (-.008,.008):sphere(G,leaf,.01,pos=(x-.02,.05,.03),scl=(.6,2,.6),rot=(0,0,.4))
    G=group(52,175);sphere(G,clay('lamp','#ffe27a',.4,'#ffcf4a',14),.035,pos=(0,0,.04));point_light(G,(0,0,.12),6,'#ffcf8a')
    G=group(10,60,size=1)  # little ladder up the wall
    for x in (-.04,.04):part('cube',G,wood,pos=(x,0,.01),scl=(.006,.12,.006))
    for y in range(-5,6,2):part('cube',G,wood,pos=(0,y*.02,.012),scl=(.04,.005,.005))

def robot():
    # Workshop: gears, glowing screens, bolts, a charging dock and a toolbox
    steel=clay('steel','#b8c3d8',.3);steel.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.8
    orange=clay('orange','#ffb02e',.4)
    def gear(G,r,pos,mat):
        part('cylinder',G,mat,pos=pos,rot=(math.pi/2,0,0),radius=r,depth=.015,vertices=32)
        for i in range(12):a=6.28*i/12;part('cube',G,mat,pos=(pos[0]+math.cos(a)*r,pos[1]+math.sin(a)*r,pos[2]),rot=(0,0,a),scl=(.012,.009,.0075))
        part('cylinder',G,clay('hub','#1b2433'),pos=(pos[0],pos[1],pos[2]+.008),rot=(math.pi/2,0,0),radius=r*.3,depth=.01,vertices=16)
    G=group(30,215);gear(G,.1,(0,0,.02),orange);gear(G,.06,(.14,.07,.02),steel);gear(G,.045,(-.12,-.08,.02),steel)
    scr=emit('screen','#62f2ff',2.5,'#0a2030')
    for lat,lon in [(36,95),(40,300)]:
        G=group(lat,lon);part('cube',G,clay('bezel','#1b2433',.3),pos=(0,0,.008),scl=(.1,.07,.008));part('cube',G,scr,pos=(0,0,.017),scl=(.085,.055,.002))
        for k in range(4):part('cube',G,emit('bar','#bafb45',3),pos=(-.06+k*.03,-.02+k*.008,.02),scl=(.008,.02+k*.008,.001))
    G=group(24,148)  # tool rack
    part('cube',G,steel,pos=(0,0,.01),scl=(.15,.05,.006))
    part('cylinder',G,orange,pos=(-.08,-.01,.025),radius=.008,depth=.08,vertices=10);part('cube',G,steel,pos=(-.08,.035,.025),scl=(.02,.01,.006))
    part('cylinder',G,clay('red','#ff4f6a',.4),pos=(.0,-.01,.025),radius=.008,depth=.08,vertices=10);part('torus',G,steel,pos=(0,.04,.025),major_radius=.015,minor_radius=.005)
    part('cylinder',G,clay('blue','#4b7cf0',.4),pos=(.08,-.01,.025),radius=.008,depth=.08,vertices=10)
    for i in range(60):  # bolts in rows on both halves
        lat=random.choice((1,-1))*random.uniform(16,70);G=group(lat,random.uniform(0,360),inset=.004,size=1);sphere(G,steel,.008,pos=(0,0,.002),scl=(1,1,.5))
    G=group(-30,300,size=1.4)  # charging dock
    part('cylinder',G,clay('dock','#2b3647',.3),pos=(0,0,.015),rot=(math.pi/2,0,0),radius=.08,depth=.03,vertices=40)
    part('torus',G,emit('charge','#bafb45',4),pos=(0,0,.032),major_radius=.065,minor_radius=.006)
    point_light(G,(0,0,.1),3,'#bafb45')
    G=group(-40,232,size=1.4)  # toolbox and a battery
    part('cube',G,clay('box','#ff4f6a',.4),pos=(0,0,.03),scl=(.06,.035,.03));part('cube',G,steel,pos=(0,.04,.045),scl=(.03,.004,.004))
    part('cylinder',G,clay('batt','#4b7cf0',.4),pos=(.1,0,.02),rot=(0,math.pi/2,0),radius=.018,depth=.06,vertices=20);part('cylinder',G,steel,pos=(.135,0,.02),rot=(0,math.pi/2,0),radius=.008,depth=.01,vertices=12)
    G=group(-38,128)  # spring
    for k in range(6):part('torus',G,steel,pos=(0,0,.01+k*.012),major_radius=.025,minor_radius=.004)
    G=group(52,175);part('cylinder',G,emit('ceil','#e8f6ff',8),pos=(0,0,.01),rot=(math.pi/2,0,0),radius=.04,depth=.01,vertices=24);point_light(G,(0,0,.12),6,'#e0f4ff')
    for lon in (20,140,260):  # pipes along the seam
        G=group(14,lon,size=1);part('cylinder',G,steel,pos=(0,0,.012),rot=(0,math.pi/2,0),radius=.008,depth=.25,vertices=12)

def puppy():
    # Star base for the space puppy: stars and planets on the blue sky, a rocket, a bone, a moon bed and a food bowl
    for i in range(160):
        lat=random.uniform(14,86);G=group(lat,random.uniform(0,360),inset=.004,size=1)
        sphere(G,emit('st','#fff6c8',random.uniform(2,6)),random.uniform(.003,.007),pos=(0,0,.002))
    for i in range(10):
        lat=random.uniform(18,70);G=group(lat,random.uniform(0,360),inset=.006,size=1);star(G,emit('bigstar','#ffd84a',2.5),.022,(0,0,.006),depth=.006,rot=random.uniform(0,1))
    G=group(30,215)  # ringed planet
    sphere(G,clay('planet','#ff8fd1',.5),.09,pos=(0,0,.04));part('torus',G,clay('pring','#ffe27a',.4),pos=(0,0,.04),rot=(1.1,0,.3),major_radius=.14,minor_radius=.01)
    G=group(40,300);sphere(G,clay('moon','#e8e4ff',.8),.06,pos=(0,0,.03))
    for i in range(4):sphere(G,clay('crater','#bcb4e8',.9),.012,pos=(random.uniform(-.03,.03),random.uniform(-.03,.03),.085),scl=(1,1,.3))
    G=group(36,95);sphere(G,clay('planet2','#7bd4ff',.5),.055,pos=(0,0,.03));sphere(G,clay('land','#63c64a',.6),.03,pos=(.015,.01,.06),scl=(1,.7,.5))
    G=group(24,148,size=1.3)  # rocket
    part('cylinder',G,clay('rocket','#f4f7ff',.3),pos=(0,0,.04),radius=.025,depth=.11,vertices=24)
    part('cone',G,clay('nose','#ff4f6a',.4),pos=(0,.075,.04),rot=(-math.pi/2,0,0),radius1=.025,radius2=0,depth=.04,vertices=24)
    part('circle',G,clay('portw','#7bd4ff',.2,'#7bd4ff',.6),pos=(0,.01,.066),vertices=20,radius=.01,fill_type='NGON')
    for s in (-1,1):part('cone',G,clay('fin','#4b7cf0',.4),pos=(s*.028,-.05,.04),rot=(0,0,s*.5),radius1=.015,radius2=0,depth=.04,vertices=3)
    sphere(G,emit('flame','#ffb02e',8),.016,pos=(0,-.075,.04),scl=(1,1.8,1))
    G=group(-30,300,size=1.4)  # moon-shaped bed
    part('torus',G,clay('bed','#8c66e0',.7),pos=(0,0,.02),major_radius=.065,minor_radius=.03)
    sphere(G,clay('pillow','#ffd84a',.7),.05,pos=(0,0,.02),scl=(1.2,1,.4))
    G=group(-40,232,size=1.4)  # bone toy
    part('cylinder',G,clay('bone','#fff6e6',.6),pos=(0,0,.02),rot=(0,math.pi/2,0),radius=.012,depth=.09,vertices=16)
    for x in (-.045,.045):
        for y in (-.012,.012):sphere(G,clay('bone','#fff6e6',.6),.016,pos=(x,y,.02))
    G=group(-38,128)  # food bowl
    part('cylinder',G,clay('bowl','#ff7fd1',.4),pos=(0,0,.015),rot=(math.pi/2,0,0),radius=.045,depth=.03,vertices=32)
    for i in range(10):sphere(G,clay('kib','#a8532f',.7),.008,pos=(random.uniform(-.03,.03),random.uniform(-.03,.03),.032))
    G=group(52,175);sphere(G,emit('sunlamp','#fff3a0',12),.035,pos=(0,0,.04));point_light(G,(0,0,.12),6,'#fff0c0')

THEMES={'cozy':cozy,'dragon':dragon,'jelly':jelly,'hamster':hamster,'robot':robot,'puppy':puppy}
THEMES[THEME]()

# ---------------- light ----------------
FILL={'dragon':.62,'puppy':.6}.get(THEME,1)
for loc,e,c in [((0,.25,.2),42*FILL,'#fff4e6'),((0,-.4,-.1),10*FILL,'#ffd9d0')]:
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

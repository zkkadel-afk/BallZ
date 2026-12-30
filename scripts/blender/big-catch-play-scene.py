import bpy, bmesh, math, sys, json, random
from mathutils import Vector, Euler
args=sys.argv[sys.argv.index('--')+1:]
FISH=json.loads(open(args[0]).read()); OUT=args[1]; RX=int(args[2]); SAMPLES=int(args[3])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
OUT_COL=bpy.data.collections.new('outlined');sc.collection.children.link(OUT_COL)
def lin(h,a=1):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return (*[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c],a)
def mat(name,color,rough=.5,**kw):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(color) if isinstance(color,str) else color;b.inputs['Roughness'].default_value=rough
    for k,v in kw.items():b.inputs[k].default_value=v
    return m
def link(o,outlined=False):
    for c in o.users_collection:c.objects.unlink(o)
    (OUT_COL if outlined else sc.collection).objects.link(o);return o
def add(prim,mat_=None,outlined=False,smooth=True,**kw):
    getattr(bpy.ops.mesh,'primitive_'+prim+'_add')(**kw);o=bpy.context.object
    if mat_:o.data.materials.append(mat_)
    if smooth:bpy.ops.object.shade_smooth()
    return link(o,outlined)
# ---------------- fish (now with a mouth) ----------------
def make_fish(spec,loc,rot=(0,0,0),scale=1.0,shadow=False):
    col=spec['colors'];shape=spec['shape'];pat=spec['pattern']
    tall={'round':.62,'tall':.78,'classic':.42,'long':.26}.get(shape,.42);h=tall
    parts=[]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1);body=bpy.context.object
    for v in body.data.vertices:
        x,y,z=v.co;t=(x+1)/2;s_=min(1,max(0,t/.62));taper=.3+.7*(s_*s_*(3-2*s_));hump=1+.12*max(0,z)*math.sin(math.pi*t)
        v.co=Vector((x*1.12,y*.32*taper,z*tall*taper*hump))
    bpy.ops.object.shade_smooth();body.modifiers.new('sub','SUBSURF').levels=1;parts.append(body)
    if shadow:
        sm=bpy.data.materials.new('shadow');sm.use_nodes=True;sN=sm.node_tree.nodes;sb=sN['Principled BSDF'];sb.inputs['Base Color'].default_value=lin('#0d4d7a');sb.inputs['Roughness'].default_value=1;sb.inputs['Alpha'].default_value=.72
        body.data.materials.append(sm)
    else:
        m=bpy.data.materials.new('skin');m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;bsdf=N['Principled BSDF'];bsdf.inputs['Roughness'].default_value=.35;bsdf.inputs['Coat Weight'].default_value=.4
        tc=N.new('ShaderNodeTexCoord');sep=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Object'],sep.inputs[0])
        zr=N.new('ShaderNodeMapRange');zr.inputs[1].default_value=-tall;zr.inputs[2].default_value=tall;L.new(sep.outputs['Z'],zr.inputs[0])
        ramp=N.new('ShaderNodeValToRGB');L.new(zr.outputs[0],ramp.inputs[0])
        ramp.color_ramp.elements[0].position=.32;ramp.color_ramp.elements[0].color=lin(col[1]);ramp.color_ramp.elements[1].position=.58;ramp.color_ramp.elements[1].color=lin(col[0])
        mix=N.new('ShaderNodeMix');mix.data_type='RGBA';L.new(ramp.outputs[0],mix.inputs[6]);mix.inputs[7].default_value=lin(col[3]);fac=None
        if pat in('bands','clown','tang','stripe'):
            w=N.new('ShaderNodeTexWave');w.wave_type='BANDS';w.bands_direction='X';w.inputs['Scale'].default_value={'bands':1.6,'clown':.62,'tang':.4,'stripe':1.1}[pat];L.new(tc.outputs['Object'],w.inputs['Vector'])
            r2=N.new('ShaderNodeValToRGB');r2.color_ramp.interpolation='CONSTANT';r2.color_ramp.elements[0].color=(0,0,0,1);r2.color_ramp.elements[1].position=.8;L.new(w.outputs['Fac'],r2.inputs[0]);fac=r2.outputs[0]
        elif pat in('trout','spots','speckle'):
            vo=N.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=5.5;L.new(tc.outputs['Object'],vo.inputs['Vector'])
            r2=N.new('ShaderNodeValToRGB');r2.color_ramp.interpolation='CONSTANT';r2.color_ramp.elements[0].color=(1,1,1,1);r2.color_ramp.elements[1].position=.16;r2.color_ramp.elements[1].color=(0,0,0,1);L.new(vo.outputs['Distance'],r2.inputs[0]);fac=r2.outputs[0]
        if fac:L.new(fac,mix.inputs[0])
        else:mix.inputs[0].default_value=0
        L.new(mix.outputs[2],bsdf.inputs['Base Color']);body.data.materials.append(m)
    fm=bpy.data.materials['shadow'] if shadow else mat('fin',lin(col[2]),.5)
    def fin(pts,thick=.03,y=0):
        me=bpy.data.meshes.new('fin');bm=bmesh.new();bm.faces.new([bm.verts.new(Vector(p)) for p in pts]);bm.to_mesh(me);bm.free()
        o=bpy.data.objects.new('fin',me);sc.collection.objects.link(o);o.location.y=y
        o.modifiers.new('s','SOLIDIFY').thickness=thick;o.modifiers['s'].offset=0;o.modifiers.new('sub','SUBSURF').levels=2;o.data.materials.append(fm);parts.append(o);return o
    fin([(-.8,0,h*.14),(-1.62,0,max(.5,h*1.25)),(-1.38,0,0),(-1.62,0,-max(.5,h*1.25)),(-.8,0,-h*.14)],y=.02)
    fin([(-.6,0,h*.5),(.35,0,h*.75),(.1,0,h*1.6),(-.62,0,h*1.25)],y=.02)
    fin([(-.4,0,-h*.5),(.05,0,-h*.65),(-.3,0,-h*1.15)],y=.02)
    p=fin([(.35,0,0),(.0,0,.12),(-.12,0,-.14)],.02,-.27);p.rotation_euler.x=math.radians(-12)
    if not shadow:
        em=mat('eye',(1,1,1,1),.15);pm=mat('pupil',(0.01,0.01,0.015,1),.05);lip=mat('lip',lin(col[3]) if pat!='clown' else (0.05,0.02,0.01,1),.4)
        for (r,l,m_,sy) in [(.17,(.72,-.17,h*.28),em,.6),(.1,(.77,-.25,h*.27),pm,.6),(.035,(.8,-.31,h*.33),em,1)]:
            for side in (1,-1):
                bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(l[0],l[1]*side,l[2]));o=bpy.context.object;o.scale.y=sy;o.data.materials.append(m_);bpy.ops.object.shade_smooth();parts.append(o)
        # the mouth: a curved lip line at the nose, with a dark open corner
        cu=bpy.data.curves.new('mouth','CURVE');cu.dimensions='3D';cu.bevel_depth=.028;cu.bevel_resolution=4
        sp=cu.splines.new('BEZIER');sp.bezier_points.add(2)
        pts=[(1.06,-.08,-h*.02),(1.0,-.15,-h*.13),(.86,-.17,-h*.15)]
        for bp,pt in zip(sp.bezier_points,pts):bp.co=pt;bp.handle_left_type=bp.handle_right_type='AUTO'
        mo=bpy.data.objects.new('mouth',cu);sc.collection.objects.link(mo);mo.data.materials.append(pm);parts.append(mo)
        cu2=cu.copy();mo2=bpy.data.objects.new('mouth2',cu2);sc.collection.objects.link(mo2);mo2.scale.y=-1;parts.append(mo2)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.07,location=(1.08,-.0,-h*.03));o=bpy.context.object;o.scale=(.6,1.6,1);o.data.materials.append(lip);bpy.ops.object.shade_smooth();parts.append(o)
    root=bpy.data.objects.new('fish',None);sc.collection.objects.link(root)
    for o in parts:o.parent=root;link(o,not shadow)
    root.location=loc;root.rotation_euler=rot;root.scale=(scale,scale,scale);return root
# ---------------- world: a real sky with the sun up and to the right ----------------
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;WLk=w.node_tree.links
tco=N.new('ShaderNodeTexCoord');sxyz=N.new('ShaderNodeSeparateXYZ');WLk.new(tco.outputs['Generated'],sxyz.inputs[0])
gr=N.new('ShaderNodeValToRGB');WLk.new(sxyz.outputs['Z'],gr.inputs[0])
gr.color_ramp.elements[0].position=.5;gr.color_ramp.elements[0].color=lin('#c8ecff');gr.color_ramp.elements[1].position=.7;gr.color_ramp.elements[1].color=lin('#2a98f2')
WLk.new(gr.outputs[0],N['Background'].inputs[0]);N['Background'].inputs[1].default_value=1.0
sunm=bpy.data.materials.new('sundisc');sunm.use_nodes=True;sn=sunm.node_tree.nodes;sn.remove(sn['Principled BSDF']);em_=sn.new('ShaderNodeEmission');em_.inputs[0].default_value=lin('#fff4b0');em_.inputs[1].default_value=6;sunm.node_tree.links.new(em_.outputs[0],sn['Material Output'].inputs[0])
add('uv_sphere',sunm,location=(80,200,44),radius=10)
cloud=mat('cloud',(1,1,1,1),.9,**{'Subsurface Weight':.6})
for (cx,cz,k) in [(-120,48,.75),(62,32,.8),(150,52,.85)]:
    for j in range(6):add('uv_sphere',cloud,location=(cx+(j-2.5)*7*k,200,cz+(abs(j-2.5)<1.5)*4*k+random.uniform(-1,1)),radius=(6+3*(abs(j-2.5)<1.5))*k,scale=(1.3,.6,.8))
sun=bpy.data.lights.new('sun','SUN');sun.energy=3.6;sun.angle=math.radians(4);so=bpy.data.objects.new('sun',sun);sc.collection.objects.link(so);so.rotation_euler=(math.radians(55),0,math.radians(205))
# ---------------- lake, bed and shore ----------------
water=bpy.data.materials.new('water');water.use_nodes=True;WN=water.node_tree.nodes;WL=water.node_tree.links;wb=WN['Principled BSDF']
wb.inputs['Base Color'].default_value=lin('#2f9fe0');wb.inputs['Roughness'].default_value=.06;wb.inputs['Transmission Weight'].default_value=0.0;wb.inputs['IOR'].default_value=1.33
nz=WN.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=1.6;nz.inputs['Detail'].default_value=4
mp=WN.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,3,1);tc=WN.new('ShaderNodeTexCoord');WL.new(tc.outputs['Object'],mp.inputs[0]);WL.new(mp.outputs[0],nz.inputs['Vector'])
bump=WN.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;WL.new(nz.outputs['Fac'],bump.inputs['Height']);WL.new(bump.outputs[0],wb.inputs['Normal'])
dsep=WN.new('ShaderNodeSeparateXYZ');WL.new(tc.outputs['Object'],dsep.inputs[0])
dr=WN.new('ShaderNodeMapRange');dr.inputs[1].default_value=-.85;dr.inputs[2].default_value=-.1;WL.new(dsep.outputs['Y'],dr.inputs[0])
dcol=WN.new('ShaderNodeValToRGB');dcol.color_ramp.elements[0].color=lin('#1f86cf');dcol.color_ramp.elements[1].color=lin('#5cc4f2');WL.new(dr.outputs[0],dcol.inputs[0])
WL.new(dcol.outputs[0],wb.inputs['Base Color'])
add('cube',water,smooth=False,size=2,location=(0,40,-1.5),scale=(60,48,1.5))
add('plane',mat('bed',lin('#1f6f7a'),.9),smooth=False,size=200,location=(0,40,-3))
grass=mat('grass',lin('#59b543'),.8);hill=mat('hill',lin('#3e9a3a'),.85)
add('cube',grass,smooth=False,size=1,location=(0,90,0.05),scale=(120,4,.25))
for i in range(9):add('uv_sphere',hill,location=(-70+i*18+random.uniform(-4,4),96+random.uniform(0,4),-2),radius=1,scale=(16,6,4+random.uniform(0,2.5)))
tree=mat('tree',lin('#2f7f3a'),.8);tree2=mat('tree2',lin('#246b30'),.8);trunk=mat('trunk',lin('#6b4a2e'),.8)
for i in range(46):
    x=-62+i*2.75+random.uniform(-1,1);y=88.5+random.uniform(0,6);s=random.uniform(1.6,3.2)
    if 30<x<41 and y<91:continue
    add('cylinder',trunk,location=(x,y,.6*s/2),radius=.12*s,depth=.8*s,vertices=8)
    for k in range(2):add('cone',tree if (i+k)%2 else tree2,location=(x,y,s*(1+k*.65)),radius1=s*(.75-k*.2),depth=s*1.5,vertices=10)
# cabin
wood=mat('wood',lin('#9a5a32'),.7);roof=mat('roof',lin('#c0623a'),.6);win=mat('win',lin('#ffe9a0'),.3,**{'Emission Strength':0.6})
win.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin('#ffd76a')
add('cube',wood,smooth=False,outlined=True,size=1,location=(35,89,2.2),scale=(5,4,4.4))
me=bpy.data.meshes.new('roof');bm=bmesh.new();vs=[bm.verts.new(v) for v in [(-3,-2.6,0),(3,-2.6,0),(0,-2.6,2.8),(-3,2.6,0),(3,2.6,0),(0,2.6,2.8)]]
for f in [(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)]:bm.faces.new([vs[i] for i in f])
bm.to_mesh(me);bm.free();ro=bpy.data.objects.new('roof',me);ro.location=(35,89,4.4);ro.data.materials.append(roof);link(ro,True)
add('cube',win,smooth=False,size=1,location=(34,86.9,2.6),scale=(1.3,.1,1.3))
# lily pads and cattails near the dock
pad=mat('pad',lin('#4fae4a'),.55);flower=mat('flower',lin('#ff9ec4'),.5)
for (x,y,r) in [(-2.6,4.3,.28),(-2.0,5.0,.2),(-3.1,5.6,.24),(2.9,6.2,.25),(-1.0,6.8,.16)]:
    add('cylinder',pad,outlined=True,location=(x,y,.02),radius=r,depth=.04,vertices=24)
add('uv_sphere',flower,outlined=True,location=(-2.55,4.25,.07),radius=.07)
cat=mat('cat',lin('#7a4a26'),.7);stem=mat('stem',lin('#5c8f2e'),.7)
for (x,y) in [(-3.55,2.0),(-3.3,2.2),(-3.75,2.5),(3.6,2.1),(3.85,2.4),(3.4,2.6)]:
    hgt=random.uniform(.8,1.1);add('cylinder',stem,location=(x,y,hgt/2-.2),radius=.025,depth=hgt,vertices=6)
    add('uv_sphere',cat,outlined=True,location=(x,y,hgt-.25),radius=.05,scale=(1,1,3.2))
# ---------------- dock ----------------
plank=mat('plank',lin('#b07a4a'),.75)
pw=bpy.data.materials['plank'].node_tree;wv=pw.nodes.new('ShaderNodeTexWave');wv.inputs['Scale'].default_value=2;wv.inputs['Distortion'].default_value=6
cr=pw.nodes.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].color=lin('#9a6638');cr.color_ramp.elements[1].color=lin('#c48c58');pw.links.new(wv.outputs[0],cr.inputs[0]);pw.links.new(cr.outputs[0],pw.nodes['Principled BSDF'].inputs['Base Color'])
for i in range(10):add('cube',plank,smooth=False,size=1,location=(0,-2.2+i*.34,.12),scale=(14,.31,.12))
post=mat('post',lin('#8a5a34'),.8)
for x in (-3.0,3.0):add('cylinder',post,outlined=True,location=(x,.6,.45),radius=.16,depth=1.4,vertices=16)
rope=bpy.data.curves.new('rope','CURVE');rope.dimensions='3D';rope.bevel_depth=.02
sp=rope.splines.new('BEZIER');sp.bezier_points.add(1);sp.bezier_points[0].co=(-3.0,.6,.85);sp.bezier_points[1].co=(3.0,.6,.85)
for bp in sp.bezier_points:bp.handle_left_type=bp.handle_right_type='FREE'
sp.bezier_points[0].handle_right=(-1.1,.6,.5);sp.bezier_points[1].handle_left=(1.1,.6,.5)
ro_=bpy.data.objects.new('rope',rope);ro_.data.materials.append(mat('ropem',lin('#8a5a34'),.9));link(ro_)
# ---------------- rod, reel, line, bobber ----------------
rodm=bpy.data.materials.new('rod');rodm.use_nodes=True;RN=rodm.node_tree.nodes;RL=rodm.node_tree.links;rb=RN['Principled BSDF'];rb.inputs['Roughness'].default_value=.25;rb.inputs['Coat Weight'].default_value=.8
tcr=RN.new('ShaderNodeTexCoord');wr=RN.new('ShaderNodeTexWave');wr.wave_type='BANDS';wr.bands_direction='Z';wr.inputs['Scale'].default_value=1.4;RL.new(tcr.outputs['Object'],wr.inputs['Vector'])
rr=RN.new('ShaderNodeValToRGB');rr.color_ramp.interpolation='CONSTANT';rr.color_ramp.elements[0].color=lin('#e8323a');rr.color_ramp.elements[1].position=.75;rr.color_ramp.elements[1].color=(1,1,1,1);RL.new(wr.outputs['Fac'],rr.inputs[0]);RL.new(rr.outputs[0],rb.inputs['Base Color'])
base=Vector((-1.05,-1.6,.55));tip=Vector((-.62,5.2,2.15));d=tip-base
bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=.04,radius2=.01,depth=d.length,location=(base+tip)/2);rod=bpy.context.object
rod.rotation_euler=d.to_track_quat('Z','Y').to_euler();rod.data.materials.append(rodm);bpy.ops.object.shade_smooth();link(rod,True)
cork=mat('cork',lin('#b98a55'),.9)
g=base+d*.0;bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.05,depth=.8,location=base+d.normalized()*.3);ck=bpy.context.object;ck.rotation_euler=rod.rotation_euler;ck.data.materials.append(cork);bpy.ops.object.shade_smooth();link(ck,True)
metal=mat('metal',lin('#c9d3dc'),.2,**{'Metallic':1.0})
rp=base+d.normalized()*.75+Vector((.1,0,-.03))
bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.13,depth=.09,location=rp);rl=bpy.context.object;rl.rotation_euler=(0,math.radians(90),math.radians(-15));rl.data.materials.append(metal);bpy.ops.object.shade_smooth();link(rl,True)
gold=mat('gold',lin('#f2c230'),.25,**{'Metallic':1.0})
add('uv_sphere',gold,outlined=True,location=rp+Vector((.09,-.03,-.03)),radius=.035)
for k in range(1,6):
    p=base+d*(.22+k*.15);bpy.ops.mesh.primitive_torus_add(major_radius=.03,minor_radius=.007,location=p);to=bpy.context.object;to.rotation_euler=rod.rotation_euler;to.data.materials.append(metal);link(to)
bob=Vector((.12,7.6,.1))
line=bpy.data.curves.new('line','CURVE');line.dimensions='3D';line.bevel_depth=.005
sp=line.splines.new('BEZIER');sp.bezier_points.add(1);sp.bezier_points[0].co=tip;sp.bezier_points[1].co=bob+Vector((0,0,.32))
for bp in sp.bezier_points:bp.handle_left_type=bp.handle_right_type='FREE'
sp.bezier_points[0].handle_right=tip+Vector((.2,1.0,-.4));sp.bezier_points[1].handle_left=bob+Vector((-.05,-.6,.5))
lo=bpy.data.objects.new('line',line);lo.data.materials.append(mat('linem',(1,1,1,1),.3,**{'Emission Strength':.3}));link(lo)
red=mat('red',lin('#ef2d3a'),.15,**{'Coat Weight':1.0});white=mat('white',(1,1,1,1),.2,**{'Coat Weight':1.0});blue=mat('blueb',lin('#2a5bd7'),.2)
add('uv_sphere',red,outlined=True,location=bob+Vector((0,0,.06)),radius=.2,scale=(1,1,.9))
add('uv_sphere',white,outlined=True,location=bob+Vector((0,0,-.02)),radius=.205,scale=(1,1,.8))
add('cylinder',white,outlined=True,location=bob+Vector((0,0,.27)),radius=.018,depth=.22,vertices=8)
ring=mat('ring',(1,1,1,1),.2,**{'Alpha':.55})
for k,r in enumerate((.32,.55,.8)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.012,location=bob+Vector((0,0,.005)));t_=bpy.context.object;t_.scale.y=1;t_.data.materials.append(ring);link(t_)
# ---------------- fish under the water, visible as shadows ----------------
lake=[f for f in FISH if f['spot']=='lake']
for i,(x,y,a) in enumerate([(-4.6,10,.1),(-3.7,10.3,.05),(-2.8,10.1,.12),(-5.4,10.6,.2),(3.6,11,-.05),(4.5,11.3,-.1),(5.4,11.1,0),(1.6,13.5,3.2),(-1.2,8.2,3.0)]):
    fr=make_fish(lake[i%len(lake)],(x,y,-.003),(math.radians(90),0,a),.42,shadow=True);fr.scale=(.42,.08,.42)
# ---------------- cooler with today's catch ----------------
cw=mat('coolerw',(0.95,0.96,0.98,1),.35);cb=mat('coolerb',lin('#2f8de4'),.3);handle=mat('handle',lin('#ef3a4a'),.3)
cpos=Vector((1.75,.45,.48));CS=.5
add('cube',cw,smooth=False,outlined=True,size=1,location=cpos,scale=(1.55*CS,.95*CS,.95*CS))
bev=bpy.context.object.modifiers.new('bev','BEVEL');bev.width=.04;bev.segments=4
add('cube',cb,smooth=False,outlined=True,size=1,location=cpos+Vector((0,.05,.52))*CS,scale=(1.62*CS,1.0*CS,.14*CS))
bpy.context.object.modifiers.new('bev','BEVEL').width=.05
add('cube',cb,smooth=False,outlined=True,size=1,location=cpos+Vector((0,.62,1.15))*CS,scale=(1.6*CS,.12*CS,1.1*CS))
bpy.context.object.rotation_euler.x=math.radians(-12);bpy.context.object.modifiers.new('bev','BEVEL').width=.05
add('cube',handle,smooth=False,outlined=True,size=1,location=cpos+Vector((0,-.49,.02))*CS,scale=(.55*CS,.04*CS,.12*CS))
picks=[f for f in lake if f['rarity']=='common']
pile=[(picks[0],(-.05,-.2,1.12),math.pi-.12,.62),(picks[3],(.38,-.32,.86),.18,.5),(picks[5],(-.5,-.34,.8),math.pi+.2,.46)]
for f,(dx,dy,dz),a,sz in pile:
    make_fish(f,cpos+Vector((dx,dy,dz))*CS,(math.radians(6),0,a),sz*CS)
# ---------------- camera, outline ----------------
cam=bpy.data.cameras.new('cam');cam.lens=26;co=bpy.data.objects.new('cam',cam);sc.collection.objects.link(co);sc.camera=co
co.location=(0,-3.2,1.75);co.rotation_euler=(math.radians(85.5),0,0)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SAMPLES;sc.cycles.use_denoising=True;sc.cycles.max_bounces=6
sc.render.resolution_x=RX;sc.render.resolution_y=int(RX*9/16);sc.view_settings.view_transform='Standard'
sc.render.use_freestyle=True;sc.render.line_thickness_mode='RELATIVE';fs=sc.view_layers[0].freestyle_settings
ls=fs.linesets[0] if len(fs.linesets) else fs.linesets.new('outline')
if ls.linestyle is None: ls.linestyle=bpy.data.linestyles.new('line')
ls.linestyle.thickness=2.6;ls.linestyle.color=(0.08,0.06,0.04);ls.select_by_collection=True;ls.collection=OUT_COL;ls.select_crease=False
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)

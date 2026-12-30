import bpy, bmesh, math, sys, json, random
from mathutils import Vector, Euler
args=sys.argv[sys.argv.index('--')+1:]
SPEC=json.loads(args[0]); OUT=args[1]; RX=int(args[2]); SAMPLES=int(args[3])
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

make_fish(SPEC,(0,0,0),(0,0,0),1.0)
for o in list(OUT_COL.objects):pass
cam=bpy.data.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=3.7
co=bpy.data.objects.new('cam',cam);sc.collection.objects.link(co);sc.camera=co
co.location=(-0.25,-8,0.25);co.rotation_euler=(math.radians(88),0,0)
def light(t,e,loc,rot,size=4):
    l=bpy.data.lights.new(t,'AREA');l.energy=e;l.size=size;o=bpy.data.objects.new(t,l);o.location=loc;o.rotation_euler=[math.radians(r) for r in rot];sc.collection.objects.link(o)
light('key',900,(3,-5,5),(50,0,30));light('fill',300,(-4,-4,1),(80,0,-45),6);light('rim',700,(-2,4,4),(-50,0,180),3)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,.85,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SAMPLES;sc.cycles.use_denoising=True
sc.render.film_transparent=True;sc.render.resolution_x=RX;sc.render.resolution_y=int(RX*.62)
sc.view_settings.view_transform='Standard'
sc.render.use_freestyle=True;fs=sc.view_layers[0].freestyle_settings
ls=fs.linesets[0] if len(fs.linesets) else fs.linesets.new('outline')
if ls.linestyle is None: ls.linestyle=bpy.data.linestyles.new('line')
ls.linestyle.thickness=3.0;ls.linestyle.color=(0.08,0.06,0.04);ls.select_by_collection=True;ls.collection=OUT_COL;ls.select_crease=False
sc.render.filepath=OUT;bpy.ops.render.render(write_still=True)

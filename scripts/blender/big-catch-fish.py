import bpy, bmesh, math, sys, json
from mathutils import Vector
spec=json.loads(sys.argv[sys.argv.index('--')+1]); out=sys.argv[sys.argv.index('--')+2]
def hexc(h,a=1):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c];return (*c,a)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
col=spec['colors'];shape=spec['shape'];pat=spec['pattern']
tall={'round':.62,'tall':.78,'classic':.42,'long':.26}.get(shape,.42)
# ---------- body: a sphere pulled into a fish (blunt head, tapered tail) ----------
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=1)
body=bpy.context.object;body.name='body'
for v in body.data.vertices:
    x,y,z=v.co;t=(x+1)/2  # 0 tail .. 1 head
    s_=min(1,max(0,t/.62));taper=.3+.7*(s_*s_*(3-2*s_))
    hump=1+.12*max(0,z)*math.sin(math.pi*t)
    v.co=Vector((x*1.12, y*.32*taper, z*tall*taper*hump))
bpy.ops.object.shade_smooth()
bpy.ops.object.modifier_add(type='SUBSURF');body.modifiers[-1].levels=1
# body material: back to belly gradient, pattern on top, soft sheen
def mat(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;return m,m.node_tree.nodes,m.node_tree.links
m,N,L=mat('skin');bsdf=N['Principled BSDF'];bsdf.inputs['Roughness'].default_value=.38
tc=N.new('ShaderNodeTexCoord');sep=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Object'],sep.inputs[0])
zr=N.new('ShaderNodeMapRange');zr.inputs[1].default_value=-tall;zr.inputs[2].default_value=tall;L.new(sep.outputs['Z'],zr.inputs[0])
ramp=N.new('ShaderNodeValToRGB');L.new(zr.outputs[0],ramp.inputs[0])
ramp.color_ramp.elements[0].position=.32;ramp.color_ramp.elements[0].color=hexc(col[1])
ramp.color_ramp.elements[1].position=.58;ramp.color_ramp.elements[1].color=hexc(col[0])
mix=N.new('ShaderNodeMix');mix.data_type='RGBA';L.new(ramp.outputs[0],mix.inputs[6]);mix.inputs[7].default_value=hexc(col[3])
fac=None
if pat=='stripe':
    nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=3;L.new(tc.outputs['Object'],nz.inputs['Vector'])
    ad=N.new('ShaderNodeMath');ad.operation='ADD';L.new(sep.outputs['Z'],ad.inputs[0]);mul=N.new('ShaderNodeMath');mul.operation='MULTIPLY';mul.inputs[1].default_value=.18;L.new(nz.outputs['Fac'],mul.inputs[0]);L.new(mul.outputs[0],ad.inputs[1])
    ab=N.new('ShaderNodeMath');ab.operation='ABSOLUTE';sub_=N.new('ShaderNodeMath');sub_.operation='SUBTRACT';sub_.inputs[1].default_value=.09;L.new(ad.outputs[0],sub_.inputs[0]);L.new(sub_.outputs[0],ab.inputs[0])
    lt=N.new('ShaderNodeMath');lt.operation='LESS_THAN';lt.inputs[1].default_value=.07;L.new(ab.outputs[0],lt.inputs[0]);fac=lt.outputs[0]
elif pat in('bands','clown','tang'):
    w=N.new('ShaderNodeTexWave');w.wave_type='BANDS';w.bands_direction='X';w.inputs['Scale'].default_value={'bands':1.6,'clown':.62,'tang':.4}[pat];w.inputs['Distortion'].default_value=2 if pat=='stripe' else .5
    L.new(tc.outputs['Object'],w.inputs['Vector'])
    r2=N.new('ShaderNodeValToRGB');r2.color_ramp.interpolation='CONSTANT';r2.color_ramp.elements[0].position=0;r2.color_ramp.elements[1].position=.78 if pat!='stripe' else .7
    r2.color_ramp.elements[0].color=(0,0,0,1);r2.color_ramp.elements[1].color=(1,1,1,1);L.new(w.outputs['Fac'],r2.inputs[0]);fac=r2.outputs[0]
elif pat in('trout','spots'):
    vo=N.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=5.5;L.new(tc.outputs['Object'],vo.inputs['Vector'])
    r2=N.new('ShaderNodeValToRGB');r2.color_ramp.interpolation='CONSTANT';r2.color_ramp.elements[0].position=0;r2.color_ramp.elements[0].color=(1,1,1,1);r2.color_ramp.elements[1].position=.16;r2.color_ramp.elements[1].color=(0,0,0,1)
    L.new(vo.outputs['Distance'],r2.inputs[0]);fac=r2.outputs[0]
if fac:L.new(fac,mix.inputs[0])
else:mix.inputs[0].default_value=0
# a lateral stripe for trout
if pat=='trout':
    band=N.new('ShaderNodeMapRange');L.new(sep.outputs['Z'],band.inputs[0]);band.inputs[1].default_value=-.04;band.inputs[2].default_value=.12
    tri=N.new('ShaderNodeMath');tri.operation='PINGPONG';tri.inputs[1].default_value=.5;L.new(band.outputs[0],tri.inputs[0])
    bm=N.new('ShaderNodeMath');bm.operation='GREATER_THAN';bm.inputs[1].default_value=.3;L.new(tri.outputs[0],bm.inputs[0])
    mix2=N.new('ShaderNodeMix');mix2.data_type='RGBA';L.new(bm.outputs[0],mix2.inputs[0]);L.new(mix.outputs[2],mix2.inputs[6]);mix2.inputs[7].default_value=hexc(col[2])
    L.new(mix2.outputs[2],bsdf.inputs['Base Color'])
else:L.new(mix.outputs[2],bsdf.inputs['Base Color'])
bsdf.inputs['Coat Weight'].default_value=.4
body.data.materials.append(m)
# ---------- fins: flat shapes with thickness ----------
fm,FN,FL=mat('fin');FN['Principled BSDF'].inputs['Base Color'].default_value=hexc(col[2]);FN['Principled BSDF'].inputs['Roughness'].default_value=.5
FN['Principled BSDF'].inputs['Subsurface Weight'].default_value=.2
def fin(name,pts,thick=.03):
    me=bpy.data.meshes.new(name);bm=bmesh.new()
    vs=[bm.verts.new(Vector(p)) for p in pts];bm.faces.new(vs);bm.to_mesh(me);bm.free()
    o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);o.location.y=.02 if name in('tail','dorsal','belly') else 0;bpy.context.view_layer.objects.active=o;o.select_set(True)
    o.modifiers.new('s','SOLIDIFY').thickness=thick;o.modifiers['s'].offset=0
    sub=o.modifiers.new('sub','SUBSURF');sub.levels=2;o.data.materials.append(fm);return o
h=tall
fin('tail',[(-.8,0,h*.14),(-1.62,0,max(.5,h*1.25)),(-1.38,0,0),(-1.62,0,-max(.5,h*1.25)),(-.8,0,-h*.14)])
fin('dorsal',[(-.6,0,h*.5),(.35,0,h*.75),(.1,0,h*1.6),(-.62,0,h*1.25)])
fin('belly',[(-.4,0,-h*.5),(.05,0,-h*.65),(-.3,0,-h*1.15)])
pec=fin('pectoral',[(.35,0,0),(.0,0,.12),(-.12,0,-.14)],.02);pec.location.y=-.27;pec.rotation_euler.x=math.radians(-12)
# ---------- eye ----------
em,EN,EL=mat('eye');EN['Principled BSDF'].inputs['Base Color'].default_value=(1,1,1,1);EN['Principled BSDF'].inputs['Roughness'].default_value=.15
pm,PN,PL=mat('pupil');PN['Principled BSDF'].inputs['Base Color'].default_value=(0.01,0.01,0.015,1);PN['Principled BSDF'].inputs['Roughness'].default_value=.05
bpy.ops.mesh.primitive_uv_sphere_add(radius=.17,location=(.72,-.17,h*.28));e=bpy.context.object;e.scale.y=.6;e.data.materials.append(em);bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_uv_sphere_add(radius=.1,location=(.77,-.25,h*.27));p=bpy.context.object;p.scale.y=.6;p.data.materials.append(pm);bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_uv_sphere_add(radius=.035,location=(.8,-.31,h*.33));hl=bpy.context.object;hl.data.materials.append(em);bpy.ops.object.shade_smooth()
# ---------- a little swim curve: bend everything around Z ----------
for o in [ob for ob in sc.objects if ob.type=='MESH']:
    o.rotation_euler.z+=0
# ---------- camera, light, cartoon outline ----------
cam=bpy.data.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=3.6
co=bpy.data.objects.new('cam',cam);sc.collection.objects.link(co);sc.camera=co
co.location=(-0.25,-8,0.62);co.rotation_euler=(math.radians(85),0,0)
def light(t,e,loc,rot,size=4):
    l=bpy.data.lights.new(t,'AREA');l.energy=e;l.size=size;o=bpy.data.objects.new(t,l);o.location=loc;o.rotation_euler=[math.radians(r) for r in rot];sc.collection.objects.link(o)
light('key',900,(3,-5,5),(50,0,30));light('fill',300,(-4,-4,1),(80,0,-45),6);light('rim',700,(-2,4,4),(-50,0,180),3)
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,.85,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=48;sc.cycles.use_denoising=True
sc.render.film_transparent=True;sc.render.resolution_x=720;sc.render.resolution_y=420
sc.view_settings.view_transform='Standard'
sc.render.use_freestyle=True;fs=sc.view_layers[0].freestyle_settings
ls=fs.linesets[0] if len(fs.linesets) else fs.linesets.new('outline')
if ls.linestyle is None: ls.linestyle=bpy.data.linestyles.new('line')
ls.linestyle.thickness=3.2;ls.linestyle.color=(0.08,0.06,0.04)
ls.select_by_visibility=True;ls.select_crease=False;ls.select_by_edge_types=True;ls.select_silhouette=True;ls.select_border=True;ls.select_external_contour=True
sc.render.filepath=out;bpy.ops.render.render(write_still=True)

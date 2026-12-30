"""Ball Pet matcaps, made with scripted Blender (free, no outside assets).
A matcap is a picture of one lit ball: the game reads each pixel of a pet's
surface from it by the way that surface faces the camera, so the pets keep
their live shapes, moves and faces but are shaded like a Blender render.
Five surfaces, rendered on a white ball so the game can tint them: clay, fur,
gloss, metal and jelly. The light matches the room: warm key, blue from the
ceiling, a pink bounce from the red floor, a soft rim.
Run:  python -c "import sys;sys.argv=['x','--','outdir','256','128'];exec(open('scripts/blender/ball-pet-matcaps.py').read())" """
import bpy, math, sys
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
OUT=args[0] if args else '/tmp';RES=int(args[1]) if len(args)>1 else 256;SAMPLES=int(args[2]) if len(args)>2 else 128
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple([x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c])
SURF={
 'clay': dict(rough=.62,sss=.25,coat=0,sheen=0,metal=0),
 'fur':  dict(rough=.9,sss=.1,coat=0,sheen=1,metal=0,fuzz=True),
 'gloss':dict(rough=.35,sss=.15,coat=.9,sheen=0,metal=0),
 'metal':dict(rough=.28,sss=0,coat=.6,sheen=0,metal=.55),
 'jelly':dict(rough=.08,sss=.6,coat=1,sheen=0,metal=0,jelly=True),
}
for name,o in SURF.items():
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=96,ring_count=48);ball=bpy.context.object;bpy.ops.object.shade_smooth()
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N['Principled BSDF']
    b.inputs['Base Color'].default_value=(.82,.82,.82,1);b.inputs['Roughness'].default_value=o['rough'];b.inputs['Metallic'].default_value=o['metal']
    b.inputs['Subsurface Weight'].default_value=o['sss'];b.inputs['Subsurface Radius'].default_value=(1,.6,.5);b.inputs['Subsurface Scale'].default_value=.3
    b.inputs['Coat Weight'].default_value=o['coat'];b.inputs['Coat Roughness'].default_value=.12
    b.inputs['Sheen Weight'].default_value=o['sheen'];b.inputs['Sheen Roughness'].default_value=.35
    if o.get('fuzz'):
        nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=120;nz.inputs['Detail'].default_value=8
        bp=N.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.25;L.new(nz.outputs['Fac'],bp.inputs['Height']);L.new(bp.outputs['Normal'],b.inputs['Normal'])
    if o.get('jelly'):
        b.inputs['Emission Color'].default_value=(.55,.55,.55,1);b.inputs['Emission Strength'].default_value=.25
        fr=N.new('ShaderNodeLayerWeight');fr.inputs['Blend'].default_value=.35
        mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[6].default_value=(.62,.62,.62,1);mx.inputs[7].default_value=(1,1,1,1)
        L.new(fr.outputs['Facing'],mx.inputs[0]);L.new(mx.outputs[2],b.inputs['Base Color'])
    ball.data.materials.append(m)
    def area(loc,rot,size,energy,color):
        bpy.ops.object.light_add(type='AREA',location=loc,rotation=rot);l=bpy.context.object;l.data.size=size;l.data.energy=energy;l.data.color=lin(color)
    area((-3,-4,3.5),(math.radians(50),0,math.radians(-35)),3,420,'#fff1dc')   # warm key, up-left
    area((0,0,5),(0,0,0),4,90,'#8fb2ff')                                     # blue from the ceiling
    area((0,-1,-5),(math.radians(180),0,0),4,70,'#ff9a9a')                    # pink bounce from the red floor
    area((3.5,4,1),(math.radians(-70),0,math.radians(140)),2,260,'#ffffff')   # rim
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.06,.06,.08,1);w.node_tree.nodes['Background'].inputs[1].default_value=1
    bpy.ops.object.camera_add(location=(0,-10,0),rotation=(math.pi/2,0,0));cam=bpy.context.object;sc.camera=cam
    cam.data.type='ORTHO';cam.data.ortho_scale=2.0
    sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SAMPLES;sc.cycles.use_denoising=True
    sc.view_settings.view_transform='Standard';sc.view_settings.look='None'
    sc.render.resolution_x=sc.render.resolution_y=RES;sc.render.image_settings.file_format='PNG';sc.render.film_transparent=False
    sc.render.filepath=f'{OUT}/matcap-{name}.png';bpy.ops.render.render(write_still=True);print('rendered',name)

# Builds and renders every Big Catch fish with Blender (bpy 5.x), one transparent PNG each.
import bpy, bmesh, math, sys, json, os
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
FISH=json.load(open(args[0])); OUTDIR=args[1]; RX=int(args[2]); SAMPLES=int(args[3]); ONLY=set(args[4].split(',')) if len(args)>4 and args[4] else None
def lin(h,a=1):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return (*[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c],a)
def shade(h,amt):
    h=h.lstrip('#');c=[int(h[i:i+2],16) for i in (0,2,4)]
    c=[max(0,min(255,round(x+(255-x)*amt if amt>0 else x*(1+amt)))) for x in c];return '#%02x%02x%02x'%tuple(c)
SHAPES={'classic':dict(h=.42,L=1.0,tail='fork',dorsal=1.0),'round':dict(h=.66,L=.92,tail='round',dorsal=1.0),'tall':dict(h=.86,L=.86,tail='fork',dorsal=1.35),
 'long':dict(h=.24,L=1.35,tail='fork',dorsal=.6),'torpedo':dict(h=.34,L=1.1,tail='lunate',dorsal=1.0),'cat':dict(h=.32,L=1.1,tail='round',dorsal=.7),
 'koi':dict(h=.38,L=1.0,tail='flow',dorsal=1.1),'sword':dict(h=.28,L=1.15,tail='lunate',dorsal=1.9),'angler':dict(h=.62,L=.9,tail='round',dorsal=.5),
 'puffer':dict(h=.92,L=.8,tail='round',dorsal=.4),'eel':dict(h=.2,L=1.75,tail='none',dorsal=0),'ray':dict(h=.12,L=1.0,tail='none',dorsal=0)}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene;oc=bpy.data.collections.new('outlined');sc.collection.children.link(oc);return sc,oc
class NB:
    def __init__(s,m):s.N=m.node_tree.nodes;s.L=m.node_tree.links
    def node(s,t,**kw):
        n=s.N.new(t)
        for k,v in kw.items():setattr(n,k,v)
        return n
    def math(s,op,a,b=0.0,c=None):
        n=s.N.new('ShaderNodeMath');n.operation=op
        for i,v in enumerate((a,b) if c is None else (a,b,c)):
            if isinstance(v,(int,float)):n.inputs[i].default_value=v
            else:s.L.new(v,n.inputs[i])
        return n.outputs[0]
    def mix(s,fac,c1,c2):
        n=s.N.new('ShaderNodeMix');n.data_type='RGBA'
        for sock,v in ((n.inputs[0],fac),(n.inputs[6],c1),(n.inputs[7],c2)):
            if isinstance(v,(int,float)):sock.default_value=v
            elif isinstance(v,tuple):sock.default_value=v
            else:s.L.new(v,sock)
        return n.outputs[2]
    def band(s,v,lo,hi,soft=.0):  # 1 when lo<v<hi
        a=s.math('GREATER_THAN',v,lo);b=s.math('LESS_THAN',v,hi);return s.math('MULTIPLY',a,b)
def skin(spec,h):
    col=spec['colors'];p=spec['pattern'];body,belly,fin,acc=col
    m=bpy.data.materials.new('skin');m.use_nodes=True;nb=NB(m);bsdf=nb.N['Principled BSDF']
    bsdf.inputs['Roughness'].default_value=.34;bsdf.inputs['Coat Weight'].default_value=.45
    tc=nb.node('ShaderNodeTexCoord');sep=nb.node('ShaderNodeSeparateXYZ');nb.L.new(tc.outputs['Object'],sep.inputs[0])
    X=sep.outputs['X'];Z=nb.math('DIVIDE',sep.outputs['Z'],max(h,.05))  # Z in -1..1 of body height
    zr=nb.math('MULTIPLY_ADD',Z,.5,.5)
    ramp=nb.node('ShaderNodeValToRGB');nb.L.new(zr,ramp.inputs[0]);cr=ramp.color_ramp
    cr.elements[0].position=.22;cr.elements[0].color=lin(shade(belly,-.06));cr.elements[1].position=.95;cr.elements[1].color=lin(shade(body,-.25))
    e=cr.elements.new(.45);e.color=lin(belly);e2=cr.elements.new(.66);e2.color=lin(body)
    C=ramp.outputs[0];E=None;ES=0.0
    def vor(scale,thr,feature='F1'):
        v=nb.node('ShaderNodeTexVoronoi');v.feature=feature;v.inputs['Scale'].default_value=scale;nb.L.new(tc.outputs['Object'],v.inputs['Vector']);return nb.math('LESS_THAN',v.outputs['Distance'],thr),v
    if p in('bands','bars'):
        n=6 if p=='bands' else 9;w=nb.math('SINE',nb.math('MULTIPLY',X,n*math.pi/1.2));m_=nb.math('GREATER_THAN',w,.55 if p=='bands' else .7)
        m_=nb.math('MULTIPLY',m_,nb.math('LESS_THAN',X,.55));C=nb.mix(nb.math('MULTIPLY',m_,.6 if p=='bands' else .7),C,lin(acc))
    elif p in('stripe','neon','trout'):
        wav=nb.math('MULTIPLY',nb.math('SINE',nb.math('MULTIPLY',X,2.2)),.12)
        d=nb.math('ABSOLUTE',nb.math('SUBTRACT',Z,nb.math('ADD',wav,-.02)))
        m_=nb.math('LESS_THAN',d,.16 if p!='neon' else .13);m_=nb.math('MULTIPLY',m_,nb.math('LESS_THAN',X,.78))
        if p=='neon':
            C=nb.mix(nb.math('LESS_THAN',Z,-.1),C,lin(belly));C=nb.mix(m_,C,lin(acc));E=m_;ES=2.5
        else:C=nb.mix(nb.math('MULTIPLY',m_,.8),C,lin(acc))
        if p=='trout':
            dots,_=vor(9,.13);dots=nb.math('MULTIPLY',dots,nb.math('GREATER_THAN',Z,-.35));C=nb.mix(nb.math('MULTIPLY',dots,.7),C,lin('#2a2c18'))
    elif p in('spots','stars'):
        dots,_=vor(6.5 if p=='spots' else 11,.17 if p=='spots' else .09);dots=nb.math('MULTIPLY',dots,nb.math('LESS_THAN',X,.7))
        if p=='stars':C=nb.mix(dots,C,(1,1,1,1));E=dots;ES=3.0
        else:C=nb.mix(nb.math('MULTIPLY',dots,.75),C,lin(acc))
    elif p=='plates':
        d,_=vor(7,.22);m_=nb.math('MULTIPLY',d,nb.band(Z,.2,.75));C=nb.mix(m_,C,lin(shade(body,.4)))
        d2,_=vor(7,.22);m2=nb.math('MULTIPLY',d2,nb.band(Z,-.55,-.15));C=nb.mix(nb.math('MULTIPLY',m2,.6),C,lin(shade(body,.3)))
    elif p=='scales':
        v=nb.node('ShaderNodeTexVoronoi');v.feature='DISTANCE_TO_EDGE';v.inputs['Scale'].default_value=14;nb.L.new(tc.outputs['Object'],v.inputs['Vector'])
        C=nb.mix(nb.math('MULTIPLY',nb.math('LESS_THAN',v.outputs['Distance'],.06),.35),C,(0,0,0,1))
    elif p=='clown':
        for x0,w in ((.52,.11),(.02,.13),(-.52,.08)):
            d=nb.math('ABSOLUTE',nb.math('SUBTRACT',X,x0));C=nb.mix(nb.math('LESS_THAN',d,w+.035),C,lin('#1b1b1b'));C=nb.mix(nb.math('LESS_THAN',d,w),C,(1,1,1,1))
    elif p=='tang':
        nz=nb.node('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=2.2;nb.L.new(tc.outputs['Object'],nz.inputs['Vector'])
        sh=nb.math('ADD',nb.math('MULTIPLY',nb.math('SUBTRACT',nz.outputs['Fac'],.5),.8),nb.math('SUBTRACT',Z,-.05))
        m_=nb.math('MULTIPLY',nb.math('GREATER_THAN',sh,.15),nb.band(X,-.85,.55));C=nb.mix(m_,C,lin('#0a143c'))
    elif p=='eyespot':
        d=nb.math('ABSOLUTE',nb.math('SUBTRACT',X,.6));C=nb.mix(nb.math('LESS_THAN',d,.06),C,lin('#141414'))
        sp=nb.node('ShaderNodeVectorMath');sp.operation='DISTANCE';nb.L.new(tc.outputs['Object'],sp.inputs[0]);sp.inputs[1].default_value=(-.5,0,.05*h)
        C=nb.mix(nb.math('LESS_THAN',sp.outputs['Value'],.16),C,lin(acc));C=nb.mix(nb.math('LESS_THAN',Z,-.45),C,lin(fin))
    elif p=='tri':
        v=nb.node('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=2.4;nb.L.new(tc.outputs['Object'],v.inputs['Vector'])
        sel=nb.node('ShaderNodeSeparateColor');nb.L.new(v.outputs['Color'],sel.inputs[0])
        C=nb.mix(nb.math('MULTIPLY',nb.math('GREATER_THAN',sel.outputs[0],.55),nb.math('GREATER_THAN',Z,-.25)),C,lin(acc))
        C=nb.mix(nb.math('MULTIPLY',nb.math('LESS_THAN',sel.outputs[1],.25),nb.math('GREATER_THAN',Z,-.1)),C,lin('#151515'))
        C=nb.mix(nb.math('LESS_THAN',Z,-.45),C,lin(belly))
    elif p=='lion':
        w=nb.math('SINE',nb.math('MULTIPLY',nb.math('ADD',X,nb.math('MULTIPLY',Z,.25)),9*math.pi/1.2))
        C=nb.mix(nb.math('GREATER_THAN',w,.25),C,(1,1,1,1));C=nb.mix(nb.math('LESS_THAN',w,-.6),C,lin(shade(body,-.2)))
    elif p=='rainbow':
        rr=nb.node('ShaderNodeValToRGB');nb.L.new(zr,rr.inputs[0]);cc=rr.color_ramp;cc.interpolation='CONSTANT'
        cols=['#a06aff','#3aa8ff','#4ad66a','#ffe14d','#ffb03a','#ff5a5a'];cc.elements[0].color=lin(cols[0]);cc.elements[1].position=5/6;cc.elements[1].color=lin(cols[5])
        for i in range(1,5):el=cc.elements.new(i/6);el.color=lin(cols[i])
        C=nb.mix(.7,C,rr.outputs[0])
    elif p=='lantern':
        dots,_=vor(10,.12);m_=nb.math('MULTIPLY',dots,nb.band(Z,-.75,-.3));C=nb.mix(m_,C,lin(acc));E=m_;ES=4.0
    elif p=='zap':
        tri=nb.math('PINGPONG',nb.math('MULTIPLY',X,6),1.0);zig=nb.math('MULTIPLY_ADD',tri,.7,-.35)
        m_=nb.math('MULTIPLY',nb.math('LESS_THAN',nb.math('ABSOLUTE',nb.math('SUBTRACT',Z,zig)),.09),nb.math('LESS_THAN',X,.75))
        C=nb.mix(m_,C,lin(acc));E=m_;ES=4.0
    elif p=='aurora':
        g=nb.node('ShaderNodeValToRGB');nb.L.new(nb.math('MULTIPLY_ADD',X,.45,.5),g.inputs[0]);g.color_ramp.elements[0].color=lin(fin);g.color_ramp.elements[1].color=lin(acc)
        wav=nb.math('MULTIPLY',nb.math('SINE',nb.math('MULTIPLY',X,4)),.25);m_=nb.math('LESS_THAN',nb.math('ABSOLUTE',nb.math('SUBTRACT',Z,wav)),.3)
        C=nb.mix(nb.math('MULTIPLY',m_,.85),C,g.outputs[0]);E=m_;ES=1.6;Ecol=g.outputs[0]
    elif p=='comet':
        for x0,z0,r in ((.35,.3,.22),(-.2,.15,.28),(-.6,-.2,.16)):
            sp=nb.node('ShaderNodeVectorMath');sp.operation='DISTANCE';nb.L.new(tc.outputs['Object'],sp.inputs[0]);sp.inputs[1].default_value=(x0,0,z0*h)
            C=nb.mix(nb.math('LESS_THAN',sp.outputs['Value'],r),C,lin(fin))
        dots,_=vor(12,.07);C=nb.mix(dots,C,(1,1,1,1));E=dots;ES=2.5
    elif p=='galaxy':
        sp=nb.node('ShaderNodeVectorMath');sp.operation='DISTANCE';nb.L.new(tc.outputs['Object'],sp.inputs[0]);sp.inputs[1].default_value=(0,0,0)
        g=nb.math('SUBTRACT',1,nb.math('MULTIPLY',sp.outputs['Value'],1.3));C=nb.mix(nb.math('MAXIMUM',0,nb.math('MULTIPLY',g,.8)),C,lin(fin))
        dots,_=vor(14,.06);C=nb.mix(dots,C,(1,1,1,1));E=dots;ES=4.0
    elif p=='shine':
        bsdf.inputs['Metallic'].default_value=.55;bsdf.inputs['Roughness'].default_value=.2;bsdf.inputs['Coat Weight'].default_value=1.0
    elif p=='glow':
        E=1.0;ES=.9
    nb.L.new(C,bsdf.inputs['Base Color'])
    if E is not None:
        if isinstance(E,float):bsdf.inputs['Emission Strength'].default_value=ES;nb.L.new(C,bsdf.inputs['Emission Color'])
        else:
            nb.L.new(locals().get('Ecol',C),bsdf.inputs['Emission Color']);es=nb.math('MULTIPLY',E,ES);nb.L.new(es,bsdf.inputs['Emission Strength'])
    return m
def mat(name,color,rough=.5,**kw):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=color;b.inputs['Roughness'].default_value=rough
    for k,v in kw.items():b.inputs[k].default_value=v
    return m
def build(spec,sc,oc):
    sh=spec['shape'];S=SHAPES.get(sh,SHAPES['classic']);h=S['h'];Lx=S['L'];col=spec['colors']
    parts=[]
    def own(o):parts.append(o);return o
    def fin(pts,thick=.03,y=0.0,m=None):
        me=bpy.data.meshes.new('fin');bm=bmesh.new();bm.faces.new([bm.verts.new(Vector(p)) for p in pts]);bm.to_mesh(me);bm.free()
        o=bpy.data.objects.new('fin',me);sc.collection.objects.link(o);o.location.y=y
        o.modifiers.new('s','SOLIDIFY').thickness=thick;o.modifiers['s'].offset=0;o.modifiers.new('sub','SUBSURF').levels=2;o.data.materials.append(m or fm);return own(o)
    fm=mat('fin',lin(col[2]),.45,**{'Subsurface Weight':.15})
    sk=skin(spec,h)
    # ---- body ----
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=1);body=own(bpy.context.object)
    nose=1.12*Lx
    for v in body.data.vertices:
        x,y,z=v.co;t=(x+1)/2
        if sh=='puffer':v.co=Vector((x*.9,y*.62,z*.82));continue
        if sh=='angler':
            k=.45+.55*math.sin(min(1,t*1.05)*math.pi/2)**.6;v.co=Vector((x*nose,y*.42*k,z*h*k*(1.08 if z>0 else 1)));continue
        if sh=='eel':
            k=.35+.65*math.sin(math.pi*min(1,max(0,t*1.1)))**.5;v.co=Vector((x*nose,y*.2*k,z*h*k+math.sin(x*3.2)*.07));continue
        if sh=='ray':
            r=math.sqrt(max(0,1-x*x));wing=1.35*max(.08,1-abs(x+.05)*.92)/max(r,.05);v.co=Vector((x*.8-.35*abs(y*wing*r)**1.6,y*wing*r,z*h*2.4*(.3+.7*r)*(1-.55*min(1,abs(y)))));continue
        s_=min(1,max(0,t/(.55 if sh in('long','torpedo','sword') else .62)));taper=.3+.7*(s_*s_*(3-2*s_))
        hump=1+.12*max(0,z)*math.sin(math.pi*t)
        headdrop=(-.08*max(0,t-.6)/.4 if sh=='cat' and z>0 else 0)
        v.co=Vector((x*nose,y*(.3 if sh!='round' and sh!='tall' else .26)*taper,z*h*taper*hump+headdrop*h*4*z))
    bpy.ops.object.shade_smooth();body.modifiers.new('sub','SUBSURF').levels=1;body.data.materials.append(sk)
    tailx=-nose*.72 if sh not in('puffer',) else -.75
    T=max(.45,h*1.2)
    tail=S['tail']
    if tail=='fork':fin([(tailx,0,h*.12),(tailx-.75,0,T),(tailx-.52,0,0),(tailx-.75,0,-T),(tailx,0,-h*.12)],y=.02)
    elif tail=='lunate':fin([(tailx,0,h*.1),(tailx-.45,0,T*1.15),(tailx-.62,0,T*1.2),(tailx-.3,0,0),(tailx-.62,0,-T*1.2),(tailx-.45,0,-T*1.15),(tailx,0,-h*.1)],y=.02)
    elif tail=='round':fin([(tailx,0,h*.18),(tailx-.4,0,T*.85),(tailx-.62,0,T*.4),(tailx-.66,0,0),(tailx-.62,0,-T*.4),(tailx-.4,0,-T*.85),(tailx,0,-h*.18)],y=.02)
    elif tail=='flow':fin([(tailx,0,h*.12),(tailx-.7,0,T*1.2),(tailx-1.05,0,T*.9),(tailx-.75,0,0),(tailx-1.05,0,-T*.9),(tailx-.7,0,-T*1.2),(tailx,0,-h*.12)],.02,y=.02)
    if sh=='ray':
        bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=.05,radius2=.005,depth=1.6,location=(-1.55,0,0));tl=own(bpy.context.object);tl.rotation_euler.y=math.radians(90);tl.data.materials.append(sk)
    D=S['dorsal']
    if sh=='eel':
        pts=[(x/10*nose,0,h*.55*(.35+.65*math.sin(math.pi*min(1,max(0,(x/10+1)/2*1.1)))**.5)+math.sin(x/10*nose*3.2)*.07) for x in range(-9,8)]
        fin(pts+[(p[0],0,p[2]+.12) for p in reversed(pts)],.02,y=.0)
    elif D>0 and sh not in('ray',):
        top=h*(.62 if sh!='puffer' else .75)
        if sh=='sword':fin([(-.7,0,top*.7),(.45,0,top*.85),(.15,0,top+1.05),(-.5,0,top+.55)],y=.02)
        else:fin([(-.6*Lx,0,top*.8),(.35*Lx,0,top*1.05),(.1*Lx,0,top+.5*D*max(.6,h*1.6)),(-.62*Lx,0,top+.35*D*max(.6,h*1.4))],y=.02)
        if sh not in('puffer','angler'):fin([(-.4*Lx,0,-h*.55),(.05*Lx,0,-h*.7),(-.3*Lx,0,-h*1.2)],y=.02)
    if sh not in('eel','ray'):
        p=fin([(.35,0,0),(.0,0,.12),(-.12,0,-.14)],.02,-.3*(1.6 if sh=='puffer' else 1));p.rotation_euler.x=math.radians(-12);p.location.x=.35*Lx
    # ---- face: eyes both sides, mouth, lips ----
    em=mat('eye',(1,1,1,1),.15);pm=mat('pupil',(0.01,0.01,0.015,1),.05)
    if sh=='ray':eye=[(.42,.2,h*2.0),(.42,-.2,h*2.0)];er=.1
    else:
        ex={'puffer':.5,'angler':.62,'eel':nose*.82,'sword':nose*.62}.get(sh,nose*.64);ez={'puffer':.25,'angler':.3,'cat':.1}.get(sh,.28)*max(h,.2)/.42*.42
        ey=-0.17*(2.45 if sh=='puffer' else 1.3 if sh=='angler' else .9 if sh=='eel' else 1);eye=[(ex,ey,ez),(ex,-ey,ez)];er=.17 if sh not in('eel',) else .13
    for (x,y,z) in eye:
        s=1 if y<0 else -1
        bpy.ops.mesh.primitive_uv_sphere_add(radius=er,location=(x,y,z));o=own(bpy.context.object);o.scale.y=.6;o.data.materials.append(em);bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=er*.6,location=(x+er*.28,y-s*er*.48,z));o=own(bpy.context.object);o.scale.y=.6;o.data.materials.append(pm);bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=er*.22,location=(x+er*.42,y-s*er*.82,z+er*.32));o=own(bpy.context.object);o.data.materials.append(em);bpy.ops.object.shade_smooth()
    lip=mat('lip',lin(shade(col[0],-.35)),.4)
    if sh!='ray':
        mx={'puffer':.72,'angler':nose*.98}.get(sh,nose*.97);mz=-h*.08 if sh!='puffer' else -.1
        wide=1.6 if sh=='angler' else 1
        for side in (1,-1):
            cu=bpy.data.curves.new('mouth','CURVE');cu.dimensions='3D';cu.bevel_depth=.026;cu.bevel_resolution=4
            sp=cu.splines.new('BEZIER');sp.bezier_points.add(2)
            yy=(-.07 if sh not in('puffer','angler') else -.22)*side
            for bp,pt in zip(sp.bezier_points,[(mx,yy*.6,mz+.02),(mx-.07*wide,yy*1.6,mz-.08*wide),(mx-.2*wide,yy*2.0,mz-.09*wide)]):bp.co=pt;bp.handle_left_type=bp.handle_right_type='AUTO'
            mo=bpy.data.objects.new('mouth',cu);sc.collection.objects.link(mo);mo.data.materials.append(pm);own(mo)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.07,location=(mx+.02,0,mz));o=own(bpy.context.object);o.scale=(.6,1.6 if sh not in('puffer','angler') else 3.2,1);o.data.materials.append(lip);bpy.ops.object.shade_smooth()
    else:
        cu=bpy.data.curves.new('mouth','CURVE');cu.dimensions='3D';cu.bevel_depth=.025
        sp=cu.splines.new('BEZIER');sp.bezier_points.add(2)
        for bp,pt in zip(sp.bezier_points,[(.66,-.13,h*1.5),(.74,0,h*1.45),(.66,.13,h*1.5)]):bp.co=pt;bp.handle_left_type=bp.handle_right_type='AUTO'
        mo=bpy.data.objects.new('mouth',cu);sc.collection.objects.link(mo);mo.data.materials.append(pm);own(mo)
    # ---- extras ----
    if sh in('cat','koi'):
        wm=mat('whisk',lin(shade(col[0],-.45)),.6)
        for side in (1,-1):
            for k,(dx,dz) in enumerate(((.5,-.05),(.3,-.2)) if sh=='cat' else ((0,0),)):
                cu=bpy.data.curves.new('wh','CURVE');cu.dimensions='3D';cu.bevel_depth=.014 if sh=='cat' else .018
                sp=cu.splines.new('BEZIER');sp.bezier_points.add(1);x0=nose*.95
                sp.bezier_points[0].co=(x0,-.08*side,-h*.05)
                sp.bezier_points[1].co=(x0-.25-dx*.5,-.22*side,-h*.05-.22-dx*.3+dz) if sh=='cat' else (x0-.04,-.14*side,-h*.05-.14)
                for bp in sp.bezier_points:bp.handle_left_type=bp.handle_right_type='AUTO'
                o=bpy.data.objects.new('wh',cu);sc.collection.objects.link(o);o.data.materials.append(wm);own(o)
    if sh=='sword':
        bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=.07,radius2=.008,depth=.95,location=(nose+.4,0,.0));o=own(bpy.context.object);o.rotation_euler.y=math.radians(90);o.data.materials.append(mat('bill',lin(shade(col[0],-.2)),.35))
    if sh=='puffer':
        spm=mat('spike',lin(shade(col[1],-.2)),.4)
        for i in range(26):
            a=i*2.39996;zz=-.75+1.5*((i+.5)/26);r=math.sqrt(max(0,1-zz*zz))
            d=Vector((math.cos(a)*r*.9,math.sin(a)*r*.62,zz*.82))
            if d.y>.1:continue
            bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=.045,depth=.16,location=d*1.04);o=own(bpy.context.object);o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(spm)
    if sh=='angler':
        cu=bpy.data.curves.new('stalk','CURVE');cu.dimensions='3D';cu.bevel_depth=.022
        sp=cu.splines.new('BEZIER');sp.bezier_points.add(1);sp.bezier_points[0].co=(.35,0,h*.8);sp.bezier_points[1].co=(1.15,0,h*1.35)
        sp.bezier_points[0].handle_right_type=sp.bezier_points[0].handle_left_type='FREE';sp.bezier_points[0].handle_right=(.5,0,h*2.0)
        sp.bezier_points[1].handle_left_type=sp.bezier_points[1].handle_right_type='AUTO'
        o=bpy.data.objects.new('stalk',cu);sc.collection.objects.link(o);o.data.materials.append(mat('st',lin(shade(col[0],-.3)),.5));own(o)
        glowm=mat('bulb',lin(col[3]),.3,**{'Emission Strength':6.0});glowm.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin(col[3])
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.11,location=(1.15,0,h*1.35));o=own(bpy.context.object);o.data.materials.append(glowm);bpy.ops.object.shade_smooth()
        tm=mat('tooth',(1,1,1,1),.3)
        for i in range(5):
            bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=.03,depth=.09,location=(nose*.98-i*.07,-.3+.0*i,-h*.07));o=own(bpy.context.object);o.rotation_euler.x=math.radians(180);o.data.materials.append(tm)
    for o in parts:
        for c in list(o.users_collection):c.objects.unlink(o)
        oc.objects.link(o)
    if sh=='ray':
        root=bpy.data.objects.new('root',None);sc.collection.objects.link(root)
        for o in parts:o.parent=root
        root.rotation_euler=(math.radians(72),0,0)
    return parts
def render(spec,path):
    sc,oc=reset();build(spec,sc,oc)
    bpy.context.view_layer.update()
    pts=[]
    for o in oc.objects:
        if o.type in('MESH','CURVE'):pts+=[o.matrix_world@Vector(c) for c in o.bound_box]
    xs=[p.x for p in pts];zs=[p.z for p in pts]
    cx=(min(xs)+max(xs))/2;cz=(min(zs)+max(zs))/2;wid=max(xs)-min(xs);hei=max(zs)-min(zs)
    asp=1.6;scale=max(wid,hei*asp)*1.12
    cam=bpy.data.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=scale
    co=bpy.data.objects.new('cam',cam);sc.collection.objects.link(co);sc.camera=co;co.location=(cx,-10,cz);co.rotation_euler=(math.radians(90),0,0)
    def light(t,e,loc,rot,size=4):
        l=bpy.data.lights.new(t,'AREA');l.energy=e;l.size=size;o=bpy.data.objects.new(t,l);o.location=loc;o.rotation_euler=[math.radians(r) for r in rot];sc.collection.objects.link(o)
    light('key',900,(3,-5,5),(50,0,30));light('fill',320,(-4,-4,1),(80,0,-45),6);light('rim',700,(-2,4,4),(-50,0,180),3)
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,.85,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
    sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SAMPLES;sc.cycles.use_denoising=True
    sc.render.film_transparent=True;sc.render.resolution_x=RX;sc.render.resolution_y=int(RX/asp);sc.view_settings.view_transform='Standard'
    sc.render.use_freestyle=True;sc.render.line_thickness_mode='RELATIVE';fs=sc.view_layers[0].freestyle_settings
    ls=fs.linesets[0] if len(fs.linesets) else fs.linesets.new('outline')
    if ls.linestyle is None: ls.linestyle=bpy.data.linestyles.new('line')
    ls.linestyle.thickness=2.6;ls.linestyle.color=(0.08,0.06,0.04);ls.select_by_collection=True;ls.collection=oc;ls.select_crease=False
    sc.render.filepath=path;bpy.ops.render.render(write_still=True)
os.makedirs(OUTDIR,exist_ok=True)
for f in FISH:
    if ONLY and f['id'] not in ONLY and f['shape'] not in ONLY and f['pattern'] not in ONLY:continue
    render(f,os.path.join(OUTDIR,f['id']+'.png'))

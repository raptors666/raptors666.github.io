"""Petit constructeur de maillages (boites, solides de revolution, polygones extrudes) pour Blender."""
import bpy, bmesh, math, numpy as np
from mathutils import Matrix, Vector
TILE=dict(parquet=2,tapisserie=2.4,damier=2.6,pierre=2.2,platre=3,boiserie=1.4,tapis=1.6,cloison=2.4,pont=2.)
MATS={}
def lin(c): return tuple(c)+(1,)
def material(n,texdir=None):
    if n in MATS: return MATS[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.7; m.use_backface_culling=False
    if n in TILE or n=='tableaux':
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{texdir}/{n}.jpg'); nt.links.new(t.outputs[0],b.inputs['Base Color'])
    else:
        v=nt.nodes.new('ShaderNodeVertexColor'); v.layer_name='Col'; nt.links.new(v.outputs[0],b.inputs['Base Color'])
        if n=='lueur': nt.links.new(v.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=2
    MATS[n]=m; return m
class MB:
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.m=[];s.c=[];s.sm=[];s.M=Matrix()
    def add(s,vs,faces,mat,col=(1,1,1),uvs=None,smooth=False,uvaxis=None):
        o=len(s.v); W=[s.M@Vector(p) for p in vs]; s.v+=[tuple(p) for p in W]
        for i,f in enumerate(faces):
            s.f.append([o+k for k in f]); s.m.append(mat); s.c.append(col); s.sm.append(smooth)
            if uvs: s.uv.append(uvs[i]); continue
            P=[Vector(vs[k]) for k in f]; n=(P[1]-P[0]).cross(P[2]-P[0]); a=[abs(q) for q in n]; k=a.index(max(a)); t=TILE.get(mat,1)
            ax=[(1,2),(0,2),(0,1)][k]
            if uvaxis is not None and uvaxis!=k: v_=uvaxis; u_=3-k-v_; ax=(u_,v_)
            s.uv.append([(p[ax[0]]/t,p[ax[1]]/t) for p in P])
        return s
    def box(s,c,d,mat='detail',col=(1,1,1),rot=0.,rx=0.,ry=0.,skip=''):
        """c = centre, d = dimensions ; grain dans le sens de la longueur"""
        x,y,z=[q/2 for q in d]; V=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
        F=dict(b=(0,3,2,1),t=(4,5,6,7),f=(0,1,5,4),r=(1,2,6,5),k=(2,3,7,6),l=(3,0,4,7)); old=s.M
        # decalage d'UV pour varier le grain
        s.M=old@Matrix.Translation(c)@Matrix.Rotation(rot,4,'Z')@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')
        o=len(s.uv); s.add(V,[F[k] for k in F if k not in skip],mat,col,uvaxis=int(np.argmax(d))); h=(hash((round(c[0],2),round(c[1],2),round(c[2],2)))%97)/97
        for i in range(o,len(s.uv)): s.uv[i]=[(u+h,w+h*3) for u,w in s.uv[i]]
        s.M=old; return s
    def lathe(s,prof,mat='detail',col=(1,1,1),n=12,c=(0,0,0),smooth=True,axis='Z',caps=True):
        old=s.M; s.M=old@Matrix.Translation(c)@({'Z':Matrix(),'Y':Matrix.Rotation(-math.pi/2,4,'X'),'X':Matrix.Rotation(math.pi/2,4,'Y')}[axis])
        V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in prof for i in range(n)]; F=[];U=[];t=TILE.get(mat,1); R=max(r for r,_ in prof); L=0
        for j in range(len(prof)-1):
            L2=L+math.dist(prof[j],prof[j+1])
            for i in range(n):
                k=(i+1)%n; F.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i)); a,b=[2*math.pi*R*q/n/t for q in(i,i+1)]; U.append([(a,L/t),(b,L/t),(b,L2/t),(a,L2/t)])
            L=L2
        s.add(V,F,mat,col,U,smooth)
        if caps:
            for j,rev in((0,1),(len(prof)-1,0)):
                if prof[j][0]>.002: q=[(j*n+i) for i in range(n)]; s.add([V[a] for a in q],[list(range(n))[::-1] if rev else list(range(n))],mat,col)
        s.M=old; return s
    def tube(s,pts,r,mat='detail',col=(1,1,1),n=6):
        P=[Vector(p) for p in pts]; V=[];F=[]
        for i,p in enumerate(P):
            t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); a=t.orthogonal().normalized() if i==0 else (a-t*a.dot(t)).normalized(); b=t.cross(a); q=r[i] if isinstance(r,(list,tuple)) else r
            V+=[tuple(p+(a*math.cos(2*math.pi*k/n)+b*math.sin(2*math.pi*k/n))*q) for k in range(n)]
        for i in range(len(P)-1): F+=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for k in range(n)]
        s.add(V,F,mat,col,smooth=True); s.add(V[:n],[tuple(range(n))[::-1]],mat,col); return s.add(V[-n:],[tuple(range(n))],mat,col)
    def prism(s,poly,z0,z1,mat='detail',col=(1,1,1),rot=None):
        """polygone (x,y) sens trigo, extrude en z"""
        old=s.M
        if rot is not None: s.M=old@rot
        n=len(poly); V=[(x,y,z0) for x,y in poly]+[(x,y,z1) for x,y in poly]; s.add(V,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],mat,col); s.M=old; return s
    def mesh(s,name,texdir=None):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); names=list(dict.fromkeys(s.m))
        for n in names: me.materials.append(material(n,texdir))
        me.polygons.foreach_set('material_index',[names.index(m) for m in s.m]); me.polygons.foreach_set('use_smooth',s.sm)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv',[q for f in s.uv for p in f for q in p])
        ca=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); ca.data.foreach_set('color',[q for f,c in zip(s.f,s.c) for _ in f for q in (*c,1.)]); me.update(); return me
def obj(me,coll=None,loc=(0,0,0),rot=0.,scale=1.):
    o=bpy.data.objects.new(me.name,me); o.location=loc; o.rotation_euler=(0,0,rot); o.scale=(scale,)*3; (coll or bpy.context.scene.collection).objects.link(o); return o
def export(objs,path,**k):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    kw=dict(filepath=path,use_selection=True,export_format='GLB',export_image_format='NONE',export_yup=True,export_apply=False,export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False); kw.update(k); bpy.ops.export_scene.gltf(**kw)

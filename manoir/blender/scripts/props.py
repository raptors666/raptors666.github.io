"""Blaster, gants, coequipier, porte. Usage : python props.py <textures> <sortie>"""
import sys, math, numpy as np
sys.argv, (T,O) = ['x','gants','/tmp'], sys.argv[1:3]
import bpy, bmesh
from mathutils import Matrix, Vector
from skimage.measure import marching_cubes
from common import *
import characters as C
from characters import cap,ell,sph,box as sbox,su,sub,many,mir,ss,fbm,V
bpy.ops.wm.read_factory_settings(use_empty=True)
GM=(.115,.12,.13); BK=(.018,.018,.02); BR=(.55,.33,.09); BL=(.12,.5,1.); ST=(.24,.25,.27)
def bevel(o,w=.0012):
    m=o.modifiers.new('chanfrein','BEVEL'); m.width=w; m.segments=2; m.limit_method='ANGLE'; m.angle_limit=.6; m.harden_normals=True
    for p in o.data.polygons: p.use_smooth=True
    bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='chanfrein')
SIDE=Matrix(((0,0,1,0),(1,0,0,0),(0,1,0,0),(0,0,0,1)))   # polygone (y,z) extrude selon x
def blaster():
    b=MB(); P=lambda poly,w,col,m='detail',x=0: b.prism(poly,x-w/2,x+w/2,m,col,SIDE)
    P([(-.05,.036),(.115,.036),(.128,.046),(.128,.078),(.118,.088),(-.052,.088),(-.066,.074),(-.066,.052)],.034,GM)   # corps
    P([(-.045,.080),(.10,.080),(.092,.096),(-.036,.096)],.024,ST)
    P([(-.030,.040),(.022,.040),(.004,-.060),(-.012,-.078),(-.052,-.078),(-.056,-.066)],.028,BK)                       # crosse
    P([(-.056,-.074),(-.006,-.074),(-.010,-.084),(-.058,-.084)],.031,BR)
    for i in range(7): z=-.058+i*.013; y=-.052+(z+.066)*.25; b.box((0,y+.024,z),(.0305,.036,.0045),'detail',(.035,.035,.04),rx=.22)
    P([(.018,.036),(.076,.036),(.076,.029),(.068,.004),(.060,-.004),(.012,-.004),(.012,.002),(.057,.002),(.064,.008),(.069,.030),(.018,.030)],.009,ST)  # pontet
    P([(.034,.034),(.044,.034),(.040,.020),(.043,.010),(.037,.008),(.032,.020)],.007,BR)
    for s in(-1,1):
        b.box((s*.0172,.030,.064),(.002,.092,.018),'detail',BR); b.box((s*.0183,.030,.064),(.002,.084,.011),'lueur',BL)
        for i in range(5): b.box((s*.0192,-.004+i*.017,.064),(.0016,.0022,.0125),'detail',BK)
        for i in range(5): b.box((s*.0175,-.030-i*.0058,.066),(.0022,.0028,.026),'detail',ST,rx=-.2)
        b.lathe([(.006,0),(.006,.003),(.004,.004)],col=BR,n=10,c=(s*.017,.098,.046),axis='X')
    b.lathe([(.011,.12),(.011,.232),(.016,.234),(.0165,.256),(.0135,.262),(.009,.262),(.0085,.235)],col=GM,n=16,c=(0,0,.062),axis='Y')
    for y in(.142,.184):
        b.lathe([(.013,y-.004),(.021,y-.002),(.021,y+.003),(.0165,y+.004),(.0165,y+.022),(.021,y+.023),(.021,y+.028),(.013,y+.030)],col=ST,n=18,c=(0,0,.062),axis='Y')
        for k in range(3): b.lathe([(.0168,y+.005+k*.006),(.0196,y+.0065+k*.006),(.0168,y+.008+k*.006)],mat='lueur',col=BL,n=18,c=(0,0,.062),axis='Y',caps=False)
    b.lathe([(.017,.2345),(.0178,.237),(.0178,.241),(.017,.2435)],col=BR,n=16,c=(0,0,.062),axis='Y',caps=False)
    b.box((0,.158,.036),(.012,.074,.010),'detail',GM)                                                                      # lampe
    b.lathe([(.008,.10),(.0095,.105),(.0095,.17),(.0125,.18),(.0125,.198),(.0105,.198),(.010,.193)],col=BK,n=14,c=(0,0,.024),axis='Y'); b.lathe([(.0103,.1945),(.0,.1945)],mat='lueur',col=(.9,.95,1.),n=14,c=(0,0,.024),axis='Y',caps=False)
    P([(-.028,.095),(.030,.095),(.026,.103),(-.024,.103)],.022,BK)                                                          # viseur
    for s in(-1,1): P([(.006,.102),(.022,.102),(.018,.130),(.010,.130)],.0025,BK,x=s*.0145)
    b.box((0,.0145,.131),(.0315,.009,.003),'detail',BK)
    me=b.mesh('blaster'); o=obj(me); bevel(o); return o
def sdf_mesh(name,f,col,lo,hi,vox,tris):
    n=((np.array(hi)-lo)/vox).astype(int)+1; G=np.stack(np.meshgrid(*[lo[i]+np.arange(n[i])*vox for i in range(3)],indexing='ij'),-1).reshape(-1,3).astype(np.float32)
    d=np.concatenate([f(q) for q in np.array_split(G,8)]).reshape(n); d=np.pad(d,1,constant_values=1.); v,F,_,_=marching_cubes(d,0.); v=np.array(lo)+(v-1)*vox
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],F.tolist()); o=obj(me); bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/len(F); bpy.ops.object.modifier_apply(modifier='d')
    co=np.array([q.co[:] for q in me.vertices],np.float32); c,gl=col(co); ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.c_[c,np.ones(len(c))].astype(np.float32).ravel()); me.color_attributes.active_color=ca
    me.materials.append(material('detail')); me.materials.append(material('lueur')); me.uv_layers.new(name='UVMap')
    for p in me.polygons: p.use_smooth=True; p.material_index=int(gl[list(p.vertices)].sum()>=2)
    return o
def chain(P,pts,r,k=.004):
    d=cap(P,pts[0],pts[1],r[0],r[1])
    for i in range(1,len(pts)-1): d=su(d,cap(P,pts[i],pts[i+1],r[i],r[i+1]),k)
    return d
def hand_parts(P):
    f=[chain(P,[(.026,-.022,z),(.031,.020,z),(.016,.044,z),(-.014,.042,z),(-.026,.018,z-.002)],[.0105,.0105,.0100,.0092,.0082]) for z in(-.002,-.0225,-.042)]
    idx=chain(P,[(.026,-.018,.020),(.031,.026,.022),(.017,.047,.021),(.002,.046,.020)],[.0105,.0100,.0092,.0082]); th=chain(P,[(.014,-.046,.004),(-.010,-.044,.026),(-.026,-.012,.034),(-.025,.012,.033)],[.015,.0125,.0105,.0088])
    palm=many(.02,ell(P,(.024,-.034,-.012),(.017,.028,.042)),ell(P,(.006,-.050,-.012),(.024,.016,.038))); w=cap(P,(.012,-.062,-.022),(.012,-.135,-.045),.029,.031); cuff=cap(P,(.012,-.098,-.033),(.012,-.165,-.055),.036,.040)
    return many(.006,*f,idx,th),palm,w,cuff
def glove(P):
    a,b,c,d=hand_parts(P); k=np.min([sph(P,(.034,.010,z),.0095) for z in(-.042,-.0225,-.002,.021)],axis=0)
    return np.minimum(su(su(a,b,.012),c,.02),np.minimum(d,k))+.0008*np.sin(P[:,1]*420)*(P[:,1]<-.09)
def gcol(P):
    a,b,c,d=hand_parts(P); k=np.min([sph(P,(.034,.010,z),.0095) for z in(-.042,-.0225,-.002,.021)],axis=0); n=(.6+.8*fbm(P,(90,90,90),3))[:,None]
    C_=np.where((d<.001)[:,None],V(.10,.11,.07),V(.045,.04,.036)); C_=np.where((k<.0015)[:,None],V(.16,.17,.18),C_); band=np.zeros(len(P),bool); return np.where(band[:,None],V(.12,.5,1.),C_*n),band
def ally_head(P):
    Q=mir(P); d=ell(Q,(0,0,.02),(.082,.10,.105)); d=su(d,ell(Q,(0,.035,-.05),(.058,.06,.05)),.03); h=np.maximum(np.abs(ell(Q,(0,-.008,.045),(.105,.125,.108)))-.008,.035-Q[:,2]-.25*np.clip(-Q[:,1],0,1)); d=np.minimum(d,h)
    d=np.minimum(d,sbox(Q,(0,.093,.018),(.066,.018,.026),.014)); d=np.minimum(d,cap(Q,(.028,.085,-.05),(.05,.125,-.062),.02,.023)); return d
def ally_head_c(P):
    Q=mir(P); n=(.6+.8*fbm(P,(40,40,40),3))[:,None]; g=(sbox(Q,(0,.10,.018),(.058,.02,.017),.01)<.002)&(P[:,1]>.10); c=np.where((P[:,2]>.03)[:,None],V(.10,.115,.075),V(.05,.05,.05)); return np.where(g[:,None],V(.12,.5,1.),c*n),g
def ally_body(P):
    Q=mir(P); z=P[:,2]; d=many(.07,ell(Q,(0,0,-.05),(.17,.12,.17)),ell(Q,(0,0,-.30),(.145,.105,.18)),cap(Q,(0,0,.06),(.17,0,.045),.06)); d=su(d,cap(Q,(0,0,.08),(0,0,.17),.052),.03); d=su(d,cap(Q,(.18,0,.04),(.235,.02,-.11),.056,.045),.03)
    r=np.hypot(P[:,0]/(.15+.25*np.clip(-.36-z,0,1)),P[:,1]/(.115+.22*np.clip(-.36-z,0,1))); sk=np.maximum(np.maximum((r-1)*.13,z+.36),-.72-z+.05*fbm(P,(16,16,3),2)); d=su(d,sk+.008*np.sin(np.arctan2(P[:,1],P[:,0])*12),.03)
    for x,zz in((.05,-.10),(.05,-.235),(.115,-.235)): d=np.minimum(d,sbox(Q,(x,.112,zz),(.03,.024,.042),.008))
    return np.minimum(d,sbox(Q,(0,-.15,-.12),(.11,.05,.16),.03))
def ally_body_c(P):
    n=(.6+.8*fbm(P,(30,30,30),3))[:,None]; c=np.where((P[:,2]<-.36)[:,None],V(.075,.055,.035),V(.085,.095,.065)); c=np.where((np.abs(P[:,1])>.115)[:,None],V(.05,.045,.03),c); g=np.zeros(len(P),bool); return np.where(g[:,None],V(.12,.5,1.),c*n),g
def porte():
    """un battant : charniere en x=0, s'etend vers +x"""
    b=MB(); W,H=.9,2.7; b.box((W/2,0,H/2),(W,.07,H),'boiserie')
    for z0,z1 in((.18,1.0),(1.15,1.95),(2.08,2.55)):
        for s in(-1,1):
            c=(z0+z1)/2; b.box((W/2,s*.04,c),(.56,.022,z1-z0),'boiserie')
            for x in(.13,.77): b.box((x,s*.045,c),(.045,.03,z1-z0+.05),'boiserie')
            for z in(z0,z1): b.box((W/2,s*.0435,z),(.66,.03,.045),'boiserie')
    for s in(-1,1): b.lathe([(.012,0),(.012,.04),(.034,.055),(.036,.075),(.02,.09)],col=BR,n=12,c=(.82,s*.035,1.05),axis='Y') if s>0 else b.lathe([(.02,-.09),(.036,-.075),(.034,-.055),(.012,-.04),(.012,0)],col=BR,n=12,c=(.82,-.035,1.05),axis='Y')
    for z in(.35,1.35,2.35): b.box((.16,0,z),(.32,.084,.05),'detail',(.05,.05,.055))
    return obj(b.mesh('porte',T))
def boule():
    b=MB(); b.lathe([(math.sin(math.pi*i/6)*.5,-math.cos(math.pi*i/6)*.5) for i in range(7)],mat='lueur',n=10,caps=False); return obj(b.mesh('sphere'))
A=[blaster(),sdf_mesh('gant',glove,gcol,(-.06,-.21,-.12),(.08,.075,.07),.0022,2600),sdf_mesh('allie_tete',ally_head,ally_head_c,(-.14,-.16,-.13),(.14,.18,.19),.006,1800),sdf_mesh('allie_corps',ally_body,ally_body_c,(-.34,-.34,-.76),(.34,.34,.2),.012,2600),porte(),boule()]
export(A,f'{O}/props.glb'); print('EXPORT',[(o.name,sum(len(p.vertices)-2 for p in o.data.polygons)) for o in A])
for i,o in enumerate(A): o.location.x=i*1.1
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{O}/props.blend')

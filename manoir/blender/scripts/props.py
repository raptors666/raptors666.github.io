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
# ---- armes a feu : meme repere que le blaster (poignee a l'origine, canon vers +y) ----
WD=(.055,.017,.006); WL=(.105,.034,.010); GR=(.032,.034,.038); GM_=(.045,.047,.052); BS=(.42,.30,.10); RD=(.35,.03,.02)
def pan(b): return lambda poly,w,col,m='detail',x=0: b.prism(poly,x-w/2,x+w/2,m,col,SIDE)
def tub(b,y0,y1,r,col,z,n=14,m='detail',x=0,r1=None): b.lathe([(r,y0),(r if r1 is None else r1,y1)],mat=m,col=col,n=n,c=(x,0,z),axis='Y')
def poignee(b,col,m='detail',w=.028):
    pan(b)([(-.030,.040),(.022,.040),(.004,-.060),(-.012,-.078),(-.052,-.078),(-.056,-.066)],w,col,m)
    for i in range(6): z=-.055+i*.014; y=-.052+(z+.066)*.25; b.box((0,y+.024,z),(w+.002,.034,.004),m,tuple(q*.55 for q in col),rx=.22)
def pontet(b,col=GR):
    P=pan(b); P([(.018,.038),(.074,.038),(.074,.030),(.067,.004),(.059,-.003),(.012,-.003),(.012,.002),(.056,.002),(.063,.008),(.068,.031),(.018,.031)],.008,col); P([(.034,.036),(.044,.036),(.040,.020),(.044,.010),(.038,.008),(.032,.020)],.006,ST)
def fin(b,n,w=.0012): o=obj(b.mesh(n)); bevel(o,w); return o
def ak47():
    b=MB(); P=pan(b); poignee(b,WD,'bois'); pontet(b)
    P([(-.105,.038),(.165,.038),(.165,.078),(-.105,.078)],.034,GM_); P([(-.105,.077),(.120,.077),(.120,.094),(.108,.102),(-.090,.102),(-.105,.090)],.030,GR)      # boitier, couvercle
    for i in range(7): P([(-.070+i*.026,.080),(-.062+i*.026,.080),(-.062+i*.026,.100),(-.070+i*.026,.100)],.0325,GM_)
    P([(-.103,.078),(-.103,.046),(-.150,.036),(-.350,-.022),(-.362,-.020),(-.362,.072),(-.350,.076),(-.160,.078)],.032,WL,'bois'); P([(-.362,-.022),(-.370,-.020),(-.370,.074),(-.362,.074)],.034,BK)       # crosse
    A=[];B=[]
    for i in range(9): t=i/8; a=t*.62; A.append((.062+.30*(1-math.cos(a)),.040-.30*math.sin(a))); B.append((.126+.235*(1-math.cos(a)),.040-.235*math.sin(a)))
    for i in range(8): P([A[i],B[i],B[i+1],A[i+1]][::-1],.024,GR); P([A[i],B[i],((B[i][0]*3+B[i+1][0])/4,(B[i][1]*3+B[i+1][1])/4),((A[i][0]*3+A[i+1][0])/4,(A[i][1]*3+A[i+1][1])/4)][::-1],.0265,GM_)            # chargeur courbe
    P([(.165,.040),(.172,.034),(.300,.040),(.308,.046),(.308,.068),(.165,.068)],.040,WL,'bois'); P([(.178,.074),(.300,.074),(.300,.094),(.292,.099),(.186,.099),(.178,.094)],.030,WL,'bois')                  # garde-main
    for k in range(3):
        for s in(-1,1): b.box((s*.0205,.205+k*.034,.056),(.002,.020,.006),'detail',BK)
    P([(.165,.034),(.176,.034),(.176,.100),(.165,.100)],.042,GR); P([(.306,.040),(.316,.040),(.316,.098),(.306,.098)],.036,GR)
    tub(b,.30,.480,.0085,GR,.060); tub(b,.31,.395,.0095,GM_,.088); P([(.392,.050),(.412,.050),(.412,.082),(.396,.100),(.388,.100)],.018,GR)                                       # canon, emprunt de gaz
    P([(.440,.050),(.458,.050),(.458,.120),(.450,.128),(.446,.128),(.440,.110)],.016,GR); tub(b,.476,.512,.0115,GM_,.060); tub(b,.300,.470,.003,ST,.040,8)
    P([(.120,.098),(.172,.098),(.172,.106),(.140,.116),(.126,.116)],.018,BK); P([(.128,.114),(.132,.114),(.132,.122),(.128,.122)],.022,BK)
    b.box((.0225,.070,.088),(.016,.010,.008),'detail',ST); b.box((.0180,.030,.086),(.002,.070,.012),'detail',BK); b.box((.0178,-.010,.060),(.003,.090,.008),'detail',ST,rx=-.05)
    for y in(-.080,-.050,.150):
        for s in(-1,1): b.lathe([(.004,0),(.004,.0015),(.002,.002)],col=ST,n=8,c=(s*.017 if s>0 else -.019,y,.050),axis='X')
    return fin(b,'ak47')
def pompe():
    b=MB(); P=pan(b); pontet(b)
    P([(-.080,.038),(.120,.038),(.128,.046),(.128,.090),(.116,.098),(-.050,.098),(-.080,.080)],.036,GM_)
    P([(-.030,.040),(.022,.040),(.004,-.058),(-.014,-.072),(-.048,-.070),(-.056,-.050),(-.062,.010)],.030,WD,'bois')
    P([(-.078,.082),(-.078,.040),(-.130,.022),(-.330,-.030),(-.345,-.028),(-.345,.066),(-.330,.070),(-.140,.076)],.034,WD,'bois'); P([(-.345,-.032),(-.362,-.028),(-.362,.070),(-.345,.070)],.036,RD)
    tub(b,.126,.560,.0125,GR,.082,18); tub(b,.548,.560,.0140,ST,.082,18); tub(b,.559,.561,.0095,BK,.082,14); tub(b,.126,.500,.0120,GM_,.052,16); tub(b,.496,.512,.0135,ST,.052,16)
    P([(.480,.044),(.494,.044),(.494,.092),(.480,.092)],.020,GR)
    b.lathe([(.017,.195),(.0215,.200),(.0215,.345),(.017,.350)],mat='bois',col=WL,n=16,c=(0,0,.050),axis='Y')
    for i in range(9): b.lathe([(.0216,.208+i*.0155),(.0232,.211+i*.0155),(.0232,.217+i*.0155),(.0216,.220+i*.0155)],mat='bois',col=WD,n=16,c=(0,0,.050),axis='Y',caps=False)
    b.box((.0188,.045,.076),(.002,.075,.022),'detail',ST); b.box((-.0188,.030,.066),(.002,.10,.016),'detail',GR)
    for i in range(4):                                                                                                         # cartouches de reserve
        b.lathe([(.0085,0),(.0085,.042)],col=RD,n=10,c=(-.0275,-.045+i*.021,.050)); b.lathe([(.0092,-.012),(.0092,.002)],col=BS,n=10,c=(-.0275,-.045+i*.021,.050))
    b.box((-.022,-.013,.062),(.006,.092,.012),'detail',BK); b.lathe([(.003,0),(.003,.004),(.0015,.006)],col=BS,n=8,c=(0,.550,.0945))
    P([(-.040,.097),(.110,.097),(.110,.102),(-.040,.102)],.010,BK)
    return fin(b,'pompe')
def mitraillette():
    b=MB(); P=pan(b); poignee(b,BK,w=.030); pontet(b,GM_)
    P([(-.110,.038),(.150,.038),(.158,.046),(.158,.092),(.150,.100),(-.110,.100),(-.116,.092),(-.116,.044)],.038,GM_)
    for i in range(3): b.box((0,-.020+i*.050,.052+0*i),(.0405,.034,.005),'detail',GR)
    b.box((0,.020,.1015),(.012,.150,.003),'detail',BK); b.lathe([(.007,0),(.007,.010),(.0095,.012),(.0095,.018),(.007,.020)],col=ST,n=12,c=(0,.050,.100))
    P([(-.012,-.078),(-.050,-.078),(-.070,-.185),(-.032,-.185)],.022,GR); P([(-.030,-.185),(-.072,-.185),(-.074,-.194),(-.031,-.194)],.026,BK)                                      # chargeur dans la poignee
    for i in range(4): P([(-.018-i*.0045,-.098-i*.022),(-.052-i*.0045,-.098-i*.022),(-.053-i*.0045,-.102-i*.022),(-.019-i*.0045,-.102-i*.022)],.0235,BK)
    tub(b,.156,.176,.0175,GR,.070,16); tub(b,.174,.232,.0100,GM_,.070,14); tub(b,.231,.233,.0065,BK,.070,12)
    P([(.120,.099),(.146,.099),(.142,.120),(.126,.120)],.006,BK); P([(-.100,.099),(-.080,.099),(-.084,.118),(-.096,.118)],.022,BK)
    P([(.080,.038),(.150,.038),(.146,.022),(.086,.022)],.034,BK)
    for s in(-1,1): b.box((s*.0205,-.055,.070),(.003,.110,.012),'detail',ST); b.box((s*.0205,.045,.052),(.003,.090,.006),'detail',ST)
    P([(-.116,.046),(-.122,.046),(-.122,.092),(-.116,.092)],.034,BK); b.box((.0198,.060,.082),(.002,.060,.016),'detail',BK)
    return fin(b,'mitraillette')
def revolver():
    b=MB(); P=pan(b); pontet(b,ST)
    P([(-.032,.046),(.018,.046),(.012,.006),(.000,-.052),(-.010,-.070),(-.050,-.074),(-.062,-.060),(-.046,-.010)],.030,WD,'bois')
    P([(-.044,.036),(.110,.036),(.110,.050),(.014,.050),(.014,.094),(.110,.094),(.110,.104),(-.010,.104),(-.040,.084)],.024,ST); P([(.100,.036),(.112,.036),(.112,.104),(.100,.104)],.024,ST)
    b.lathe([(.017,.018),(.0225,.022),(.0225,.092),(.0195,.097)],col=GR,n=24,c=(0,0,.071),axis='Y')                                                                                   # barillet
    for i in range(6):
        a=math.pi/6+i*math.pi/3; x,z=.0215*math.cos(a),.0215*math.sin(a); b.lathe([(.0052,.045),(.0052,.0975)],col=BK,n=8,c=(x,0,.071+z),axis='Y'); a+=math.pi/6; x,z=.0145*math.cos(a),.0145*math.sin(a); b.lathe([(.0056,.013),(.0056,.019)],col=BS,n=8,c=(x,0,.071+z),axis='Y')
    tub(b,.110,.262,.0115,ST,.086,16); tub(b,.261,.263,.0072,BK,.086,12); P([(.110,.062),(.215,.062),(.232,.076),(.232,.084),(.110,.084)],.014,ST); P([(.110,.096),(.256,.096),(.256,.102),(.110,.102)],.009,GR)
    P([(.232,.101),(.254,.101),(.250,.114),(.244,.114)],.004,RD); P([(-.012,.103),(.002,.103),(.002,.110),(-.012,.110)],.016,BK)
    P([(-.040,.080),(-.026,.088),(-.030,.112),(-.046,.120),(-.054,.114),(-.040,.104)],.009,GR); b.lathe([(.005,0),(.005,.002)],col=BS,n=10,c=(.0152,-.020,-.010),axis='X'); b.lathe([(.005,0),(.005,.002)],col=BS,n=10,c=(-.0172,-.020,-.010),axis='X')
    return fin(b,'revolver')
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
A=[blaster(),ak47(),pompe(),mitraillette(),revolver(),sdf_mesh('gant',glove,gcol,(-.06,-.21,-.12),(.08,.075,.07),.0022,2600),sdf_mesh('allie_tete',ally_head,ally_head_c,(-.14,-.16,-.13),(.14,.18,.19),.006,1800),sdf_mesh('allie_corps',ally_body,ally_body_c,(-.34,-.34,-.76),(.34,.34,.2),.012,2600),porte(),boule()]
export(A,f'{O}/props.glb'); print('EXPORT',[(o.name,sum(len(p.vertices)-2 for p in o.data.polygons)) for o in A])
for i,o in enumerate(A): o.location.x=i*1.1
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{O}/props.blend')

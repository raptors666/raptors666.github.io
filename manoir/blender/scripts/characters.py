"""Zombies, boss et gants : volumes sculptes par champs de distance (SDF), convertis en
maillages Blender (decimation, UV, armature, poids, animations) + textures 'bakees' par texel.
Usage : python characters.py <majordome|servante|jardinier|naufrage|comte|gants> <dossier_sortie>"""
import sys, os, math, time
import numpy as np
from scipy.ndimage import map_coordinates, distance_transform_edt
from skimage.measure import marching_cubes
from PIL import Image
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion, Euler

NAME, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)
LAT = rng.random((32,32,32)).astype(np.float32)
def noise(P, f, o=0.):
    q = (P*np.asarray(f,np.float32)+o+100.).T
    return map_coordinates(LAT, q%32, order=1, mode='grid-wrap')
def fbm(P, f, n=3, o=0.):
    f=np.asarray(f,float)*np.ones(3); s=0;a=.5;t=0
    for i in range(n): s=s+a*noise(P,f*2**i,o+i*7.3); t+=a; a*=.5
    return s/t
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
V=lambda *a: np.array(a,np.float32)
def sph(P,c,r): return np.linalg.norm(P-V(*c),axis=1)-r
def ell(P,c,r,rot=None):
    q=P-V(*c)
    if rot is not None: q=q@np.array(Euler(rot).to_matrix(),np.float32)
    r=V(*r); k0=np.linalg.norm(q/r,axis=1); k1=np.linalg.norm(q/(r*r),axis=1)
    return np.where(k0<1e-4,-r.min(),k0*(k0-1)/np.maximum(k1,1e-6))
def cap(P,a,b,ra,rb=None):
    rb=ra if rb is None else rb
    a=V(*a);b=V(*b);d=b-a; t=np.clip((P-a)@d/(d@d),0,1)
    return np.linalg.norm(P-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t)
def box(P,c,h,r=0.,rot=None):
    q=P-V(*c)
    if rot is not None: q=q@np.array(Euler(rot).to_matrix(),np.float32)
    q=np.abs(q)-V(*h)+r
    return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
def su(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def sub(a,b,k): return -su(-a,b,k)
def many(k,*d):
    r=d[0]
    for x in d[1:]: r=su(r,x,k)
    return r
def mir(P):
    Q=P.copy(); Q[:,0]=np.abs(Q[:,0]); return Q

BOSS = NAME=='comte'; W={'servante':.86,'jardinier':1.22,'comte':1.32}.get(NAME,1.)
NAU = NAME=='naufrage'; FAT = NAME=='jardinier'; FEM = NAME=='servante'
SH=.185*(1.22 if BOSS else 1.04 if FAT else .9 if FEM else 1)
# articulations (cote gauche, x>0) - memes proportions pour partager les animations
J=dict(hips=(0,0,.95),spine=(0,.0,1.08),chest=(0,.01,1.25),neck=(0,.015,1.47),head=(0,0,1.57),top=(0,-.01,1.82),
 sh=(SH,.01,1.42),el=(SH+.155,.015,1.175),wr=(SH+.27,-.03,.955),hd=(SH+.325,-.055,.82),
 hip=(.095,0,.93),kn=(.115,-.012,.50),an=(.125,.025,.085),toe=(.135,-.15,.03))
g=lambda n: J[n]
def lerp(a,b,t): return tuple(np.array(a)+(np.array(b)-np.array(a))*t)

def head_sdf(P):
    Q=mir(P); w=1.06 if BOSS else 1.16 if FAT else 1
    d=ell(Q,(0,.012,1.705),(.076*w,.096,.092))
    d=su(d,ell(Q,(0,-.035,1.655),(.062*w,.062,.07)),.03)
    d=su(d,ell(Q,(0,-.047,1.585),(.046*w,.047,.032)),.025)          # menton
    d=su(d,cap(Q,(.057*w,.0,1.635),(.022,-.062,1.578),.014),.02)     # machoire
    d=su(d,cap(Q,(.0,-.088,1.697),(.05,-.068,1.70),.0125),.02)       # arcade
    d=su(d,ell(Q,(.052*w,-.052,1.642),(.018,.022,.012)),.016)        # pommette
    d=su(d,cap(Q,(0,-.092,1.685),(0,-.112,1.645),.007,.0115),.012)   # nez
    d=su(d,ell(Q,(.009,-.1,1.641),(.008,.011,.007)),.008)
    d=sub(d,ell(Q,(.0055,-.112,1.634),(.0042,.008,.006)),.004)
    d=sub(d,ell(Q,(.031,-.094,1.675),(.0205,.022,.0165)),.014)       # orbites
    d=sub(d,ell(Q,(.066*w,-.052,1.612),(.016,.034,.022)),.03)        # joues creuses
    d=sub(d,ell(Q,(.082*w,-.04,1.70),(.014,.03,.03)),.03)            # tempes
    o=.0215 if not BOSS else .026
    d=sub(d,ell(Q,(0,-.092,1.594),(.03,.04,o*.75)),.008)             # bouche ouverte
    d=su(d,ell(Q,(.078*w,.012,1.655),(.008,.018,.027),(0,.25,.35)),.006)  # oreille
    d=sub(d,ell(Q,(.088*w,.004,1.657),(.007,.010,.015)),.006)
    d=su(d,cap(Q,(0,.02,1.44),(0,.012,1.60),.052*W**.5,.049),.03)     # cou
    d=su(d,cap(Q,(.018,-.022,1.435),(.05,.012,1.60),.008),.02)
    if FAT:
        d=su(d,ell(Q,(.045,-.03,1.60),(.034,.045,.04)),.03); d=su(d,ell(Q,(0,-.03,1.545),(.06,.055,.035)),.03)
    if BOSS:
        d=su(d,cap(Q,(0,-.05,1.575),(0,-.075,1.535),.022,.01),.03)
        h=cap(Q,(.05,-.03,1.765),(.105,-.02,1.82),.023,.017); h=su(h,cap(Q,(.105,-.02,1.82),(.125,-.05,1.90),.017,.011),.01)
        h=su(h,cap(Q,(.125,-.05,1.90),(.105,-.085,1.965),.011,.002),.008); d=su(d,h+.0025*np.sin(P[:,2]*260),.012)
    return d
def teeth(P):
    Q=mir(P); d=np.full(len(P),9.,np.float32); o=.0 if not BOSS else .003
    for i in range(4):
        x=.0045+i*.0068; y=-.0905+x*x*14
        L=.011 if not(BOSS and i==2) else .02
        d=np.minimum(d,cap(Q,(x,y,1.612+o),(x,y-.001,1.612+o-L),.0036,.0024))
        d=np.minimum(d,cap(Q,(x,y+.004,1.573-o),(x,y+.002,1.573-o+.010),.0034,.0024))
    return d
def hand(Q,s=1.,claw=1.):
    w=np.array(g('wr'));h=np.array(g('hd')); ax=(h-w)/np.linalg.norm(h-w)
    fr=np.array([.0,-1,0.]); fr-=ax*(fr@ax); fr/=np.linalg.norm(fr); sd=np.cross(ax,fr)
    at=lambda a,f,n: tuple(w+(ax*a+fr*f+sd*n)*s)
    d=many(.02*s,cap(Q,at(-.01,0,0),at(.035,0,0),.024*s,.026*s),cap(Q,at(.03,.018,0),at(.075,.026,0),.016*s,.014*s),cap(Q,at(.03,-.018,0),at(.075,-.024,0),.016*s,.013*s),cap(Q,at(.04,0,0),at(.078,0,0),.016*s,.014*s))
    c=np.full(len(Q),9.,np.float32)
    for i,(f,l) in enumerate([(.031,.9),(.011,1.),(-.010,.95),(-.029,.78)]):
        a=at(.076,f,0);b=at(.076+.042*l,f*1.35,-.006);e=at(.076+.072*l,f*1.45,-.026);t=at(.076+(.09+.02*claw)*l,f*1.45,-.047)
        d=su(d,su(cap(Q,a,b,.0098*s,.0085*s),cap(Q,b,e,.0088*s,.0068*s),.004),.009*s); c=np.minimum(c,cap(Q,e,t,.0065*s,.0015*s))
    a=at(.02,.03,-.005);b=at(.05,.058,-.018);e=at(.08,.066,-.034);t=at(.1,.066,-.05)
    d=su(d,su(cap(Q,a,b,.013*s,.010*s),cap(Q,b,e,.0095*s,.007*s),.005),.012*s); c=np.minimum(c,cap(Q,e,t,.0065*s,.0015*s))
    return d,c
def body(P):
    Q=mir(P); w=W
    tor=many(.06,ell(Q,(0,.005,.965),(.145*w,.098*w,.10)),ell(Q,(0,.005,1.10),(.118*w,.08*w,.14)),ell(Q,(0,.012,1.29),(.152*w,.105*w,.165)),
       cap(Q,(0,.015,1.40),(SH*.92,.01,1.415),.056*w),cap(Q,(0,.02,1.475),(SH*.75,.015,1.435),.036))
    if FAT: tor=su(tor,ell(Q,(0,-.075,1.075),(.175,.165,.17)),.06)
    if FEM: tor=su(tor,ell(Q,(.062,-.075,1.31),(.052,.05,.056)),.04)
    k=w**.8
    ua=many(.03,cap(Q,g('sh'),g('el'),.05*k,.037*k),sph(Q,g('sh'),.058*k),ell(Q,lerp(g('sh'),g('el'),.45),(.036*k,.047*k,.08),(0,-.55,0)))
    fa=many(.03,cap(Q,g('el'),g('wr'),.037*k,.024*k),ell(Q,lerp(g('el'),g('wr'),.3),(.036*k,.04*k,.075),(0,-.5,0)))
    leg=many(.04,cap(Q,g('hip'),g('kn'),.082*k,.052*k),cap(Q,g('kn'),g('an'),.05*k,.034),ell(Q,(.118,.022,.34),(.047*k,.052*k,.12)),sph(Q,(.115,-.028,.505),.042*k))
    return tor,ua,fa,leg

def scene(P):
    """liste (tag, distance)"""
    Q=mir(P); x,y,z=P.T; ax=Q[:,0]; L=x>0
    tor,ua,fa,leg=body(P); arm=su(ua,fa,.02); hs=1. ; hd,cl=hand(Q)
    if BOSS:  # bras droit (x<0) monstrueux
        h2,c2=hand(Q,1.75,2.2); hd=np.where(L,hd,h2); cl=np.where(L,cl,c2)
        bulge=many(.05,cap(Q,g('el'),g('wr'),.062,.05),ell(Q,lerp(g('el'),g('wr'),.35),(.07,.075,.11),(0,-.5,0)),ell(Q,g('sh'),(.10,.095,.09)))
        arm=np.where(L,arm,su(arm,bulge+.006*np.sin(z*70+y*30),.04))
    f1=fbm(P,(7,7,2.6),3); f2=fbm(P,(14,14,14),3,3.); fine=fbm(P,(70,70,70),2,9.)
    hed=head_sdf(P)
    skin=su(su(hed,tor,.05),arm,.05); skin=su(skin,hd,.02)
    # plaies : cotes a nu
    rib=np.abs(((z-1.12+.28*ax)*26)%1-.5)*2
    wound=ss(.60,.68,fbm(P,(6,6,6),2,21.))
    skin=skin+.0035*wound+.0022*(fine-.5)+.003*(f2-.5)
    if BOSS or NAU: # cage thoracique ouverte et coeur lumineux
        op=ell(P,(0,-.13,1.27),(.105,.10,.135)); skin=sub(skin,op,.015)
        r=np.full(len(P),9.,np.float32)
        for i in range(5):
            zz=1.17+i*.046; r=np.minimum(r,np.maximum(np.abs(np.hypot(ax/ (.135),(y-.01)/.125)-1)*.13-.007, np.abs(z-zz-.35*(y+.11)+.12*ax)-.0085))
        r=np.maximum(r,.012-ax*1.+0*z); r=np.maximum(r,y-.03)
    ncut=np.maximum(z-1.54,.074*(1.12 if BOSS else 1)-np.hypot(x,y-.012)+.3*np.clip(1.44-z,0,1)*0)
    out=[('skin',skin),('teeth',teeth(P)),('claw',cl)]
    if BOSS or NAU: out+= [('bone',r),('core',ell(P,(0,-.065,1.27),(.05,.04,.065))-.004*np.sin(z*110)*np.sin(x*110))]
    folds=.016*(f1-.5)+.005*np.sin((z*34+x*9+f1*12))*ss(.35,.65,f1)
    hem=.05*(fbm(P,(16,16,4),2,5.)-.5)
    holes=ss(.665,.68,fbm(P,(8,8,8),3,33.))
    # pantalon
    pant=su(leg-.013,ell(Q,(0,.005,.965),(.155*W,.108*W,.10)),.05)-folds*.9
    if FAT: pant=su(pant,ell(Q,(0,-.06,1.0),(.17,.155,.12)),.05)
    pant=np.maximum(pant,z-1.02); pant=np.maximum(pant,.115+hem*1.6-z)
    pant=np.maximum(pant,holes*.03-.004*0+pant)
    shoe=many(.03,cap(Q,(.125,.045,.045),(.136,-.13,.038),.042,.038),cap(Q,(.125,.028,.06),(.122,.02,.15),.043,.046)); shoe=np.maximum(shoe,-z+.002)
    shoe=np.minimum(shoe,np.maximum(box(Q,(.131,-.045,.012),(.047,.125,.012),.01),-z))
    out+= [('shoe',shoe),('shin',np.maximum(leg,z-.6))]
    torarm=su(tor,ua,.05)
    vopen=(ax<.018+np.clip(z-1.10,0,1)*.24)&(y<0)
    if NAME in('majordome','comte'):
        out.append(('pant',pant))
        shirt=np.maximum(tor-.010-folds*.35+(0 if not BOSS else 1.),ncut-.012)
        coat=su(tor,arm if NAME=='majordome' else np.where(L,arm,ua+.004),.05)-.020-folds
        flare=np.clip(1.02-z,0,1)*(.17 if NAME=='majordome' else .30)
        rad=np.hypot(x/(.165*W+flare),(y-.01)/(.118*W+flare*1.05)); skirt=np.abs(rad-1)*(.13*W+flare)-.007-folds*.5+.02*np.sin(np.arctan2(y,x)*9)*np.clip(1.0-z,0,.3)
        low=(.60 if NAME=='majordome' else .22)+hem*2.2
        skirt=np.maximum(np.maximum(skirt,z-1.06),low-z); skirt=np.maximum(skirt,-(y+ (.02 if NAME=='majordome' else -.0)+.10*np.clip(1.02-z,0,1)*0))
        body_c=np.maximum(np.maximum(coat,ncut),.97-z)
        cut=np.where((y<0),(.018+np.clip(z-1.05,0,1)*(.26 if NAME=='majordome' else .34)-ax)*.8,-1.)
        body_c=np.maximum(body_c,cut)
        dcuff=(P-V(0,0,0)); 
        cf=((Q-V(*g('wr')))@ (V(*g('el'))-V(*g('wr'))))/.235
        body_c=np.maximum(body_c,-cf-.0+hem*.5+(.02 if not BOSS else 0))
        coat=su(body_c,skirt,.02)+holes*.012
        out.append(('coat',coat))
        if NAME=='majordome':
            hr=np.maximum(np.maximum(ell(P,(0,.022,1.70),(.086,.104,.097))-.003*np.sin(z*300+f2*20),-(y+.03)),np.maximum(z-1.755-.3*(ax-.05),1.60-z)); out.append(('greyhair',hr))
            out.append(('shirt',shirt)); bt=np.minimum(ell(Q,(.026,-.075,1.462),(.02,.009,.0135)),sph(Q,(0,-.079,1.462),.008)); out.append(('tie',bt))
            for i in range(3): out.append(('gold',sph(P,(.0,-.103+.004*i*0,1.16+i*.07),.0065)))
        else:
            # grand col + epaulettes
            col=np.abs(np.hypot(x/(.105+.55*np.clip(z-1.44,0,1)),(y-.02)/(.095+.55*np.clip(z-1.44,0,1)))-1)*.12-.006
            col=np.maximum(np.maximum(col,1.42-z),z-1.70-.10*np.clip(y,-.1,.1)*4+.05*np.abs(np.sin(np.arctan2(y,x)*3))); col=np.maximum(col,(-y-.005)*1.)
            out.append(('coat',col)); ep=np.abs(ell(Q,(SH+.0,.01,1.455),(.10,.10,.055)))-.006
            out.append(('gold',np.maximum(ep,1.45-z+.02*np.sin(x*90)))); out.append(('gold',np.maximum(np.abs(tor-.012)-.008,np.abs(z-1.0)-.022)))
            out.append(('gem',ell(P,(0,-.135,1.0),(.028,.014,.024))))
    elif FEM:
        dr=su(tor,ua,.05)-.012-folds*.6; fl=np.clip(1.06-z,0,1)
        rad=np.hypot(x/(.125+fl*.34),(y-.005)/(.09+fl*.34)); sk=np.abs(rad-1)*(.105+fl*.34)-.007+.022*np.sin(np.arctan2(y,x)*11+f1*5)*np.clip(fl*2.5,0,1)
        low=.43+hem*3; sk=np.maximum(np.maximum(sk,z-1.08),low-z)
        el=((Q-V(*g('el')))@(V(*g('sh'))-V(*g('el'))))/.29
        d=np.maximum(np.maximum(dr,1.02-z),ncut); d=np.maximum(d,(-el+.25+hem))
        d=su(d,sk,.02)+holes*.012; out.append(('dress',d))
        ap=np.maximum(np.maximum(np.minimum(np.maximum(sk-.006,ax-.12-.12*fl+hem),np.maximum(dr-.006,np.maximum(ax-.075,z-1.40))),y+.02),low+.10-z); out.append(('shirt',ap))
        out.append(('shirt',np.maximum(np.abs(dr)-.012,np.maximum(np.abs(z-1.045)-.02,-9))))
        # cheveux longs
        hr=np.full(len(P),9.,np.float32)
        base=np.maximum(ell(P,(0,.022,1.715),(.088,.103,.095))-.004*np.sin(np.arctan2(x,y+.02)*34+f1*9),-(y+.052+(1.75-z)*.25)); base=np.maximum(base,1.62-z); hr=base
        r2=np.random.default_rng(3)
        for i in range(30):
            a=r2.uniform(-2.15,2.15); sx,sy=math.sin(a),math.cos(a); l=r2.uniform(.18,.36)
            p0=(sx*.075,.02+sy*.088,1.71);p1=(sx*(.09),.02+sy*.10,1.60);p2=(sx*.105+r2.normal(0,.012),.02+sy*.112+r2.normal(0,.01),1.71-l)
            hr=su(hr,su(cap(P,p0,p1,.013,.011),cap(P,p1,p2,.011,.003),.01),.006)
        out.append(('hair',hr)); 
        out.append(('shirt',np.maximum(np.abs(ell(P,(0,.0,1.74),(.094,.10,.085)))-.006,np.maximum(np.abs(y+.03)-.02,1.76-z))))
        out.append(('pant',np.maximum(leg-.004,z-.45)))
    elif NAU:   # membre d'equipage de la station : combinaison dechiree, collier de casque brise, avant-bras blinde
        out.append(('suit',pant)); tr=np.hypot(np.hypot(x/1.32,(y-.005)/.94)-.118,(z-1.03-.02*np.sin(np.arctan2(y,x)*3))*.8)-.026-folds*1.2; out.append(('suit',tr))
        for s0 in(-1,1): out.append(('suit',cap(P,(s0*.03,-.125,1.03),(s0*.085,-.150,.74+.05*s0),.030,.016)-folds))   # manches nouees
        th=np.arctan2(y-.015,x); col=np.hypot(np.hypot(x,(y-.015)*1.08)-.135,(z-1.468-.10*(y-.0)))-.017; col=np.minimum(col,np.maximum(np.abs(np.hypot(x,(y-.015)*1.08)-.135)-.007,np.abs(z-1.49-.10*y-.018*np.abs(np.sin(th*5)))-.03))
        out.append(('steel',np.maximum(col,np.where((th>-1.35)&(th<-.55),.02,-1.))))
        cf=((Q-V(*g('wr')))@(V(*g('el'))-V(*g('wr'))))/.235; out.append(('steel',np.where(L,np.maximum(np.maximum(fa-.016-.004*np.sign(np.sin(cf*40)),cf-.92),.06-cf),9.)))
        out.append(('suit',np.where(L,9.,np.maximum(np.maximum(ua-.014-folds,z-1.47),1.27+hem-z)+holes*.012)))
        out.append(('steel',np.maximum(np.maximum(box(Q,(.118,-.055,.50),(.045,.03,.055),.02),-(Q[:,1]+.2)),-9.))); out.append(('strap',np.where(L,np.maximum(np.abs(su(tor,ua,.05)-.006)-.005,np.abs((x-.02)*.8-(z-1.25)*.55-.03)-.017),9.)))
    else: # jardinier
        out.append(('overall',np.minimum(pant,np.maximum(np.maximum(tor-.022-folds*.8,z-1.30-.0),np.maximum(.95-z,np.where(y<0,ax-.13,ax-.1)))) + holes*.01))
        out.append(('overall',np.maximum(np.maximum(np.abs(tor-.018)-.007,np.abs(ax-.095-.0*z)-.022),1.25-z)))
        sl=((Q-V(*g('el')))@(V(*g('sh'))-V(*g('el'))))/.29
        sht=np.maximum(np.maximum(su(tor,ua,.05)-.012-folds,ncut),np.maximum(.98-z,-sl+hem*2-.0)); out.append(('plaid',sht+holes*.012))
        out.append(('gold',np.minimum(sph(Q,(.095,-.205,1.255),.016),9)))
        ht=np.minimum(np.maximum(ell(P,(0,.02,1.765),(.098,.112,.07)),1.752-z),np.maximum(np.abs(z-1.757-.35*(ax*ax)*4-.01*np.sin(y*20))-.005,np.hypot(x/.175,(y-.01)/.19)*.18-.18))
        out.append(('straw',ht+.0015*np.sin(z*600)))
    return out

PAL=dict(suit=(.40,.13,.03),steel=(.20,.215,.235),strap=(.05,.045,.04),skin=(.33,.37,.27),teeth=(.62,.54,.34),claw=(.10,.085,.06),shoe=(.045,.035,.03),shin=(.30,.34,.25),pant=(.055,.055,.065),coat=(.045,.043,.055),shirt=(.55,.51,.43),tie=(.16,.01,.015),gold=(.50,.34,.10),dress=(.055,.06,.085),hair=(.05,.04,.035),greyhair=(.30,.29,.27),overall=(.10,.14,.22),plaid=(.34,.10,.07),straw=(.46,.36,.17),bone=(.62,.56,.42),core=(.25,1.,.45),gem=(.7,.02,.03))
if BOSS: PAL.update(skin=(.38,.40,.40),coat=(.06,.02,.035),pant=(.03,.03,.035),shoe=(.03,.025,.025))
if NAU: PAL.update(skin=(.34,.36,.35),core=(.5,.03,.02),suit=(.33,.10,.022))
if FAT: PAL['skin']=(.40,.38,.27)
if FEM: PAL['skin']=(.36,.42,.38)
def dist(P):
    s=scene(P); r=s[0][1]
    for _,d in s[1:]: r=np.minimum(r,d)
    return r
def color(P):
    s=scene(P); D=np.stack([d for _,d in s]); i=D.argmin(0); names=[n for n,_ in s]
    C=np.array([PAL[n] for n in names],np.float32)[i]; T=np.array(names)[i]
    n1=fbm(P,(9,9,9),4,1.)[:,None]; n2=fbm(P,(60,60,60),3,4.)[:,None]; n3=fbm(P,(22,22,22),3,8.)[:,None]
    x,y,z=P.T; ax=np.abs(x)
    sk=np.isin(T,['skin','shin'])[:,None]
    C=C*(.55+.9*n1)*(.72+.56*n2)
    vein=(1-ss(0,.05,np.abs(fbm(P,(16,16,16),2,14.)-.5)))[:,None]
    Cs=C*(1-.35*vein)+vein*V(.02,.02,.07)*.6
    Cs=Cs+(ss(.52,.7,n3))*V(.13,-.05,-.03)
    wd=ss(.60,.66,fbm(P,(6,6,6),2,21.))[:,None]
    Cs=Cs*(1-wd)+wd*V(.20,.018,.014)*(.5+n2)
    # yeux et bouche sombres
    e=np.sqrt(((ax-.031)/.030)**2+((z-1.675)/.024)**2+((y+.085)/.04)**2)[:,None]; Cs=Cs*(.18+.82*ss(.55,1.35,e))
    m=np.sqrt((x/.036)**2+((z-1.594)/.026)**2+((y+.09)/.05)**2)[:,None]; Cs=Cs*ss(.5,1.2,m)+(1-ss(.5,1.2,m))*V(.06,.004,.004)
    C=np.where(sk,Cs,C)
    if FAT:
        st=(((x*16)%1>.5).astype(np.float32)+((z*16)%1>.5))[:,None]; C=np.where((T=='plaid')[:,None],C*(.35+.6*st),C)
    if BOSS:
        inner=((T=='coat')&(np.hypot(x,y-.02)<np.where(z>1.44,.105+.55*np.clip(z-1.44,0,1),.165*W+.3*np.clip(1.02-z,0,1)-.004))&((z>1.46)|(z<1.0)))[:,None]
        C=np.where(inner,V(.30,.01,.02)*(.5+n1),C)
    weave=(.88+.12*np.sin(P[:,2]*900)*np.sin((x+y)*900))[:,None]
    C=np.where(np.isin(T,['coat','pant','shirt','dress','plaid','overall','suit'])[:,None],C*weave,C)
    # sang seche : menton/poitrine/mains + eclaboussures, et boue en bas
    dr=ss(.42,.62,fbm(P,(26,26,5),3,40.))
    b=np.clip(1-np.hypot(x*7,(z-1.50)*3.3),0,1)*(y<.02)*1.7*dr+ss(.63,.70,fbm(P,(7,7,5),3,55.))*.8+ss(1.0,.84,z)*(ax>SH+.15)*dr*.9
    b=np.clip(b,0,1)[:,None]*.85; b=np.where(np.isin(T,['core','gem','hair'])[:,None],0,b)
    C=C*(1-b)+b*V(.13,.006,.006)*(.5+n2)
    mud=(ss(.55,.05,z)*ss(.35,.6,fbm(P,(12,12,8),3,60.)))[:,None]*.7; C=C*(1-mud)+mud*V(.07,.05,.03)
    return np.clip(C,0,1),T

TET=np.array([[1,-1,-1],[-1,-1,1],[-1,1,-1],[1,1,1]],np.float32)
def grad(P,h=.0015):
    G=sum(TET[i]*dist(P+h*TET[i])[:,None] for i in range(4))
    return G/np.maximum(np.linalg.norm(G,axis=1,keepdims=True),1e-9)

def march(vox):
    lo=np.array([-.72,-.45,-.01]) if not BOSS else np.array([-.95,-.55,-.01]); hi=np.array([.72,.45,1.86 if not BOSS else 2.0])
    cs=vox*5; n=np.ceil((hi-lo)/cs).astype(int)
    gx=np.stack(np.meshgrid(*[lo[i]+(np.arange(n[i])+.5)*cs for i in range(3)],indexing='ij'),-1).reshape(-1,3).astype(np.float32)
    d=dist(gx); keep=np.abs(d)<cs*1.7
    full=np.repeat(np.repeat(np.repeat(np.where(d<0,-1.,1.).reshape(n),5,0),5,1),5,2).astype(np.float32)
    sub_=np.stack(np.meshgrid(*[(np.arange(5)-2)*vox]*3,indexing='ij'),-1).reshape(-1,3).astype(np.float32)
    idx=np.stack(np.unravel_index(np.nonzero(keep)[0],n),1)
    P=(gx[keep][:,None]+sub_[None]).reshape(-1,3); dd=np.concatenate([dist(c) for c in np.array_split(P,max(1,len(P)//400000))])
    si=np.stack(np.meshgrid(*[np.arange(5)]*3,indexing='ij'),-1).reshape(-1,3); I=(idx[:,None]*5+si[None]).reshape(-1,3)
    full[I[:,0],I[:,1],I[:,2]]=dd
    full=np.pad(full,1,constant_values=1.)
    v,f,_,_=marching_cubes(full,0.); v=lo+(v-1+.5)*vox
    return v,f

def raster(mesh,size):
    """texels -> position, normale lissee, base tangente (meme formule que three.js)"""
    mesh.calc_loop_triangles(); uv=np.empty(len(mesh.loops)*2,np.float32); mesh.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    co=np.empty(len(mesh.vertices)*3,np.float32); mesh.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    no=np.empty(len(mesh.vertices)*3,np.float32); mesh.vertices.foreach_get('normal',no); no=no.reshape(-1,3)
    pos=np.zeros((size,size,3),np.float32); nor=pos.copy(); tu=pos.copy(); tv=pos.copy(); hit=np.zeros((size,size),bool)
    for t in mesh.loop_triangles:
        l=list(t.loops); vi=list(t.vertices); u=uv[l]*size-.5; a,b,c=u
        x0,y0=np.maximum(np.floor(u.min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(u.max(0)).astype(int)+2,size)
        den=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(den)<1e-9 or x1<=x0 or y1<=y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1))
        w1=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/den; w2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/den; w0=1-w1-w2
        m=(w0>-.02)&(w1>-.02)&(w2>-.02)
        if not m.any(): continue
        ys,xs=Y[m],X[m]; w=np.stack([w0[m],w1[m],w2[m]],1)
        p=co[vi]; pos[ys,xs]=w@p; nor[ys,xs]=w@no[vi]; hit[ys,xs]=True
        d1=u[1]-u[0];d2=u[2]-u[0];e1=p[1]-p[0];e2=p[2]-p[0]
        tu[ys,xs]=(e1*d2[1]-e2*d1[1])/den; tv[ys,xs]=(-e1*d2[0]+e2*d1[0])/den
    return pos,nor,tu,tv,hit

def bake(ob,size):
    pos,nor,tu,tv,hit=raster(ob.data,size); P=pos[hit]; N0=nor[hit]; N0/=np.maximum(np.linalg.norm(N0,axis=1,keepdims=True),1e-9)
    Pc=np.array_split(P,4); Nc=np.array_split(N0,4); R=[]
    for P,N0 in zip(Pc,Nc):
        S=P.copy()
        for _ in range(2):
            d=dist(S); S=S-(np.clip(d,-.02,.02)*.9)[:,None]*grad(S)
        bad=np.linalg.norm(S-P,axis=1)>.03; S[bad]=P[bad]
        N=grad(S,.0011); flip=(N*N0).sum(1)<.15; N[flip]=N0[flip]
        ao=np.ones(len(S),np.float32)
        for h in(.012,.03,.07): ao*=np.clip(.35+.65*(dist(S+N*h)/h),.22,1)**.75
        C,T=color(S); R.append((C,N,ao,T))
    C,N,ao,T=[np.concatenate([r[i] for r in R]) for i in range(4)]; N0=np.concatenate(Nc)
    up=.86+.14*N[:,2]; C=C*(ao*up)[:,None]**np.where(T=='core',0,1)[:,None]
    U,Vv=tu[hit],tv[hit]; U=U-N0*(U*N0).sum(1,keepdims=True); Vv=Vv-N0*(Vv*N0).sum(1,keepdims=True)
    U/=np.maximum(np.linalg.norm(U,axis=1,keepdims=True),1e-9); Vv/=np.maximum(np.linalg.norm(Vv,axis=1,keepdims=True),1e-9)
    tn=np.stack([(N*U).sum(1),(N*Vv).sum(1),np.maximum((N*N0).sum(1),.15)],1); tn/=np.linalg.norm(tn,axis=1,keepdims=True)
    ii=distance_transform_edt(~hit,return_distances=False,return_indices=True)
    def put(v):
        im=np.zeros((size,size,3),np.float32); im[hit]=v; return im[ii[0],ii[1]][::-1]
    srgb=lambda c: np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055)
    cp=f'{OUT}/{NAME}_couleur.jpg'; np_=f'{OUT}/{NAME}_normal.jpg'
    Image.fromarray((np.clip(srgb(put(C)*1.1),0,1)*255).astype('uint8')).save(cp,quality=90)
    Image.fromarray(((put(tn)*.5+.5)*255).astype('uint8')).save(np_,quality=90)
    return cp,np_

def make_mesh(vox,tris,size,headw=True):
    t=time.time(); v,f=march(vox); print('marching',len(v),time.time()-t,flush=True)
    me=bpy.data.meshes.new(NAME); me.from_pydata(v.tolist(),[],f.tolist()); me.update()
    ob=bpy.data.objects.new(NAME,me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    # suppression des petits morceaux flottants
    bm=bmesh.new(); bm.from_mesh(me); seen=set(); kill=[]
    for s in bm.verts:
        if s in seen: continue
        st=[s]; comp=[]; seen.add(s)
        while st:
            q=st.pop(); comp.append(q)
            for e in q.link_edges:
                o=e.other_vert(q)
                if o not in seen: seen.add(o); st.append(o)
        if len(comp)<250: kill+=comp
    bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(me); bm.free()
    if headw:
        vg=ob.vertex_groups.new(name='d'); co=np.array([q.co[:] for q in me.vertices]); w=np.where((co[:,2]>1.52)&(co[:,1]<.02),.8,1.)
        ax=np.abs(co[:,0]); w=np.where((ax>SH+.24)&(co[:,2]<.97),.75,w)
        for q in(1.,.8,.75): vg.add(np.nonzero(w==q)[0].tolist(),q,'REPLACE')
    m=ob.modifiers.new('dec','DECIMATE'); m.ratio=tris/len(me.polygons)
    if headw: m.vertex_group='d'; m.vertex_group_factor=.3
    bpy.ops.object.modifier_apply(modifier='dec')
    for _ in range(4):
        if len(me.polygons)<tris*1.08: break
        m=ob.modifiers.new('dec','DECIMATE'); m.ratio=max(.3,tris/len(me.polygons))
        bpy.ops.object.modifier_apply(modifier='dec')
    ob.vertex_groups.clear()
    print('tris',len(me.polygons),flush=True)
    for p in me.polygons: p.use_smooth=True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(70),island_margin=.002); 
    bpy.ops.object.mode_set(mode='OBJECT')
    if headw:   # tete : 1.9x plus de texels
        u=me.uv_layers.active.data
        bm=bmesh.new(); bm.from_mesh(me); lay=bm.loops.layers.uv.active; done=set()
        for f0 in bm.faces:
            if f0 in done: continue
            isl=[f0]; done.add(f0); st=[f0]
            while st:
                q=st.pop()
                for l in q.loops:
                    r=l.link_loop_radial_next
                    if r.face in done: continue
                    if (l[lay].uv-r.link_loop_next[lay].uv).length<1e-5 and (l.link_loop_next[lay].uv-r[lay].uv).length<1e-5: done.add(r.face); isl.append(r.face); st.append(r.face)
            c=sum((q.calc_center_median() for q in isl),Vector())/len(isl)
            s=1.9 if (c.z>1.54 and c.y<.0 and abs(c.x)<.09) else .55 if c.z<.3 else 1.
            if s!=1:
                for q in isl:
                    for l in q.loops: l[lay].uv*=s
        bm.to_mesh(me); bm.free()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    print('uv',time.time()-t,flush=True); c,n=bake(ob,size); print('bake',time.time()-t,flush=True)
    mat=bpy.data.materials.new(NAME); mat.use_nodes=True; nt=mat.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.75
    ti=nt.nodes.new('ShaderNodeTexImage'); ti.image=bpy.data.images.load(c); nt.links.new(ti.outputs[0],b.inputs['Base Color'])
    tn=nt.nodes.new('ShaderNodeTexImage'); tn.image=bpy.data.images.load(n); tn.image.colorspace_settings.name='Non-Color'; nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs[0],nm.inputs[1]); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    me.materials.append(mat); return ob

def eyes():
    bm=bmesh.new()
    for s in(-1,1): bmesh.ops.create_uvsphere(bm,u_segments=8,v_segments=6,radius=.0125,matrix=Matrix.Translation((s*.031,-.080,1.675)))
    if NAU: bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=7,radius=.034,matrix=Matrix.Translation((.012,-.058,1.27)))
    if BOSS: bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=.054,matrix=Matrix.Translation((0,-.064,1.27)))
    me=bpy.data.meshes.new('yeux'); bm.to_mesh(me); bm.free(); m=bpy.data.materials.new('yeux_'+NAME); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']; c=(.3,1,.35,1) if BOSS else (1,.07,.04,1) if NAU else (1,.45,.05,1); b.inputs['Emission Color'].default_value=c; b.inputs['Emission Strength'].default_value=6; b.inputs['Base Color'].default_value=c
    me.materials.append(m); ob=bpy.data.objects.new('yeux_'+NAME,me); bpy.context.scene.collection.objects.link(ob); return ob

BONES=[('hips','hips','spine',None),('spine','spine','chest','hips'),('chest','chest','neck','spine'),('neck','neck','head','chest'),('head','head','top','neck')]
for s,S in((1,'L'),(-1,'R')):
    BONES+=[('upperarm'+S,'sh','el','chest'),('forearm'+S,'el','wr','upperarm'+S),('hand'+S,'wr','hd','forearm'+S),('thigh'+S,'hip','kn','hips'),('shin'+S,'kn','an','thigh'+S),('foot'+S,'an','toe','shin'+S)]
def jp(n,b): 
    p=Vector(J[n]); 
    if b[-1]=='R': p.x*=-1
    return p
def weights(body):
    co=np.array([v.co[:] for v in body.data.vertices],np.float32); D=[]
    sc=scene(co); tag=np.array([n for n,_ in sc])[np.stack([d for _,d in sc]).argmin(0)]; ax=np.abs(co[:,0])
    seg=np.min([cap(mir(co),g(a),g(b),0,0) for a,b in(('sh','el'),('el','wr'),('wr','hd'))],axis=0)
    main_=np.isin(tag,['skin','claw'])&(ax>.30)&(co[:,2]<1.12); jupe=np.isin(tag,['coat','dress','shirt'])&(co[:,2]<1.06)&(seg>.085)&~main_
    for n,a,b,p in BONES:
        A=np.array(jp(a,n));B=np.array(jp(b,n)); d=B-A; t=np.clip((co-A)@d/(d@d),0,1); dd=np.linalg.norm(co-A-t[:,None]*d,axis=1)
        dd=dd-{'hips':.09,'spine':.09*W,'chest':.10*W,'neck':.03,'head':.075}.get(n,.045 if 'thigh' in n else .03)
        side=n[-1]
        if side in 'LR': dd=dd+np.where(co[:,0]*(1 if side=='L' else -1)<-.0,.10,0)
        if 'thigh' in n or 'shin' in n or 'foot' in n: dd=dd+np.clip(co[:,2]-.98,0,1)*2+np.where(np.abs(co[:,0])>.43,1,0)
        if 'arm' in n or 'hand' in n: dd=dd+np.clip(SH*.8-np.abs(co[:,0]),0,1)*1.5+np.where((co[:,2]<.75)&(np.abs(co[:,0])<.36),1,0)
        if n in('hips','spine','chest'): dd=dd+np.clip(np.abs(co[:,0])-SH*1.02,0,1)*2.5+np.where((n=='hips')&(co[:,2]<.9),np.clip(.9-co[:,2],0,1)*.25,0)
        if n in('head','neck'): dd=dd+np.clip(1.47-co[:,2],0,1)*2
        if n=='chest' or n=='neck': dd=dd+np.clip(co[:,2]-1.5,0,1)*3
        dd=dd+np.where(jupe&(('arm' in n) or ('hand' in n)),5,0)+np.where(main_&~(('arm' in n) or ('hand' in n)),5,0)
        D.append(dd)
    D=np.array(D).T; D-=D.min(1,keepdims=True); w=np.exp(-(D/.022)); 
    # lissage sur le maillage
    E=np.array([e.vertices[:] for e in body.data.edges]); 
    for _ in range(4):
        s=np.zeros_like(w); c=np.zeros(len(w)); np.add.at(s,E[:,0],w[E[:,1]]); np.add.at(s,E[:,1],w[E[:,0]]); np.add.at(c,E.ravel(),1); w=.5*w+.5*s/np.maximum(c,1)[:,None]
    th=np.sort(w,1)[:,-4][:,None]; w=np.where(w>=th,w,0); w/=w.sum(1,keepdims=True); w[w<.02]=0
    for i,(n,*_) in enumerate(BONES):
        g_=body.vertex_groups.new(name=n)
        for k in np.nonzero(w[:,i])[0]: g_.add([int(k)],float(w[k,i]),'REPLACE')
def rig(obs):
    ar=bpy.data.armatures.new('squelette_'+NAME); ao=bpy.data.objects.new('squelette_'+NAME,ar); bpy.context.scene.collection.objects.link(ao)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=ao; ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for n,a,b,p in BONES:
        e=ar.edit_bones.new(n); e.head=jp(a,n); e.tail=jp(b,n)
        if p: e.parent=ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    weights(obs[0])
    for o in obs[1:]:
        h=o.vertex_groups.new(name='head'); c=o.vertex_groups.new(name='chest')
        for v in o.data.vertices: (h if v.co.z>1.5 else c).add([v.index],1.,'REPLACE')
    for o in obs: o.parent=ao; o.modifiers.new('arm','ARMATURE').object=ao
    return ao

# ------- animations : rotations (degres) dans l'espace du personnage, parent au repos
def animate(ao):
    ao.animation_data_create(); fps=30; bpy.context.scene.render.fps=fps
    rest={b.name:b.matrix_local.to_quaternion() for b in ao.data.bones}
    for b in ao.pose.bones: b.rotation_mode='QUATERNION'
    def clip(name,keys):
        act=bpy.data.actions.new(name); act.use_fake_user=True; ao.animation_data.action=act
        prev={}
        for t,pose in keys:
            for b in ao.pose.bones:
                r=pose.get(b.name,(0,0,0)); e=Euler([math.radians(q) for q in r],'XYZ').to_quaternion()
                q=rest[b.name].inverted()@e@rest[b.name]
                if b.name in prev and prev[b.name].dot(q)<0: q.negate()
                prev[b.name]=q.copy(); b.rotation_quaternion=q; b.keyframe_insert('rotation_quaternion',frame=t*fps)
            l=Vector(pose.get('loc',(0,0,0))); h=ao.pose.bones['hips']; h.location=rest['hips'].inverted()@l; h.keyframe_insert('location',frame=t*fps)
        ao.animation_data.action=None
        return act
    # X>0 : penche en avant (perso face a -Y) => pour les membres pendants, X>0 = vers l'arriere
    up=dict(chest=(14,0,0),spine=(8,0,0),neck=(-6,0,8),head=(-6,8,6))
    def P(**k): d=dict(up); d.update(k); return d
    def walk(T,st,kn,arm,sway,lean,n=8,bob=.03):
        K=[]
        for i in range(n+1):
            p=2*math.pi*i/n; s,c=math.sin(p),math.cos(p)
            K.append((T*i/n,dict(hips=(lean*.3,sway*.5*c,st*.25*s),spine=(lean*.5,-sway*c,-st*.2*s),chest=(lean,sway*.8*c,-st*.25*s),neck=(-lean*.6,0,6*s),head=(-lean*.6,10*c,8+5*s),
              thighL=(-st*s-4,0,0),thighR=(st*s-4,0,0),shinL=(kn*max(0,c)+8,0,0),shinR=(kn*max(0,-c)+8,0,0),footL=(-8*s,0,0),footR=(8*s,0,0),
              upperarmL=(arm[0]+6*c,arm[1],0),upperarmR=(arm[0]-10-6*c,-arm[1]*.6,0),forearmL=(arm[2]+5*s,0,0),forearmR=(arm[2]*.7-5*s,0,0),handL=(20+8*s,0,0),handR=(25-8*s,0,0),loc=(.03*c*sway/8,0,-.03-bob*abs(s)))))
        return K
    if not BOSS:
        clip('marche',walk(1.5,24,38,(-62,12,-22),9,10))
        clip('course',walk(.72,44,75,(-40,16,-55),5,24,bob=.05))
        clip('attente',[(0,P(upperarmL=(-8,0,0),upperarmR=(-4,0,0))),(1.2,P(chest=(18,5,0),head=(4,16,6),upperarmL=(-14,0,0),upperarmR=(-10,0,0),loc=(.02,0,-.02))),(2.4,P(upperarmL=(-8,0,0),upperarmR=(-4,0,0)))])
        A=dict(thighL=(-22,0,0),shinL=(18,0,0),thighR=(16,0,0),shinR=(12,0,0))
        clip('attaque',[(0,P(upperarmL=(-62,10,0),upperarmR=(-70,-8,0),forearmL=(-20,0,0),forearmR=(-20,0,0))),
          (.3,P(chest=(-10,0,-25),head=(-14,0,20),upperarmL=(-120,20,0),upperarmR=(-150,-20,0),forearmL=(-50,0,0),forearmR=(-60,0,0),loc=(0,.05,-.02),**A)),
          (.5,P(chest=(34,0,28),spine=(16,0,10),head=(-20,0,-20),upperarmL=(-50,-10,0),upperarmR=(-48,25,0),forearmL=(-10,0,0),forearmR=(-8,0,0),handR=(30,0,0),loc=(0,-.10,-.07),**A)),
          (.7,P(chest=(30,0,20),head=(-20,0,-12),upperarmL=(-50,0,0),upperarmR=(-40,20,0),loc=(0,-.08,-.06),**A)),
          (1.05,P(upperarmL=(-62,10,0),upperarmR=(-70,-8,0),forearmL=(-20,0,0),forearmR=(-20,0,0)))])
        clip('touche',[(0,P(upperarmL=(-55,10,0),upperarmR=(-60,-8,0))),(.1,P(chest=(-16,0,22),head=(-22,0,-14),upperarmL=(-20,30,0),upperarmR=(-15,-35,0),loc=(0,.05,-.02))),(.42,P(upperarmL=(-55,10,0),upperarmR=(-60,-8,0)))])
        clip('mort_arriere',[(0,P(upperarmL=(-50,10,0),upperarmR=(-55,-8,0))),(.18,P(chest=(-25,0,12),spine=(-15,0,0),head=(-35,0,0),upperarmL=(-70,50,0),upperarmR=(-65,-55,0),loc=(0,.08,-.05),shinL=(20,0,0),shinR=(30,0,0),thighL=(-15,0,0))),
          (.55,dict(hips=(-52,0,6),chest=(-14,0,0),head=(-10,0,0),upperarmL=(-80,55,0),upperarmR=(-70,-60,0),forearmL=(-30,0,0),thighL=(20,0,0),thighR=(-20,0,0),shinL=(50,0,0),shinR=(80,0,0),loc=(0,.35,-.50))),
          (.85,dict(hips=(-88,0,8),spine=(0,0,0),chest=(6,0,0),head=(4,30,0),upperarmL=(-10,60,0),upperarmR=(8,-75,0),forearmL=(-14,0,0),forearmR=(-20,0,0),thighL=(-6,-14,0),thighR=(-30,20,0),shinL=(10,0,0),shinR=(52,0,0),loc=(0,.62,-.83))),
          (1.0,dict(hips=(-88,0,8),spine=(0,0,0),chest=(2,0,0),head=(-4,34,0),upperarmL=(-6,66,0),upperarmR=(6,-78,0),forearmL=(-10,0,0),forearmR=(-16,0,0),thighL=(-2,-14,0),thighR=(-28,20,0),shinL=(6,0,0),shinR=(48,0,0),loc=(0,.62,-.84)))])
        clip('mort_avant',[(0,P(upperarmL=(-50,10,0),upperarmR=(-55,-8,0))),(.35,P(chest=(26,0,0),head=(30,0,0),upperarmL=(-10,12,0),upperarmR=(-5,-12,0),thighL=(-52,0,0),shinL=(105,0,0),thighR=(-45,0,0),shinR=(100,0,0),footL=(30,0,0),footR=(30,0,0),loc=(0,-.05,-.40))),
          (.6,P(chest=(30,0,0),head=(28,0,0),thighL=(-20,0,0),shinL=(98,0,0),thighR=(-12,0,0),shinR=(95,0,0),footL=(40,0,0),footR=(40,0,0),upperarmL=(-20,14,0),upperarmR=(-15,-12,0),loc=(0,-.10,-.46))),
          (1.0,dict(hips=(84,0,0),spine=(4,0,0),chest=(2,0,0),head=(-14,0,40),upperarmL=(-150,30,0),upperarmR=(-24,-40,0),forearmL=(-30,0,0),thighL=(4,-8,0),thighR=(0,8,0),shinL=(4,0,0),shinR=(12,0,0),footL=(50,0,0),footR=(50,0,0),loc=(0,-.45,-.82)))])
        clip('sortie',[(0,dict(chest=(30,0,0),head=(30,0,0),upperarmL=(-165,8,0),upperarmR=(-150,-8,0),loc=(0,.1,-1.9))),(.5,dict(chest=(20,0,8),head=(-10,0,0),upperarmL=(-160,14,0),upperarmR=(-165,-8,0),forearmL=(-20,0,0),forearmR=(-40,0,0),loc=(0,.08,-1.35))),
          (1.1,dict(chest=(38,0,-10),spine=(16,0,0),head=(-34,0,0),upperarmL=(-80,28,0),upperarmR=(-70,-28,0),forearmL=(-50,0,0),forearmR=(-60,0,0),thighL=(-70,0,0),shinL=(80,0,0),loc=(0,0,-.72))),
          (1.6,P(chest=(30,0,0),upperarmL=(-50,12,0),upperarmR=(-55,-10,0),thighL=(-50,0,0),shinL=(65,0,0),thighR=(15,0,0),shinR=(30,0,0),loc=(0,0,-.22))),(2.0,P(upperarmL=(-62,10,0),upperarmR=(-70,-8,0),forearmL=(-20,0,0),forearmR=(-20,0,0)))])
    else:
        idle=lambda k=0:dict(chest=(8+k,0,0),head=(-6-k,0,0),upperarmL=(-12,8,0),forearmL=(-30,0,0),upperarmR=(-16,-10,0),forearmR=(-24,0,0),thighL=(-6,4,0),thighR=(4,-4,0),shinL=(8,0,0),shinR=(6,0,0),loc=(0,0,-.015-.002*k))
        clip('attente',[(0,idle()),(1.4,idle(6)),(2.8,idle())])
        clip('marche',walk(1.9,22,30,(-14,8,-34),6,8,bob=.02)); clip('course',walk(.85,38,62,(-20,14,-50),6,26,bob=.04))
        St=dict(thighL=(-30,0,0),shinL=(30,0,0),thighR=(20,0,0),shinR=(14,0,0))
        clip('attaque',[(0,idle()),(.7,dict(chest=(-22,0,-20),spine=(-10,0,-10),head=(10,0,25),upperarmL=(-60,20,0),forearmL=(-50,0,0),upperarmR=(-185,-14,0),forearmR=(-45,0,0),loc=(0,.06,-.02),**St)),
          (.95,dict(chest=(48,0,24),spine=(24,0,8),head=(-34,0,-20),upperarmL=(-10,30,0),upperarmR=(-55,12,0),forearmR=(-4,0,0),loc=(0,-.14,-.20),**St)),(1.35,dict(chest=(48,0,22),spine=(24,0,8),head=(-34,0,-18),upperarmL=(-10,30,0),upperarmR=(-52,12,0),loc=(0,-.14,-.20),**St)),(1.9,idle())])
        clip('tir',[(0,idle()),(.55,dict(chest=(-16,0,24),head=(4,0,-20),upperarmL=(-100,40,0),forearmL=(-95,0,0),upperarmR=(-20,-20,0),forearmR=(-20,0,0),loc=(0,.03,-.02))),(.8,dict(chest=(24,0,-26),head=(-14,0,20),upperarmL=(-88,-14,0),forearmL=(-4,0,0),handL=(-20,0,0),upperarmR=(20,-24,0),loc=(0,-.08,-.05),**St)),(1.1,dict(chest=(22,0,-24),head=(-14,0,20),upperarmL=(-84,-12,0),forearmL=(-6,0,0),upperarmR=(18,-24,0),loc=(0,-.08,-.05),**St)),(1.5,idle())])
        clip('rugit',[(0,idle()),(.5,dict(chest=(24,0,0),head=(20,0,0),upperarmL=(-30,-10,0),forearmL=(-80,0,0),upperarmR=(-30,10,0),forearmR=(-70,0,0),loc=(0,0,-.10),thighL=(-20,0,0),shinL=(35,0,0),thighR=(-20,0,0),shinR=(35,0,0))),
          (.9,dict(chest=(-26,0,0),spine=(-10,0,0),head=(-30,0,0),upperarmL=(-50,66,0),forearmL=(-40,0,0),upperarmR=(-50,-66,0),forearmR=(-40,0,0),loc=(0,.03,0))),(1.4,dict(chest=(-28,0,4),spine=(-10,0,0),head=(-32,6,0),upperarmL=(-52,70,0),forearmL=(-36,0,0),upperarmR=(-52,-70,0),forearmR=(-36,0,0),loc=(0,.03,0))),(2.0,dict(chest=(-26,0,-4),spine=(-10,0,0),head=(-30,-6,0),upperarmL=(-50,66,0),forearmL=(-40,0,0),upperarmR=(-50,-66,0),forearmR=(-40,0,0),loc=(0,.03,0))),(2.6,idle())])
        clip('mort',[(0,idle()),(.5,dict(chest=(-24,0,0),head=(-30,0,20),upperarmL=(-60,60,0),upperarmR=(-60,-60,0),loc=(0,.05,-.03))),(1.4,dict(chest=(30,0,0),head=(24,0,0),upperarmL=(-20,10,0),forearmL=(-70,0,0),upperarmR=(-10,-10,0),thighL=(-50,0,0),shinL=(108,0,0),thighR=(-40,0,0),shinR=(100,0,0),footL=(35,0,0),footR=(35,0,0),loc=(0,-.05,-.42))),
          (2.2,dict(chest=(14,0,0),head=(-34,0,0),upperarmL=(-40,60,0),upperarmR=(-40,-60,0),thighL=(-20,0,0),shinL=(100,0,0),thighR=(-12,0,0),shinR=(95,0,0),footL=(40,0,0),footR=(40,0,0),loc=(0,-.05,-.46))),
          (3.0,dict(hips=(84,0,0),chest=(2,0,0),head=(-10,0,40),upperarmL=(-140,40,0),upperarmR=(-60,-50,0),thighL=(4,-8,0),thighR=(0,8,0),shinL=(4,0,0),shinR=(10,0,0),footL=(50,0,0),footR=(50,0,0),loc=(0,-.45,-.80)))])

    for b in ao.pose.bones: b.rotation_quaternion=(1,0,0,0); b.location=(0,0,0)

if __name__=='__main__' and len(sys.argv)>3 and sys.argv[3]=='poids':   # recalcule seulement les poids
    bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{NAME}.blend'); o=bpy.data.objects[NAME]; o.vertex_groups.clear(); weights(o); bpy.ops.wm.save_mainfile()
elif __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob=make_mesh(.005 if not BOSS else .0055,(7000 if not BOSS else 13000),(1024 if not BOSS else 2048)//(4 if os.environ.get('BROUILLON') else 1)); e=eyes(); ao=rig([ob,e]); animate(ao)
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{NAME}.blend')

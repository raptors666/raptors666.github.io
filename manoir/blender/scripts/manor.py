"""Le manoir : 5 pieces et une station spatiale (salle d'attente), mobilier, lumiere cuite dans des lightmaps (Cycles).
Usage : python manor.py <textures> <sortie> <piece 0-5 | assemble> [taille lightmap] [echantillons]"""
import sys, math, json, random, os, numpy as np
import bpy
from mathutils import Matrix, Vector
from common import *
T,O,WHAT=sys.argv[1:4]; SIZE=int(sys.argv[4]) if len(sys.argv)>4 and sys.argv[4].isdigit() else 1024; SPP=int(sys.argv[5]) if len(sys.argv)>5 else 8
GOLD=(.50,.30,.08); IRON=(.045,.045,.05); WAX=(.62,.55,.40); RED=(.17,.010,.014); BONE=(.45,.40,.30); BLACK=(.012,.012,.014)
FL=(1.,.42,.08); MOON=(.22,.36,.75)
# ---------- mobilier (un maillage par objet, partage entre les pieces) ----------
PROPS={}
def prop(f): PROPS[f.__name__]=f; return f
def leg(b,x,y,h,r=.035): b.lathe([(r*.7,0),(r,.03),(r*.6,.08),(r*1.25,h*.45),(r*.7,h*.6),(r*1.2,h*.85),(r*1.2,h)],'boiserie',n=8,c=(x,y,0))
def candle(b,x,y,z,h=.12,r=.014): b.lathe([(r*1.1,0),(r,.02),(r,h),(r*.5,h+.004)],col=WAX,n=7,c=(x,y,z))
@prop
def chaise():
    b=MB()
    for x in(-.2,.2): leg(b,x,.2,.45); b.box((x,-.2,.58),(.045,.045,1.16),'boiserie',rx=.05)
    b.box((0,0,.46),(.48,.48,.05),'boiserie'); b.box((0,0,.505),(.43,.43,.05),'detail',RED); b.box((0,-.215,.9),(.36,.03,.42),'detail',RED,rx=.05); b.box((0,-.235,1.17),(.46,.05,.08),'boiserie',rx=.05); return b
@prop
def grande_table():
    b=MB(); L=7.; b.box((0,0,.76),(1.35,L,.06),'boiserie'); b.box((0,0,.69),(1.15,L-.3,.09),'boiserie'); b.box((0,0,.794),(.5,L+.02,.008),'detail',RED)
    for x in(-.5,.5):
        for y in(-3.2,-1.1,1.1,3.2): leg(b,x,y,.66,.06)
    r=random.Random(4)
    for i in range(6):
        for s in(-1,1):
            y=-2.75+i*1.1; x=s*.45; 
            b.lathe([(.06,.0),(.12,.012),(.13,.022),(.115,.016)],col=(.5,.48,.42),n=14,c=(x,y,.79)); 
            if r.random()<.8: b.lathe([(.035,0),(.008,.01),(.008,.08),(.035,.11),(.04,.17),(.034,.17)],col=GOLD,n=9,c=(x-s*.05,y+.24,.79))
            for d in(-.17,.17): b.box((x,y+d,.796),(.2,.014,.006),'detail',(.3,.3,.32))
    b.lathe([(.10,0),(.05,.03),(.06,.06),(.2,.12),(.26,.13)],col=GOLD,n=14,c=(0,0,.79))
    for i in range(9): a=i*2.4; b.lathe([(.0,-.045),(.04,-.02),(.045,.01),(.02,.04),(0,.04)],col=(.16,.02+.02*(i%3),.015),n=8,c=(.11*math.cos(a)*(i%3)/2,.11*math.sin(a)*(i%3)/2,.96+.03*(2-i%3)))
    return b
@prop
def chandelier_table():
    b=MB(); b.lathe([(.09,0),(.09,.015),(.03,.03),(.02,.1),(.035,.14),(.015,.18),(.015,.34)],col=GOLD,n=10)
    for a in range(3):
        c,s=math.cos(a*2.094),math.sin(a*2.094); b.tube([(0,0,.24),(c*.08,s*.08,.21),(c*.15,s*.15,.26),(c*.15,s*.15,.31)],.008,col=GOLD); b.lathe([(.01,0),(.03,.012),(.03,.018)],col=GOLD,n=8,c=(c*.15,s*.15,.31)); candle(b,c*.15,s*.15,.325)
    candle(b,0,0,.34,.14); return b
chandelier_table.fl=[(0,0,.51)]+[(.15*math.cos(a*2.094),.15*math.sin(a*2.094),.475) for a in range(3)]
@prop
def candelabre():
    b=MB(); b.lathe([(.2,0),(.2,.03),(.06,.07),(.025,.12),(.025,.7),(.05,.75),(.022,.8),(.022,1.45),(.05,1.5),(.02,1.55)],col=GOLD,n=10)
    for a in range(5):
        c,s=math.cos(a*1.2566),math.sin(a*1.2566); b.tube([(0,0,1.45),(c*.12,s*.12,1.4),(c*.24,s*.24,1.46),(c*.25,s*.25,1.55)],.012,col=GOLD); b.lathe([(.012,0),(.045,.015),(.045,.025)],col=GOLD,n=8,c=(c*.25,s*.25,1.55)); candle(b,c*.25,s*.25,1.57,.16,.018)
    return b
candelabre.fl=[(.25*math.cos(a*1.2566),.25*math.sin(a*1.2566),1.77) for a in range(5)]
def lustre(R,n):
    b=MB(); b.tube([(0,0,0),(0,0,4)],.015,col=IRON); b.lathe([(.02,-.55),(.09,-.45),(.05,-.3),(.12,-.15),(.05,.0),(.03,.2)],col=GOLD,n=12)
    for k in range(n):
        a=2*math.pi*k/n; c,s=math.cos(a),math.sin(a); b.tube([(0,0,-.35),(c*R*.4,s*R*.4,-.55),(c*R*.85,s*R*.85,-.42),(c*R,s*R,-.2)],.018,col=GOLD); b.lathe([(.015,0),(.06,.02),(.06,.03)],col=GOLD,n=8,c=(c*R,s*R,-.2)); candle(b,c*R,s*R,-.17,.16,.02)
        a2=a+math.pi/n; b.tube([(c*R,s*R,-.2),(math.cos(a2)*R*.9,math.sin(a2)*R*.9,-.42),(math.cos(a+2*math.pi/n)*R,math.sin(a+2*math.pi/n)*R,-.2)],.006,col=(.35,.35,.4),n=4); b.tube([(0,0,.35),(c*R*.55,s*R*.55,.05),(c*R,s*R,-.2)],.007,col=GOLD,n=4)
    return b
def lfl(R,n): return [(R*math.cos(2*math.pi*k/n),R*math.sin(2*math.pi*k/n),.035) for k in range(n)]
@prop
def lustre_moyen(): return lustre(.85,8)
lustre_moyen.fl=lfl(.85,8)
@prop
def grand_lustre():
    b=lustre(1.5,12); 
    for k in range(6):
        a=2*math.pi*k/6; c,s=math.cos(a)*.75,math.sin(a)*.75; b.tube([(0,0,.1),(c*.6,s*.6,.0),(c,s,.25)],.015,col=GOLD); b.lathe([(.015,0),(.06,.02),(.06,.03)],col=GOLD,n=8,c=(c,s,.25)); candle(b,c,s,.28,.16,.02)
    return b
grand_lustre.fl=lfl(1.5,12)+[(.75*math.cos(k*1.047),.75*math.sin(k*1.047),.485) for k in range(6)]
@prop
def bibliotheque_meuble():
    b=MB(); W,H,D=2.2,3.4,.42; r=random.Random(9)
    for x in(-W/2,0,W/2): b.box((x,0,H/2),(.07,D,H),'boiserie')
    b.box((0,-D/2+.01,H/2),(W,.02,H),'boiserie'); b.box((0,0,H+.06),(W+.2,D+.12,.12),'boiserie'); b.box((0,.0,.06),(W+.08,D+.05,.12),'boiserie')
    Z=[.14,.62,1.08,1.52,1.95,2.38,2.80]
    for i,z in enumerate(Z):
        b.box((0,0,z),(W,D-.02,.035),'boiserie'); top=(Z+[H])[i+1]-z
        for x0,x1 in((-W/2+.05,-.05),(.05,W/2-.05)):
            x=x0
            while x<x1-.07:
                w=r.uniform(.025,.06); h=r.uniform(.6,.86)*top
                if r.random()<.12: x+=r.uniform(.05,.2); continue
                c=r.choice([(.10,.018,.015),(.025,.05,.03),(.03,.035,.07),(.11,.065,.025),(.05,.028,.018),(.16,.13,.08)]); t=r.uniform(-.12,.12) if r.random()<.15 else 0
                b.box((x+w/2,.02,z+.02+h/2),(w,.26,h),'detail',c,ry=t,skip='bf'); 
                if r.random()<.5: b.box((x+w/2,.152,z+.02+h*.8),(w*.9,.004,.012),'detail',GOLD,ry=t,skip='bftrl')
                x+=w+.003
    return b
@prop
def fauteuil():
    b=MB(); C=(.05,.075,.04)
    b.box((0,.05,.28),(.72,.72,.26),'detail',C); b.box((0,.08,.45),(.54,.6,.12),'detail',tuple(1.4*q for q in C)); b.box((0,-.31,.75),(.72,.16,.95),'detail',C,rx=.12)
    for s in(-1,1): b.box((s*.36,.02,.52),(.13,.7,.26),'detail',C); b.lathe([(.07,-.36),(.075,-.3),(.075,.3),(.07,.36)],col=C,n=10,c=(s*.36,.02,.65),axis='Y'); b.box((s*.3,-.3,1.1),(.14,.2,.24),'detail',C,rx=.12)
    for x in(-.3,.3):
        for y in(-.25,.35): b.lathe([(.02,0),(.035,.15)],'boiserie',n=6,c=(x,y,0))
    return b
@prop
def bureau():
    b=MB(); b.box((0,0,.77),(1.9,.95,.06),'boiserie'); b.box((0,0,.803),(1.6,.7,.006),'detail',(.03,.06,.035))
    for s in(-1,1):
        b.box((s*.66,0,.38),(.48,.82,.72),'boiserie')
        for z in(.18,.42,.63): b.box((s*.66,.42,z),(.40,.03,.17),'boiserie'); b.lathe([(.015,0),(.02,.03)],col=GOLD,n=8,c=(s*.66,.43,z),axis='Y')
    r=random.Random(2)
    for i in range(5): b.box((r.uniform(-.6,.6),r.uniform(-.2,.2),.81+i*.002),(.2,.28,.002),'detail',(.45,.40,.28),rot=r.uniform(-1,1))
    for i in range(3): b.box((.55,-.15,.83+i*.045),(.2,.28,.04),'detail',[(.10,.018,.015),(.03,.035,.07),(.025,.05,.03)][i],rot=.2*i)
    return b
@prop
def cheminee():
    b=MB(); 
    for s in(-1,1): b.box((s*1.0,.22,.75),(.4,.44,1.5),'pierre'); b.box((s*1.0,.25,.1),(.5,.52,.2),'pierre'); b.box((s*1.0,.25,1.42),(.5,.52,.16),'pierre')
    b.box((0,.24,1.65),(2.6,.55,.3),'pierre'); b.box((0,.27,1.86),(2.9,.68,.12),'pierre'); b.box((0,.18,3.2),(2.0,.36,2.6),'pierre'); b.box((0,.02,.75),(1.7,.04,1.5),'detail',(.012,.011,.010)); b.box((0,.35,.03),(2.6,1.0,.06),'pierre')
    for i in range(5): b.lathe([(.055,-.4),(.06,0),(.05,.4)],col=(.05,.03,.02),n=7,c=(0,.2+.09*(i%3)-.02,.14+.1*(i//3)),axis='X')
    for x in(-.3,-.1,.1,.3): b.box((x,.42,.17),(.025,.025,.3),'detail',IRON)
    b.box((0,.42,.26),(.9,.03,.03),'detail',IRON); return b
cheminee.fl=[(-.25,.26,.35,3.),(0,.26,.42,4.),(.25,.26,.35,3.)]
@prop
def colonne():
    b=MB(); b.box((0,0,.15),(1.0,1.0,.3),'pierre'); b.lathe([(.46,.3),(.46,.38),(.36,.46),(.33,.55),(.31,6.),(.36,6.1),(.46,6.3),(.5,6.5)],'pierre',n=16); b.box((0,0,6.75),(1.1,1.1,.5),'pierre'); return b
def cadre(w,h,i):
    b=MB(); u,v=(i%2)*.5,(1-i//2)*.5; b.add([(-w/2,.02,-h/2),(w/2,.02,-h/2),(w/2,.02,h/2),(-w/2,.02,h/2)],[(3,2,1,0)],'tableaux',uvs=[[(u+.5,v+.5),(u,v+.5),(u,v),(u+.5,v)]])
    for s in(-1,1): b.box((s*(w/2+.05),.03,0),(.13,.07,h+.23),'detail',GOLD); b.box((0,.03,s*(h/2+.05)),(w,.07,.13),'detail',GOLD); b.box((s*w/2,.05,0),(.03,.06,h),'detail',tuple(q*.6 for q in GOLD)); b.box((0,.05,s*h/2),(w,.06,.03),'detail',tuple(q*.6 for q in GOLD))
    return b
for i in range(4): PROPS[f'tableau_{i}']=(lambda i=i: cadre(1.05,1.05,i))
PROPS['tableau_geant']=lambda: cadre(2.6,2.6,0)
@prop
def horloge():
    b=MB(); b.box((0,0,.25),(.6,.42,.5),'boiserie'); b.box((0,0,1.1),(.42,.32,1.3),'boiserie'); b.box((0,0,2.0),(.6,.42,.6),'boiserie'); b.box((0,0,2.36),(.72,.5,.1),'boiserie'); b.box((0,0,2.46),(.4,.36,.1),'boiserie')
    b.lathe([(.22,0),(.22,.02)],col=(.5,.46,.34),n=20,c=(0,.205,2.0),axis='Y'); b.box((0,.232,2.06),(.018,.006,.14),'detail',BLACK); b.box((.045,.232,2.0),(.11,.006,.018),'detail',BLACK)
    b.box((0,.165,1.1),(.26,.01,1.0),'detail',BLACK); b.lathe([(.07,0),(.07,.015)],col=GOLD,n=14,c=(0,.172,.8),axis='Y'); b.box((0,.175,1.15),(.012,.008,.7),'detail',GOLD); return b
@prop
def armure():
    b=MB(); S=(.20,.21,.23); D=(.10,.105,.12); b.box((0,0,.1),(.75,.75,.2),'pierre')
    for s in(-1,1):
        b.lathe([(.05,.0),(.075,.05),(.06,.12),(.085,.36),(.07,.42),(.095,.47),(.08,.52),(.115,.75),(.10,.88)],col=S,n=12,c=(s*.12,0,.2)); b.box((s*.12,.08,.24),(.12,.3,.08),'detail',D)
        b.lathe([(.02,-.10),(.10,-.09),(.135,-.02),(.11,.07),(.0,.11)],col=S,n=12,c=(s*.29,0,1.62)); b.tube([(s*.32,0,1.55),(s*.36,.02,1.3),(s*.27,.17,1.15),(s*.04,.27,1.17)],[.07,.06,.055,.05],col=S,n=10); b.lathe([(.0,-.06),(.06,-.03),(.06,.03),(0,.06)],col=D,n=8,c=(s*.05,.28,1.17))
    b.lathe([(.17,.95),(.20,1.05),(.16,1.15),(.21,1.35),(.22,1.5),(.17,1.64),(.08,1.7),(.07,1.75)],col=S,n=16); b.lathe([(.18,.93),(.215,1.0),(.185,1.06)],col=GOLD,n=16)
    b.lathe([(.08,1.74),(.125,1.80),(.135,1.93),(.11,2.04),(.0,2.10)],col=S,n=16); b.box((0,.125,1.93),(.20,.05,.022),'detail',BLACK); b.box((0,.13,1.86),(.03,.05,.14),'detail',D); b.tube([(0,0,2.09),(0,-.06,2.24),(0,-.2,2.26),(0,-.3,2.1)],[.02,.05,.05,.015],col=RED)
    b.box((0,.28,.75),(.055,.012,1.05),'detail',(.35,.36,.38)); b.box((0,.28,1.30),(.26,.03,.035),'detail',GOLD); b.box((0,.28,1.42),(.03,.03,.2),'detail',BLACK); return b
@prop
def cercueil():
    b=MB(); P=[(-.22,-1.),(.22,-1.),(.38,.45),(.24,1.),(-.24,1.),(-.38,.45)]; b.prism(P,.0,.5,'boiserie'); b.prism([(x*1.08,y*1.03) for x,y in P],.5,.56,'boiserie'); b.prism([(x*.8,y*.86) for x,y in P],.56,.62,'boiserie')
    for s in(-1,1):
        for y in(-.5,.2): b.tube([(s*(.30+.05*(y>0)),y-.1,.3),(s*(.38+.05*(y>0)),y,.27),(s*(.32+.05*(y>0)),y+.1,.3)],.012,col=GOLD,n=5)
    return b
@prop
def tombeau():
    b=MB(); b.box((0,0,.1),(1.4,2.6,.2),'pierre'); b.box((0,0,.5),(1.1,2.3,.6),'pierre'); b.box((0,0,.87),(1.35,2.55,.14),'pierre'); 
    b.lathe([(.0,-.14),(.14,-.05),(.15,.05),(.0,.15)],'pierre',n=10,c=(0,.85,1.03),axis='Y'); b.lathe([(.12,-.9),(.2,-.2),(.24,.35),(.17,.65),(.0,.7)],'pierre',n=10,c=(0,.0,.96),axis='Y'); return b
@prop
def torche():
    b=MB(); b.box((0,.03,0),(.12,.05,.3),'detail',IRON); b.tube([(0,.05,-.05),(0,.16,-.05),(0,.2,.05),(0,.2,.18)],.02,col=IRON); b.lathe([(.03,.15),(.09,.25),(.10,.36),(.07,.34)],col=IRON,n=9,c=(0,.2,0)); return b
torche.fl=[(0,.2,.45,3.2)]
@prop
def piano():
    b=MB(); P=[(-.75,0),(.75,0),(.75,1.0),(.62,1.35),(.25,1.6),(.1,2.0),(-.25,2.25),(-.65,2.2),(-.75,1.9)]; b.prism(P,.68,.98,'detail',BLACK); b.box((0,-.12,.72),(1.5,.28,.08),'detail',BLACK)
    b.box((0,-.13,.775),(1.3,.18,.03),'detail',(.55,.53,.46))
    for i in range(24):
        if i%7 not in(2,6): b.box((-.62+i*.0545,-.09,.80),(.022,.1,.02),'detail',BLACK)
    b.prism([(x,y) for x,y in P],0,.03,'detail',BLACK,Matrix.Translation((-.75,0,.98))@Matrix.Rotation(-.75,4,'Y')@Matrix.Translation((.75,0,0)))
    for x,y in((-.6,.2),(.6,.2),(-.3,1.8)): b.lathe([(.04,0),(.05,.1),(.045,.3),(.08,.68)],col=BLACK,n=8,c=(x,y,0))
    b.box((0,-.75,.45),(.8,.36,.1),'detail',RED); [b.box((x,y,.2),(.05,.05,.4),'detail',BLACK) for x in(-.35,.35) for y in(-.88,-.62)]; return b
@prop
def trone():
    b=MB(); b.box((0,0,.15),(3.6,2.8,.3),'pierre'); b.box((0,-.1,.4),(2.6,2.0,.2),'pierre'); z=.5
    b.box((0,0,z+.25),(1.2,1.0,.5),'boiserie'); b.box((0,.03,z+.55),(1.0,.9,.12),'detail',RED); b.box((0,-.45,z+1.3),(1.2,.14,1.7),'boiserie'); b.box((0,-.37,z+1.3),(.85,.04,1.4),'detail',RED)
    for s in(-1,1): b.box((s*.6,0,z+.8),(.16,1.0,.14),'boiserie'); b.box((s*.6,.42,z+.4),(.14,.14,.8),'boiserie'); b.lathe([(.0,-.1),(.09,-.05),(.09,.04),(.0,.1)],col=GOLD,n=9,c=(s*.6,.5,z+.86)); b.lathe([(.07,0),(.09,.2),(.03,.7),(.0,.95)],col=GOLD,n=8,c=(s*.55,-.45,z+2.1))
    b.lathe([(.0,-.14),(.13,-.08),(.14,.05),(.08,.14),(0,.16)],col=BONE,n=10,c=(0,-.40,z+2.2)); return b
def rideau():
    b=MB(); 
    for s in(-1,1):
        N=14; V=[];F=[]
        for j,(z,w,o) in enumerate([(4.75,.75,.55),(3.2,.6,.65),(1.7,.38,.82),(.95,.62,.72),(.06,.7,.7)]):
            for i in range(N+1): t=i/N; V.append((s*(o+w*(t-.5)*1.),.10+.06*math.sin(t*22+j*.4),z))
        for j in range(4): F+=[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i)[::s] for i in range(N)]
        b.add(V,F,'detail',RED,smooth=True)
    b.tube([(-1.35,.1,4.8),(1.35,.1,4.8)],.03,col=GOLD); return b
PROPS['rideau']=rideau
@prop
def planche_cassee():
    b=MB(); r=random.Random(5)
    for i in range(6): b.box((r.uniform(-.6,.6),r.uniform(-.6,.6),.03+i*.025),(.14,r.uniform(.6,1.3),.025),'boiserie',rot=r.uniform(0,3),rx=r.uniform(-.04,.04))
    return b
@prop
def caisse():
    b=MB(); b.box((0,0,.4),(.74,.74,.74),'boiserie')
    for s in(-1,1):
        for z in(.07,.73): b.box((0,s*.38,z),(.82,.05,.1),'boiserie'); b.box((s*.38,0,z),(.05,.82,.1),'boiserie')
        for t in(-1,1): b.box((s*.385,t*.385,.4),(.08,.08,.8),'boiserie')
    return b
# ---------- plan ----------
R=[dict(n='hall',r=(-8,0,8,16),h=7,floor='damier',wall='tapisserie',sun=(.22,.8,-.62)),
   dict(n='bibliotheque',r=(-26,1,-9,14),h=5.2,floor='parquet',wall='tapisserie',sun=(.8,.22,-.55)),
   dict(n='salle_a_manger',r=(-26,15,-9,29),h=5.2,floor='parquet',wall='tapisserie',sun=(.8,-.2,-.5)),
   dict(n='crypte',r=(-8,17,8,31),h=6.9,floor='pierre',wall='pierre',sun=(.25,-.8,-.62)),
   dict(n='salle_de_bal',r=(9,10,31,33),h=8,floor='damier',wall='tapisserie',sun=(-.8,-.18,-.55)),
   dict(n='station',r=(45,-7,59,7),h=4.4,floor='pont',wall='cloison',sun=(0,0,-1))]
# murs : S(y0) N(y1) O(x0) E(x1) ; portes / fenetres par position le long du mur
OP={0:dict(S=[(-5,'w'),(0,'e'),(5,'w')],N=[],W=[(5,'d')],E=[(4,'w')]),
    1:dict(S=[],N=[(-17.5,'d')],W=[(4.5,'w'),(10.5,'w')],E=[(5,'d')]),
    2:dict(S=[(-17.5,'d')],N=[(-22,'w'),(-13,'w')],W=[(18.5,'w'),(25.5,'w')],E=[(24,'d')]),
    3:dict(S=[],N=[(-4.5,'w'),(0,'w'),(4.5,'w')],W=[(24,'d')],E=[(24,'d')]),
    4:dict(S=[(15,'w'),(20,'w'),(25,'w')],N=[(15,'w'),(20,'w'),(25,'w')],W=[(24,'d')],E=[(14,'w'),(29,'w')])}
HT=dict(colonne=7,bibliotheque_meuble=3.5,armure=2.2,horloge=2.4,cheminee=2.,candelabre=0,grande_table=.8,piano=1.,trone=2.6,cercueil=.62,caisse=.8,tombeau=1.,bureau=.8)
P=[]; COL={i:[] for i in range(6)}
def put(i,n,x,y,z=0,rot=0.,s=1.,col=None):
    P.append((i,n,x,y,z,rot,s))
    if col: 
        w,d=col if abs(math.sin(rot))<.5 else col[::-1]; COL[i].append([x-w/2,y-d/2,x+w/2,y+d/2,HT.get(n,1.)])
pi=math.pi
# hall
put(0,'grand_lustre',0,5.5,4.6); [put(0,'colonne',s*5.6,y,col=(.9,.9)) for s in(-1,1) for y in(8.4,)]; [put(0,'candelabre',s*3.3,8.9,col=(.5,.5)) for s in(-1,1)]
put(0,'armure',7.3,1.0,rot=pi/2+.6,col=(.7,.7)); put(0,'armure',-7.3,1.0,rot=-pi/2-.6,col=(.7,.7)); put(0,'horloge',7.7,7.2,rot=pi/2,col=(.6,.5)); put(0,'fauteuil',6.9,9.9,rot=pi/2+.3,col=(.9,.9)); put(0,'planche_cassee',4.4,3.); put(0,'caisse',-7.4,12.6,rot=.2,col=(.9,.9)); put(0,'caisse',-7.3,13.6,rot=-.1,col=(.9,.9)); put(0,'caisse',-7.35,13.1,.79,rot=.5,s=.8)
put(0,'tableau_1',-7.97,9.8,2.7,rot=-pi/2); put(0,'tableau_2',-7.97,2.3,2.7,rot=-pi/2); put(0,'tableau_3',7.97,9.6,2.9,rot=pi/2); put(0,'tableau_geant',0,15.96,5.0,rot=pi)
[put(0,'rideau',x,.02) for x in(-5,5)]
# bibliotheque
for x in(-24.4,-22.1,-19.8): put(1,'bibliotheque_meuble',x,13.75,rot=pi,col=(2.3,.6))
for x in(-15.2,-12.9,-10.6): put(1,'bibliotheque_meuble',x,13.75,rot=pi,col=(2.3,.6))
for x in(-24.4,-22.1,-12.9,-10.6): put(1,'bibliotheque_meuble',x,1.25,col=(2.3,.6))
for x in(-21.5,-13.6): put(1,'bibliotheque_meuble',x,9.6,rot=0,col=(2.3,.9)); put(1,'bibliotheque_meuble',x,9.18,rot=pi)
put(1,'cheminee',-17.5,1.02,col=(2.9,1.2)); put(1,'bureau',-22.2,5.2,rot=.25,col=(2.,1.2)); put(1,'chaise',-22.4,4.2,rot=.1); put(1,'fauteuil',-19.4,3.6,rot=-.7,col=(.9,.9)); put(1,'fauteuil',-15.6,3.6,rot=.7,col=(.9,.9)); put(1,'chandelier_table',-21.6,5.2,.8); put(1,'candelabre',-25.4,7.5,col=(.5,.5)); put(1,'candelabre',-9.7,8.6,col=(.5,.5)); put(1,'lustre_moyen',-17.5,7,3.9); put(1,'planche_cassee',-12.2,6.6); put(1,'tableau_0',-17.5,1.42,3.1)
[put(1,'rideau',-25.98,y,rot=-pi/2) for y in(4.5,10.5)]
# salle a manger
put(2,'grande_table',-17.5,22,rot=0,col=(1.4,7.1)); 
for i in range(6):
    for s in(-1,1): 
        if (i,s) not in((2,1),(4,-1)): put(2,'chaise',-17.5+s*1.05,19.25+i*1.1,rot=s*pi/2+(.25 if i==1 else 0))
put(2,'chaise',-14.6,20.2,.22,rot=2.2); [put(2,'chandelier_table',-17.5,y,.79) for y in(20,24.2)]; put(2,'lustre_moyen',-17.5,22,3.85); put(2,'cheminee',-25.98,22,rot=-pi/2,col=(2.9,1.2)); put(2,'tableau_1',-25.6,22,3.1,rot=-pi/2)
put(2,'candelabre',-25.3,28.3,col=(.5,.5)); put(2,'candelabre',-9.7,28.3,col=(.5,.5)); put(2,'horloge',-9.3,18,rot=pi/2,col=(.6,.5)); put(2,'armure',-9.6,21,rot=pi/2,col=(.7,.7)); put(2,'caisse',-24.9,15.7,rot=.1,col=(.9,.9)); put(2,'tableau_3',-21.5,15.02,2.8); put(2,'tableau_2',-13,15.02,2.8); put(2,'tableau_0',-17.5,28.97,2.8,rot=pi)
[put(2,'rideau',-25.98,y,rot=-pi/2) for y in(18.5,25.5)]; [put(2,'rideau',x,28.98,rot=pi) for x in(-22,-13)]
# crypte
for x in(-4,4):
    for y in(20.3,27.7): put(3,'colonne',x,y,col=(1.,1.)); [put(3,'torche',x+a,y+b,2.2,rot=r) for a,b,r in(((-.31 if x>0 else .31),0,pi/2 if x>0 else -pi/2),)]
for x in(-6.6,6.6): put(3,'tombeau',x,19.2,rot=0,col=(1.4,2.6)); put(3,'tombeau',x,29,rot=pi,col=(1.4,2.6))
put(3,'cercueil',-1.2,29.6,rot=.2,col=(.9,2.)); put(3,'cercueil',1.6,18.6,rot=1.4,col=(.9,2.)); put(3,'cercueil',2.2,29.8,.0,rot=-.1,col=(.9,2.)); put(3,'cercueil',2.0,29.7,.62,rot=.35); put(3,'candelabre',0,30.2,col=(.5,.5)); [put(3,'torche',s*7.98,y,2.3,rot=s*pi/2) for s in(-1,1) for y in(21.3,26.7)]; [put(3,'torche',x,17.02,2.3) for x in(-2,2)]; put(3,'caisse',-3,17.7,rot=.3,col=(.9,.9))
# salle de bal
put(4,'grand_lustre',20,21.5,5.2); put(4,'lustre_moyen',14,15.5,5.6); put(4,'lustre_moyen',26,15.5,5.6); put(4,'lustre_moyen',14,27.5,5.6); put(4,'lustre_moyen',26,27.5,5.6); put(4,'trone',29.2,21.5,rot=pi/2,col=(3.6,2.8)); put(4,'piano',12,30,rot=.5,col=(1.9,2.4))
for x in(14.5,25.5):
    for y in(13.4,29.6): put(4,'colonne',x,y,s=1.12,col=(1.1,1.1))
[put(4,'candelabre',27.6,y,s=1.15,col=(.6,.6)) for y in(18.9,24.1)]; [put(4,'armure',x,10.6,rot=0,col=(.7,.7)) for x in(12.5,17.5,22.5,27.5)]; [put(4,'armure',x,32.4,rot=pi,col=(.7,.7)) for x in(17.5,22.5,27.5)]; put(4,'tableau_geant',30.96,21.5,5.2,rot=pi/2); put(4,'tableau_1',9.03,18,3,rot=-pi/2); put(4,'tableau_2',9.03,13,3,rot=-pi/2); put(4,'tableau_3',9.03,28.5,3,rot=-pi/2)
[put(4,'rideau',x,10.02,s=1.) for x in(15,20,25)]; [put(4,'rideau',x,32.98,rot=pi) for x in(15,20,25)]; [put(4,'rideau',30.98,y,rot=pi/2) for y in(14,29)]
COL[0].append([-2.7,9.3,2.7,14.2,1.8]); COL[0]+=[[s*4.6-.25,13.6,s*4.6+.25,14.1,3.] for s in(-1,1)]

# ---------- station spatiale ----------
TUBES=[(46.3,.6,-pi/2),(57.7,.6,pi/2),(46.3,-3.6,-pi/2),(57.7,-3.6,pi/2),(52,-6.0,0.)]; PORTAIL=(52.,2.7)
STEEL=(.10,.108,.12); DARK=(.03,.032,.038); CYAN=(.25,.85,1.); ROUGE=(1.,.06,.03); SANG=(.075,.003,.003)
def dehors(g):
    """le manoir sur son rocher, vu par la baie vitree (eclaire a la main par la planete rouge)"""
    r=random.Random(12); b=MB(); C=Vector((41.5,40,3.2)); b.M=Matrix.Translation(C)@Matrix.Rotation(.35,4,'Z')
    N=18; prof=[(6.6,0),(7.,-.5),(6.1,-1.6),(4.6,-3.),(3.1,-4.8),(1.5,-6.6),(.2,-8.)]; V=[((q*(1+.22*(r.random()-.5)))*math.cos(2*pi*k/N),(q*(1+.22*(r.random()-.5)))*math.sin(2*pi*k/N),z+r.uniform(-.35,.35)*(z<0)) for q,z in prof for k in range(N)]+[(0,0,.15)]
    F=[(j*N+k,(j+1)*N+k,(j+1)*N+(k+1)%N,j*N+(k+1)%N) for j in range(len(prof)-1) for k in range(N)]+[(k,(k+1)%N,len(V)-1) for k in range(N)]; b.add(V,F,'lueur',(.10,.075,.07))
    M=(.075,.06,.065); T=(.03,.028,.04)
    def toit(x,y,z,w,d,h): b.add([(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y+d/2,z),(x-w/2,y+d/2,z),(x-w/4,y,z+h),(x+w/4,y,z+h)],[(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4)],'lueur',T)
    for x,y,w,d,h,t in((0,0,4.6,2.6,2.6,1.6),(-3.1,-.3,2.,2.2,1.9,1.3),(3.1,-.3,2.,2.2,1.9,1.3),(0,-1.5,1.5,.9,3.,1.2)): b.box((x,y,h/2),(w,d,h),'lueur',M); toit(x,y,h,w+.3,d+.3,t)
    for x,y,h in((-2.3,-1.2,3.9),(2.3,-1.2,4.6),(4.2,.4,3.3)): b.lathe([(.45,0),(.42,h)],'lueur',M,n=8,c=(x,y,0),smooth=False); b.lathe([(.6,h),(.0,h+1.7)],'lueur',T,n=8,c=(x,y,0),smooth=False)
    for i,f in enumerate(b.f):      # ombrage plat : planete rouge a droite, etoile bleue faible au-dessus
        P=[Vector(b.v[k]) for k in f]; n=(P[1]-P[0]).cross(P[2]-P[0]); n=n.normalized() if n.length>1e-9 else Vector((0,0,1)); a=max(0,n.dot(Vector((.75,-.55,.1)).normalized())); u=max(0,n.dot(Vector((-.4,-.5,.75)).normalized())); c=b.c[i]
        b.c[i]=tuple(q*(.25+a*k1+u*k2) for q,k1,k2 in zip(c,(3.4,1.,.7),(.5,.7,1.2)))
    for x,z,y in [(q,h,-1.32) for q in(-1.8,1.8,-1.25,1.25) for h in(.8,1.8)]+[(q,.9,-1.42) for q in(-3.6,-3.,-2.7,2.7,3.6)]+[(0,2.3,-1.97),(-2.3,3.2,-1.65),(2.3,3.9,-1.65),(2.3,2.6,-1.67)]: b.box((x,y,z),(.24,.03,.46),'lueur',(1.6,.75,.2))
    b.box((0,-1.97,.45),(.6,.03,.9),'lueur',(.9,.38,.1))
    o=len(g.v); g.v+=b.v; g.f+=[[k+o for k in f] for f in b.f]; g.uv+=b.uv; g.m+=b.m; g.c+=b.c; g.sm+=b.sm
def station():
    x0,y0,x1,y1=R[5]['r']; H=R[5]['h']; b=MB(); g=MB(); r=random.Random(5); W0,W1,Z0,Z1=46.6,57.4,.75,3.75
    b.add([(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0)],[(0,1,2,3)],'pont'); b.add([(x0,y0,H),(x1,y0,H),(x1,y1,H),(x0,y1,H)],[(3,2,1,0)],'cloison')
    def mur(M,L,trou=None):
        b.M=g.M=M; q=lambda a,c,z,Z: b.add([(a,0,z),(c,0,z),(c,0,Z),(a,0,Z)],[(3,2,1,0)],'cloison')
        if trou: a,c=trou; q(0,a,0,H); q(c,L,0,H); q(a,c,0,Z0); q(a,c,Z1,H)
        else: q(0,L,0,H)
        for k in range(int(L/2.33)+1):                       # nervures
            X=min(L-.1,max(.1,k*L/6))
            if trou and trou[0]-.1<X<trou[1]+.1: b.box((X,.10,.36),(.2,.2,.72),'detail',STEEL); b.box((X,.10,H-.3),(.2,.2,.6),'detail',STEEL); continue
            b.box((X,.12,H/2),(.22,.26,H),'detail',STEEL); b.box((X,.27,1.25),(.10,.05,1.5),'detail',DARK); b.box((X,.26,H-.35),(.5,.5,.5),'detail',STEEL,rx=.78)
        b.box((L/2,.08,.14),(L,.2,.28),'detail',DARK); b.box((L/2,.06,2.95),(L,.12,.1),'detail',STEEL) if not trou else None
        g.box((L/2,.20,.30),(L-.3,.02,.025),'lueur',(.10,.42,.6))   # filet lumineux au sol
        b.M=g.M=Matrix()
    mur(Matrix.Translation((x0,y0,0)),14); mur(Matrix.Translation((x1,y0,0))@Matrix.Rotation(pi/2,4,'Z'),14); mur(Matrix.Translation((x0,y1,0))@Matrix.Rotation(-pi/2,4,'Z'),14); mur(Matrix.Translation((x1,y1,0))@Matrix.Rotation(pi,4,'Z'),14,(x1-W1,x1-W0))
    # baie vitree
    for z,s in((Z0,1),(Z1,-1)): b.box(((W0+W1)/2,y1+.12,z-s*.08),(W1-W0+.3,.75,.16),'detail',STEEL)
    for x in(W0,W1): b.box((x,y1+.12,(Z0+Z1)/2),(.18,.75,Z1-Z0+.3),'detail',STEEL)
    for k in range(1,4): X=W0+k*(W1-W0)/4; b.box((X,y1+.2,(Z0+Z1)/2),(.12,.3,Z1-Z0),'detail',STEEL)
    for X,s in((W0+1.1,1),(W1-1.1,-1)): b.box((X,y1+.2,Z1-.5),(2.4,.12,.10),'detail',STEEL,ry=s*-.45)
    # plafond : poutres, neons, tuyaux, dalle arrachee et cables
    for y in(-4.6,-1.4,1.8,5.): b.box((52,y,H-.14),(14,.3,.28),'detail',STEEL)
    for x in(49.4,54.6):
        b.box((x,0,H-.10),(.5,13,.16),'detail',DARK)
        for k in range(4):
            if (x>52 and k==1): continue                     # neon mort
            g.box((x,-4.9+k*3.2,H-.19),(.16,2.5,.03),'lueur',(.75,1.15,1.3))
    for x,q in((45.5,.09),(45.75,.06),(58.45,.10),(58.2,.05),(58.05,.05)): b.tube([(x,-6.9,H-.42),(x,6.9,H-.42)],q,col=(.09,.05,.035) if q>.08 else STEEL,n=8)
    b.box((54.4,-1.9,H-.75),(1.1,1.1,.05),'cloison',rx=.5,ry=.65)
    for k in range(7): a=54.1+k*.11; l=r.uniform(.5,1.7); b.tube([(a,-1.6,H),(a+r.uniform(-.1,.1),-1.6+r.uniform(-.2,.2),H-l*.6),(a+r.uniform(-.25,.25),-1.6+r.uniform(-.3,.3),H-l)],.014,col=r.choice([DARK,(.25,.02,.02),(.03,.06,.2),(.25,.17,.02)]),n=4)
    # portail
    X,Y=PORTAIL; b.lathe([(1.75,0),(1.72,.012),(1.45,.02),(1.40,.0)],col=STEEL,n=36,c=(X,Y,0)); g.lathe([(1.40,.014),(1.32,.014)],'lueur',(.12,.5,1.1),n=36,c=(X,Y,0),caps=False)
    P=lambda q,a,y=0: (X+q*math.cos(a),Y+y,1.28+q*math.sin(a)); n=28
    b.tube([P(1.38,-1.0+k*(2*1.0+pi)/n-.0) for k in range(n+1)],.13,col=STEEL,n=8)
    for k in range(9): a=-.85+k*(pi+1.7)/8; b.M=Matrix.Translation(P(1.42,a))@Matrix.Rotation(-a,4,'Y'); b.box((0,0,0),(.36,.40,.26),'detail',DARK); b.box((.12,0,0),(.2,.5,.14),'detail',STEEL); g.M=b.M; g.box((-.19,0,0),(.02,.12,.16),'lueur',(.2,.75,1.4)); [g.box((.0,s*.205,0),(.16,.012,.05),'lueur',(.2,.75,1.4)) for s in(-1,1)]
    b.M=g.M=Matrix()
    for s in(-1,1): b.box((X+s*1.25,Y,.26),(.6,.9,.52),'detail',STEEL); b.box((X+s*1.32,Y,.6),(.36,.6,.3),'detail',DARK); COL[5].append([X+s*1.3-.3,Y-.42,X+s*1.3+.3,Y+.42,1.6]); b.tube([(X+s*1.5,Y,.4),(X+s*2.1,Y+.5,.05),(X+s*2.7,Y+2.,.05),(X+s*3.2,6.9,.1)],.07,col=DARK,n=7)
    b.box((X,Y,3.28),(3.5,.14,.98),'detail',DARK); [b.tube([(X+s*1.5,Y,3.7),(X+s*1.5,Y,H)],.04,col=STEEL) for s in(-1,1)]   # support de l'ecran
    # tubes de cryogenie
    for k,(x,y,rot) in enumerate(TUBES):
        b.M=g.M=Matrix.Translation((x,y,0))@Matrix.Rotation(rot,4,'Z'); casse=k==2
        b.lathe([(.78,0),(.78,.10),(.70,.16),(.70,.30),(.62,.34)],col=STEEL,n=20); b.lathe([(.62,2.34),(.72,2.40),(.72,2.72),(.55,2.86),(.3,2.92)],col=STEEL,n=20); b.box((0,-.62,1.4),(.66,.16,2.2),'detail',DARK); [b.tube([(s*.2,-.5,2.8),(s*.25,-.6,3.4),(s*.3,-.5,H)],.05,col=DARK,n=6) for s in(-1,0,1)]
        b.box((0,.74,.62),(.5,.12,.34),'detail',DARK,rx=.5); g.box((0,.80,.66),(.42,.012,.24),'lueur',(.9,.05,.02) if casse or k==4 else (.05,.55,.35),rx=.5)
        g.lathe([(.60,.345),(.46,.345)],'lueur',(.6,.05,.02) if casse else (.16,.75,.5),n=20,caps=False); g.lathe([(.46,2.335),(.60,2.335)],'lueur',(.6,.05,.02) if casse else (.12,.55,.4),n=20,caps=False)
        if casse:   # vitre brisee, sang
            for q in range(9): a=q*.7+.3; h=r.uniform(.15,.7); b.add([(.58*math.cos(a),.58*math.sin(a),.34),(.58*math.cos(a+.5),.58*math.sin(a+.5),.34),(.58*math.cos(a+r.uniform(0,.5)),.58*math.sin(a+.2),.34+h)],[(0,1,2),(2,1,0)],'detail',(.22,.32,.32))
            b.lathe([(.57,.348),(.0,.352)],col=SANG,n=14,caps=False)
        b.M=g.M=Matrix(); COL[5].append([round(x-.72,3),round(y-.72,3),round(x+.72,3),round(y+.72,3),2.95])
    # pupitres
    for x,s in((47.7,1),(56.3,-1)):
        b.M=g.M=Matrix.Translation((x,5.7,0))@Matrix.Rotation(-s*.35,4,'Z'); b.box((0,0,.42),(2.1,.66,.84),'cloison'); b.box((0,-.06,.90),(2.2,.86,.08),'detail',STEEL,rx=.28); b.box((0,.30,1.0),(2.1,.2,.25),'detail',DARK)
        for q in range(4): c=[(.08,.45,.7),(.6,.06,.03),(.08,.45,.7),(.05,.4,.25)][(q+(s<0))%4]; g.box((-.75+q*.5,-.10,.945),(.40,.42,.012),'lueur',c,rx=.28); [b.box((-.75+q*.5+r.uniform(-.1,.1),-.10+t*.09,.955+t*.026),(r.uniform(.12,.3),.03,.012),'detail',DARK,rx=.28) for t in(-1.4,-.5,.4,1.3)]
        for q in range(16): g.box((-.95+q*.126,.196,1.03+.04*(q%3)),(.035,.008,.025),'lueur',r.choice([(.1,.8,1.),(1.,.12,.04),(1.,.6,.1),(.1,.9,.4)]))
        b.M=g.M=Matrix(); COL[5].append([x-1.15,5.2,x+1.15,6.6,1.05])
    # caisses, bouteilles, casque abandonne
    for x,y,z,s,q in((48.6,-6.2,0,1.,.1),(49.5,-6.3,0,.8,-.2),(48.7,-6.25,.72,.7,.5),(55.6,-6.2,0,1.,-.15)):
        b.M=g.M=Matrix.Translation((x,y,z))@Matrix.Rotation(q,4,'Z')@Matrix.Scale(s,4); b.box((0,0,.36),(.86,.66,.64),'cloison'); [b.box((u*.40,v*.30,.36),(.10,.10,.72),'detail',DARK) for u in(-1,1) for v in(-1,1)]; g.box((0,.335,.45),(.3,.008,.05),'lueur',(.9,.4,.05)); b.M=g.M=Matrix()
    COL[5]+=[[48.1,-6.6,49.95,-5.8,1.2],[55.1,-6.6,56.1,-5.8,.75]]
    for x,y in((56.6,-6.3),(56.95,-6.45)): b.lathe([(.14,0),(.15,.05),(.15,1.05),(.09,1.2),(.04,1.24),(.04,1.32)],col=(.28,.10,.03),n=12,c=(x,y,0))
    COL[5].append([56.4,-6.65,57.15,-6.1,1.3])
    b.M=Matrix.Translation((50.1,-.5,.17))@Matrix.Rotation(.35,4,'Z')@Matrix.Rotation(-.5,4,'X')@Matrix.Rotation(.5,4,'Y'); b.lathe([(.11,-.14),(.17,-.08),(.18,.03),(.13,.13),(0,.18)],col=(.42,.42,.40),n=14); b.box((0,-.125,.02),(.25,.13,.16),'detail',(.10,.05,.01)); b.box((0,-.12,-.075),(.27,.14,.03),'detail',DARK); b.box((0,-.11,.115),(.27,.14,.03),'detail',DARK); b.lathe([(.05,-.2),(.05,.2)],col=(.35,.10,.02),n=10,axis='X'); b.M=Matrix()
    # sang : flaque au tube brise, trainee vers le portail, gouttes
    def flaque(x,y,q,al=1.,ro=0.,z=.004):
        n=16; V=[(x+q*(r.uniform(.72,1.12))*(math.cos(t)*al*math.cos(ro)-math.sin(t)*math.sin(ro)),y+q*(r.uniform(.72,1.12))*(math.cos(t)*al*math.sin(ro)+math.sin(t)*math.cos(ro)),z) for t in [2*pi*k/n for k in range(n)]]; b.add(V,[tuple(range(n))],'detail',SANG)
    flaque(47.5,-3.3,.55); flaque(47.9,-2.9,.3,z=.006); T=[(47.9,-2.9),(48.9,-2.1),(49.6,-1.1),(50.2,-.7),(50.9,.5),(51.6,1.6),(51.9,2.5)]
    for (a,c),(d,e) in zip(T,T[1:]): ro=math.atan2(e-c,d-a); l=math.dist((a,c),(d,e)); flaque((a+d)/2,(c+e)/2,.13,l*2.6,ro,.005+.001*r.random()); flaque((a+d)/2-.18*math.sin(ro),(c+e)/2+.18*math.cos(ro),.05,l*6,ro,.008)
    for k in range(26): t=r.choice(T); flaque(t[0]+r.gauss(0,.5),t[1]+r.gauss(0,.5),r.uniform(.015,.06),z=.009)
    dehors(g); return b,g,[]
def lampes_station():
    def L(k,p,e,c,**a):
        l=bpy.data.lights.new('station_'+k,k); l.energy=e; l.color=c; o=bpy.data.objects.new(l.name,l); o.location=p; bpy.context.scene.collection.objects.link(o)
        for q,v in a.items(): setattr(l,q,v)
        return o
    for x in(49.4,54.6):
        for k in range(4):
            if not(x>52 and k==1): L('AREA',(x,-4.9+k*3.2,4.17),34,(.62,.88,1.),shape='RECTANGLE',size=.16,size_y=2.5)
    o=L('AREA',(52,7.3,2.3),150,(1.,.28,.20),shape='RECTANGLE',size=10.4,size_y=2.8); o.rotation_euler=(-pi/2,0,0)
    for s in(-1,1): o=L('AREA',(52,2.7+s*.12,1.3),60,(.15,.45,1.),shape='DISK',size=1.9); o.rotation_euler=(pi/2 if s>0 else -pi/2,0,0)
    for k,(x,y,_) in enumerate(TUBES): c=(1.,.05,.02) if k==2 else (.25,1.,.6); L('POINT',(x,y,.55),14,c,shadow_soft_size=.3); L('POINT',(x,y,2.1),9,c,shadow_soft_size=.3)
    for x,y in((45.6,6.3),(58.4,-6.4)): L('POINT',(x,y,3.5),45,(1.,.03,.015),shadow_soft_size=.1)
    for x in(47.7,56.3): L('POINT',(x,5.5,1.35),10,(.2,.7,1.),shadow_soft_size=.3)

def structure(i):
    if i==5: return station()
    r=R[i]; x0,y0,x1,y1=r['r']; H=r['h']; b=MB(); glass=MB(); stone=r['wall']=='pierre'; wins=[]
    b.add([(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0)],[(0,1,2,3)],r['floor']); b.add([(x0,y0,H),(x1,y0,H),(x1,y1,H),(x0,y1,H)],[(3,2,1,0)],'pierre' if stone else 'platre')
    for side,L,M in(('S',x1-x0,Matrix.Translation((x0,y0,0))),('E',y1-y0,Matrix.Translation((x1,y0,0))@Matrix.Rotation(pi/2,4,'Z')),('N',x1-x0,Matrix.Translation((x1,y1,0))@Matrix.Rotation(pi,4,'Z')),('W',y1-y0,Matrix.Translation((x0,y1,0))@Matrix.Rotation(-pi/2,4,'Z'))):
        b.M=M; glass.M=M; ops=[]
        for c,k in OP[i][side]: c={'S':c-x0,'E':c-y0,'N':x1-c,'W':y1-c}[side]; ops.append((c,)+dict(d=(.95,0,2.75),e=(1.15,0,3.1),w=(.85,1.35,4.6))[k]+(k,))
        # repere local : x le long du mur, +y vers l'interieur
        def quad(a,c,z0,z1,m):
            if c-a>1e-4 and z1-z0>1e-4: b.add([(a,0,z0),(c,0,z0),(c,0,z1),(a,0,z1)],[(3,2,1,0)],m)
        def col(a,c,z0,z1):
            if stone: quad(a,c,z0,z1,'pierre')
            else: quad(a,c,z0,min(z1,1.2),'boiserie'); quad(a,c,max(z0,1.2),z1,'tapisserie')
        xs=0
        for c,w,z0,z1,k in sorted(ops):
            col(xs,c-w,0,H); col(c-w,c+w,0,z0); col(c-w,c+w,z1,H); xs=c+w; D=.5 if k=='d' else .4 if k=='w' else .15
            trim='pierre' if stone or k=='w' else 'boiserie'
            for s in(-1,1): b.add([(c+s*w,0,z0),(c+s*w,-D,z0),(c+s*w,-D,z1),(c+s*w,0,z1)],[(0,1,2,3)[::-s]],trim); b.box((c+s*(w+.09),.05,(z0+z1)/2),(.2,.16,z1-z0+.0),trim)
            b.add([(c-w,0,z1),(c+w,0,z1),(c+w,-D,z1),(c-w,-D,z1)],[(0,1,2,3)[::-1]],trim); b.add([(c-w,0,z0),(c+w,0,z0),(c+w,-D,z0),(c-w,-D,z0)],[(0,1,2,3)],trim if k=='w' else r['floor'])
            b.box((c,.06,z1+.12),(2*w+.6,.2,.26),trim); b.box((c,.07,z1+.28),(2*w+.8,.26,.07),trim)
            if k=='w':
                b.box((c,.08,z0-.06),(2*w+.5,.3,.12),trim); wins.append(tuple(M@Vector((c,-D,(z0+z1)/2)))+({'S':0,'E':90,'N':180,'W':270}[side],w,z1-z0))
                glass.add([(c-w,-D+.02,z0),(c+w,-D+.02,z0),(c+w,-D+.02,z1),(c-w,-D+.02,z1)],[(3,2,1,0)],'lueur',(.055,.10,.24))
                for x in(-w/2*1.,0,w/2): b.box((c+x,-D+.06,(z0+z1)/2),(.05 if x else .08,.06,z1-z0),'detail',IRON)
                for j in range(1,6): b.box((c,-D+.06,z0+j*(z1-z0)/6),(2*w,.05,.035),'detail',IRON)
                n=8; q=[(c-w+2*w*t/(2*n),z1-1.1+1.1*(1-abs(t/n-1)**1.9)) for t in range(2*n+1)]   # ogive
                for t in range(2*n): b.add([(q[t][0],-.02,q[t][1]),(q[t+1][0],-.02,q[t+1][1]),(q[t+1][0],-.02,z1),(q[t][0],-.02,z1)],[(3,2,1,0)],trim); b.add([(q[t][0],-.02,q[t][1]),(q[t+1][0],-.02,q[t+1][1]),(q[t+1][0],-D,q[t+1][1]),(q[t][0],-D,q[t][1])],[(0,1,2,3)],trim)
            if k=='e':
                for s in(-1,1): b.box((c+s*w/2,-.09,1.55),(w-.02,.1,3.08),'boiserie'); [b.box((c+s*w/2,-.03,z),(w*.62,.05,.75),'boiserie') for z in(.6,1.55,2.5)]
                for j,(z,a) in enumerate(((1.0,.12),(1.7,-.2),(2.3,.1))): b.box((c,.03+j*.004,z),(2.5,.05,.22),'boiserie',ry=a)
        col(xs,L,0,H)
        free=[]; xs=0
        for c,w,z0,z1,k in sorted(ops)+[(L+.3,.3,0,0,'x')]:
            if k!='w' : free.append((xs,c-w-(.2 if k!='x' else 0))); xs=c+w+.2
        for a,c in free:
            if c-a<.2: continue
            m='pierre' if stone else 'boiserie'; b.box(((a+c)/2,.03,.12),(c-a,.08,.24),m)
            if not stone:
                b.box(((a+c)/2,.04,1.22),(c-a,.1,.08),m); n=max(1,round((c-a)/.95)); w=(c-a)/n
                for j in range(n):
                    X=a+w*(j+.5); b.box((X,.012,.70),(w-.26,.03,.70),m)
                    for z in(.33,1.07): b.box((X,.02,z),(w-.2,.05,.05),m)
                    for s in(-1,1): b.box((X+s*(w/2-.11),.0215,.70),(.05,.05,.74),m)
        b.box((L/2,.1,H-.12),(L,.22,.24),'pierre' if stone else 'boiserie'); b.box((L/2,.05,H-.32),(L,.12,.14),'pierre' if stone else 'boiserie')
    b.M=Matrix(); 
    # poutres / voutes
    if stone:
        for y in(20.3,27.7): b.box((0,y,H-.2),(x1-x0,.7,.4),'pierre')
        for x in(-4,4): b.box((x,(y0+y1)/2,H-.2),(.7,y1-y0,.4),'pierre')
    else:
        n=int((y1-y0)/2.7)
        for j in range(1,n): b.box(((x0+x1)/2,y0+j*(y1-y0)/n,H-.14),(x1-x0,.26,.28),'boiserie')
        for f in(.33,.67): b.box((x0+f*(x1-x0),(y0+y1)/2,H-.18),(.34,y1-y0,.36),'boiserie')
    if i==0:   # escalier d'honneur + galerie
        N=16; 
        for k in range(N):
            z=3.2*(k+1)/N; y=9.5+4.5*k/N; b.box((0,y+.15,z/2),(4.4,.3+.0,z),'boiserie',skip='bk'); b.box((0,y+.13,z+.008),(2.2,.32,.016),'tapis'); b.box((0,y-.008,z-.1),(2.2,.014,.2),'tapis')
        for s in(-1,1):
            b.add([(s*2.3,9.35,0),(s*2.3,14,0),(s*2.3,14,3.25),(s*2.3,9.35,.15)],[(0,1,2,3)[::s]],'boiserie'); b.tube([(s*2.25,9.4,1.05),(s*2.25,14,4.25)],.06,'boiserie',n=8)
            for k in range(N): z=3.2*(k+1)/N; b.lathe([(.03,0),(.045,.15),(.022,.4),(.04,.7),(.025,.92)],'boiserie',n=6,c=(s*2.25,9.65+4.5*k/N,z))
            b.box((s*2.25,9.35,.65),(.24,.24,1.3),'boiserie'); b.lathe([(.0,-.13),(.12,-.05),(.12,.05),(0,.13)],col=GOLD,n=10,c=(s*2.25,9.35,1.44)); b.tube([(s*2.25,14.,4.25),(s*7.95,14.,4.25)],.06,'boiserie',n=8)
            for k in range(19): b.lathe([(.03,0),(.045,.15),(.022,.4),(.04,.7),(.025,.98)],'boiserie',n=6,c=(s*(2.5+k*.3),14.,3.22))
            b.lathe([(.22,0),(.22,.15),(.15,.25),(.13,2.7),(.2,2.85),(.22,3.0)],'boiserie',n=12,c=(s*4.6,13.85,0))
        b.box((0,15,3.1),(16,2.05,.22),'boiserie'); b.box((0,7.0,.008),(2.6,4.9,.016),'tapis',skip='b'); b.box((0,2.4,.008),(2.6,4.2,.016),'tapis',skip='b')
    if i==1: b.box((-17.5,6.2,.01),(5.5,3.8,.02),'tapis',skip='b')
    if i==2: b.box((-17.5,22,.01),(4.6,9.5,.02),'tapis',skip='b')
    if i==4: b.box((20.,21.5,.01),(15.5,3.2,.02),'tapis',skip='b')
    return b,glass,wins

def build_room(i,lib):
    b,g,wins=structure(i); col=bpy.data.collections.new('Piece_'+R[i]['n']); bpy.context.scene.collection.children.link(col)
    obs=[obj(b.mesh('structure_'+R[i]['n'],T),col)]; gl=obj(g.mesh('vitres_'+R[i]['n'],T),col); fl=[]
    for (k,n,x,y,z,rot,s) in P:
        if k!=i: continue
        if n not in lib: lib[n]=PROPS[n]().mesh(n,T)
        obs.append(obj(lib[n],col,(x,y,z),rot,s)); M=obs[-1].matrix_basis if hasattr(obs[-1],'matrix_basis') else None
        M=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(s,4)
        for f in getattr(PROPS[n],'fl',[]): q=M@Vector(f[:3]); fl.append([round(q.x,3),round(q.y,3),round(q.z,3),(f[3] if len(f)>3 else 1.)*s])
    return col,obs,gl,fl,wins

def lights(i,fl,wins):
    if i==5: return lampes_station()
    # regroupe les flammes proches en une seule lampe
    S=[]
    for f in fl:
        for s in S:
            if math.dist(s[0],f[:3])<1.7: s[1].append(f); break
        else: S.append([f[:3],[f]])
    for c,F in S:
        p=np.mean([f[:3] for f in F],0); e=sum(f[3]**1.3 for f in F); l=bpy.data.lights.new('bougies','POINT'); l.color=(1.,.50,.17); l.energy=13*min(e,22)**.85; l.shadow_soft_size=.12; o=bpy.data.objects.new('bougies',l); o.location=p+np.array([0,0,.12]); bpy.context.scene.collection.objects.link(o)
    d=Vector(R[i]['sun']); l=bpy.data.lights.new('lune','SUN'); l.energy=5.5; l.color=(.30,.50,1.); l.angle=.02; o=bpy.data.objects.new('lune',l); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
    for x,y,z,a,w,h in wins:
        l=bpy.data.lights.new('ciel','AREA'); l.shape='RECTANGLE'; l.size=w*2; l.size_y=h*.8; l.energy=16; l.color=(.28,.45,1.); n=Matrix.Rotation(math.radians(a),3,'Z')@Vector((0,1,0)); o=bpy.data.objects.new('ciel',l); o.location=Vector((x,y,z))+n*.15; o.rotation_euler=n.to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)

def bake_room(i):
    col,obs,gl,fl,wins=build_room(i,{}); lights(i,fl,wins); s=bpy.context.scene; bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.data=o.data.copy(); o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); ob=bpy.context.view_layer.objects.active; me=ob.data; me.name=ob.name=R[i]['n']
    tri=sum(len(p.vertices)-2 for p in me.polygons)
    me.uv_layers.new(name='lm'); me.uv_layers.active=me.uv_layers['lm']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=0,correct_aspect=False,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=1.6/SIZE,shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    print('uv',R[i]['n'],tri,flush=True)
    img=bpy.data.images.new('lm',SIZE,SIZE,float_buffer=True)
    for m in me.materials: n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; m.node_tree.nodes.active=n
    gl.hide_render=True; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.0025,.004,.009,1)
    s.render.engine='CYCLES'; s.cycles.samples=SPP; s.cycles.max_bounces=4; s.cycles.diffuse_bounces=4; s.cycles.sample_clamp_indirect=4; s.render.bake.margin=3; s.render.bake.use_pass_color=False; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4'))
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=3)
    a=np.empty(SIZE*SIZE*4,np.float32); img.pixels.foreach_get(a); np.save(f'{O}/lm_{i}.npy',a.reshape(SIZE,SIZE,4)[::-1,:,:3].astype(np.float16))
    for m in me.materials: m.node_tree.nodes.remove(m.node_tree.nodes.active)
    me.uv_layers.active=me.uv_layers['UVMap']; me.uv_layers['UVMap'].active_render=True
    export([ob,gl],f'{O}/piece_{i}.glb'); bpy.data.images.remove(img)
    x0,y0,x1,y1=R[i]['r']; json.dump(dict(nom=R[i]['n'],rect=[x0,y0,x1,y1],h=R[i]['h'],sun=R[i]['sun'],flammes=fl,fenetres=[[round(q,3) for q in w] for w in wins],col=[[round(q,3) for q in c] for c in COL[i]],tris=tri),open(f'{O}/piece_{i}.json','w')); print('fini',i,tri,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
if __name__=='__main__' and WHAT.isdigit(): bake_room(int(WHAT))
def assemble():
    """Un seul .blend : manoir meuble et eclaire, bibliotheque d'objets, personnages animes, blaster"""
    lib={}; allfl=[]; sc=bpy.context.scene
    for i in range(6):
        col,obs,gl,fl,wins=build_room(i,lib); n=set(bpy.data.objects); lights(i,fl,wins)
        L=bpy.data.collections.new('Lumieres_'+R[i]['n']); col.children.link(L)
        for o in list(bpy.data.objects):
            if o not in n:
                sc.collection.objects.unlink(o)
                if o.data.type!='SUN' or i==0: L.objects.link(o)
                else: bpy.data.objects.remove(o)
    B=bpy.data.collections.new('Bibliotheque_objets'); sc.collection.children.link(B); x=0
    for n in PROPS:
        if n not in lib: lib[n]=PROPS[n]().mesh(n,T)
        w=max(1.,lib[n].bound_box if False else max(abs(v.co.x) for v in lib[n].vertices)*2.2); x+=w/2; o=obj(lib[n],B,(x-40,-14,3 if n.startswith(('lustre','grand_lustre','torche','tableau')) else 0)); x+=w/2+.5; o.asset_mark()
    Pj=bpy.data.collections.new('Personnages'); sc.collection.children.link(Pj); A=bpy.data.collections.new('Blaster_et_equipement'); sc.collection.children.link(A)
    ch=sys.argv[4]
    for k,n in enumerate(['errant','creature','naufrage','comte']):
        with bpy.data.libraries.load(f'{ch}/{n}.blend') as (s,d): d.objects=s.objects; d.actions=s.actions if n in('errant','comte') else []
        for o in d.objects:
            Pj.objects.link(o)
            if o.type=='ARMATURE': o.location=(-6+k*2.2,-10,0); o.scale=(1.65,)*3 if n=='comte' else (1,)*3
        for a in d.actions: a.name=f'{n}_{a.name}'; a.use_fake_user=True
    with bpy.data.libraries.load(f'{O}/props.blend') as (s,d): d.objects=[o for o in s.objects if o!='sphere']
    for k,o in enumerate(d.objects): A.objects.link(o); o.location=(-6+k*1.2,-12,1.1 if 'porte' not in o.name else 0)
    c=bpy.data.cameras.new('camera'); co=bpy.data.objects.new('camera',c); co.location=(0,1,1.7); co.rotation_euler=(math.pi/2,0,0); c.lens=22; sc.collection.objects.link(co); sc.camera=co
    w=bpy.data.worlds.new('nuit'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.0025,.004,.009,1)
    bpy.data.orphans_purge(do_recursive=True); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{O}/manoir_complet.blend',compress=True)
    print('ASSEMBLE',len(bpy.data.objects),'objets',len(bpy.data.meshes),'maillages',len(bpy.data.actions),'animations',[i.name for i in bpy.data.images if not i.packed_file])
if __name__=='__main__' and WHAT=='assemble': assemble()

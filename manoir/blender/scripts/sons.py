"""Tous les sons sont synthetises ici. Usage : python sons.py <dossier>"""
import sys,subprocess,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve,sosfiltfilt
from multiprocessing import Pool
O=sys.argv[1]; S=44100
R=lambda s: np.random.default_rng(s)
T=lambda d: np.arange(int(d*S))/S
def bp(x,a,b,o=2): return sosfilt(butter(o,[a/(S/2),min(b/(S/2),.98)],'band',output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f/(S/2),output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f/(S/2),'high',output='sos'),x)
def env(t,a,d): return np.minimum(t/a,1)*np.exp(-np.maximum(t-a,0)/d)
def rev(x,d=1.6,w=.3,s=1): t=T(d); ir=R(s).normal(size=len(t))*np.exp(-t/d*5); ir=lp(ir,3800); ir/=np.sqrt((ir**2).sum()); y=fftconvolve(np.r_[x,np.zeros(len(t))],ir)[:len(x)+len(t)]; y[:len(x)]*=1; o=w*y; o[:len(x)]+=x*(1-w*.4); return o
def out(n,x,g=.9,loop=False,br='64k'):
    x=x-np.mean(x); x=x/np.abs(x).max()*g
    if not loop: k=int(.02*S); x[-k:]*=np.linspace(1,0,k)
    p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(S),'-ac','1','-i','-']+(['-c:a','libvorbis','-q:a','3',f'{O}/{n}.ogg'] if 0 else ['-b:a',br,f'{O}/{n}.mp3']),input=x.astype(np.float32).tobytes(),check=True)
def voix(d,f0,seed,rough=.5,form=((420,90,1.),(900,120,.6),(2300,200,.25)),fall=.25,breath=.35):
    r=R(seed); t=T(d); n=len(t); w=lambda f:np.interp(t,np.linspace(0,d,int(d*f)+3),r.normal(size=int(d*f)+3))
    f=f0*(1+.12*w(3)+.05*w(25))*(1-fall*t/d); ph=np.cumsum(f)/S; g=2*(ph%1)-1; g=g*(1+rough*np.sign(np.sin(np.pi*ph)))+rough*.6*(2*((ph*.5)%1)-1); g=g*(1+.5*rough*w(45)); x=g+breath*r.normal(size=n)*(1+.5*np.sin(2*np.pi*ph))
    y=sum(a*bp(x*(1+0*t),max(60,F*(1+.0)-b),F+b) for F,b,a in form); mv=np.clip(.5+.5*w(2.2),0,1); y=y*(1-mv*.6)+mv*.9*bp(x,500,1300)
    return np.tanh(y*3.2)*np.sin(np.pi*np.clip(t/d,0,1))**.55
def tir():
    t=T(.32); f=2600*np.exp(-t*17)+190; x=np.sin(2*np.pi*np.cumsum(f)/S+2.2*np.sin(2*np.pi*np.cumsum(f*1.51)/S)*np.exp(-t*16)); x=x*env(t,.0015,.065)+.5*bp(R(1).normal(size=len(t)),900,7000)*env(t,.0005,.012)+.8*np.sin(2*np.pi*np.cumsum(150*np.exp(-t*20)+45)/S)*env(t,.002,.06); out('tir',rev(np.tanh(x*1.5),.5,.22))
def impact(): t=T(.3); x=lp(R(2).normal(size=len(t)),900)*env(t,.001,.035)*3+np.sin(2*np.pi*np.cumsum(170*np.exp(-t*25)+60)/S)*env(t,.001,.05)+.25*bp(R(3).normal(size=len(t)),2500,6000)*env(t,.001,.03); out('impact',np.tanh(x*1.4))
def tete():
    t=T(.6); r=R(4); x=lp(r.normal(size=len(t)),700)*env(t,.001,.05)*3.5; 
    for k in range(9): a=int(r.uniform(.0,.22)*S); q=T(.05); x[a:a+len(q)]+=bp(r.normal(size=len(q)),700,3500)*env(q,.0005,.008)*r.uniform(.5,1.6)
    out('tete',np.tanh(x*1.5))
def recharge():
    x=np.zeros(int(.9*S)); r=R(5)
    for a,g,lo,hi in((0,1,1200,6000),(.10,.7,800,4000),(.62,1.2,900,6000)): q=T(.09); i=int(a*S); x[i:i+len(q)]+=g*(bp(r.normal(size=len(q)),lo,hi)*env(q,.0005,.010)+.4*np.sin(2*np.pi*310*q)*env(q,.0005,.02))
    t=T(.9); x+=.28*np.sin(2*np.pi*np.cumsum(260+900*np.clip((t-.12)/.5,0,1)**2)/S)*((t>.12)&(t<.62))*np.clip((t-.12)*9,0,1); out('recharge',x)
# ---- armes a feu : claquement, corps grave, echo de piece ----
def feu(n,d,grave,corps,cl,dure,rv,seed,g=.9):
    t=T(d); r=R(seed); x=np.sin(2*np.pi*np.cumsum(grave*np.exp(-t*22)+38)/S)*env(t,.0008,dure)*1.5+lp(r.normal(size=len(t)),corps)*env(t,.0004,dure*.55)*3.2+hp(r.normal(size=len(t)),1800)*env(t,.0002,.012)*cl
    out(n,rev(np.tanh(x*2.4),rv,.24,seed),g)
def tir_ak(): feu('tir_ak',.30,210,2400,1.5,.055,.55,101)
def tir_mitraillette(): feu('tir_mitraillette',.20,260,3400,1.3,.030,.32,102,.8)
def tir_revolver(): feu('tir_revolver',.45,170,1900,1.8,.085,.9,103)
def tir_pompe(): feu('tir_pompe',.60,130,1300,1.4,.13,1.1,104,.95)
def clac(x,a,g,lo,hi,s,f=420): q=T(.08); i=int(a*S); x[i:i+len(q)]+=g*(bp(R(s).normal(size=len(q)),lo,hi)*env(q,.0004,.011)+.35*np.sin(2*np.pi*f*q)*env(q,.0005,.016))
def pompe():
    x=np.zeros(int(.5*S)); q=T(.10)
    for a,s in((.02,110),(.21,111)): i=int(a*S); x[i:i+len(q)]+=.35*bp(R(s).normal(size=len(q)),900,3800)*np.sin(np.pi*q/.10)
    clac(x,.12,1.,700,4200,112,300); clac(x,.31,1.3,600,3600,113,240); out('pompe',x,.8)
def chargeur():
    x=np.zeros(int(1.2*S)); clac(x,.04,.8,1200,5000,114,520); q=T(.12); x[int(.45*S):int(.45*S)+len(q)]+=.25*bp(R(115).normal(size=len(q)),700,3000)*np.sin(np.pi*q/.12); clac(x,.58,1.2,700,3800,116,260); clac(x,.90,.8,1200,5200,117,480); clac(x,1.02,1.2,900,4600,118,380); out('chargeur',x,.85)
def vide(): t=T(.1); out('vide',bp(R(6).normal(size=len(t)),1500,5000)*env(t,.0005,.008),.6)
def grognes():
    for i,(d,f) in enumerate(((1.7,78),(2.1,62),(1.4,95),(1.9,70),(1.6,150))): out(f'grogne{i+1}',rev(voix(d,f,20+i,.55+.05*i),1.2,.18),.85)
def attaque(): out('attaque',rev(voix(.75,135,31,.8,((650,140,1.),(1250,180,.8),(2700,300,.5)),-.15,.6),.8,.15))
def morts():
    out('mort1',rev(voix(1.5,120,33,.7,((600,120,1.),(1050,150,.7),(2500,250,.3)),.55),1.3,.2)); out('mort2',rev(voix(1.2,165,34,.6,((560,120,1.),(1300,150,.7),(2600,250,.3)),.6),1.3,.2))
def porte():
    t=T(2.4); r=R(7); f=np.interp(t,np.linspace(0,2.4,9),r.uniform(16,48,9)); ph=np.cumsum(f)/S; k=(np.diff(np.floor(ph),prepend=0)>0)*r.uniform(.5,1,len(t)); x=sum(a*bp(k*30,F*.97,F*1.03) for F,a in((430,1),(790,.7),(1260,.5),(2150,.3)))*np.sin(np.pi*np.clip(t/2.,0,1))**.5
    q=T(.5); i=int(1.8*S); x=x/np.abs(x).max(); x[i:i+len(q)]+=1.3*lp(r.normal(size=len(q)),260)*env(q,.001,.07)*6; out('porte',rev(np.tanh(x),2.,.35))
def rugit(): a=voix(2.6,58,41,.9,((380,110,1.),(760,150,.9),(1900,300,.35)),.15,.7); b=voix(2.6,41,42,.9,((260,80,1.),(620,120,.7),(1500,300,.3)),.1,.5); out('boss_rugit',rev(np.tanh((a+b)*1.5),2.6,.4))
def frappe(): t=T(1.2); x=np.sin(2*np.pi*np.cumsum(120*np.exp(-t*9)+32)/S)*env(t,.002,.28)*1.5+lp(R(8).normal(size=len(t)),500)*env(t,.001,.14)*3+.4*bp(R(9).normal(size=len(t)),800,4000)*env(t,.001,.10); out('boss_frappe',rev(np.tanh(x*1.6),1.6,.25))
def boule(): t=T(1.1); x=bp(R(10).normal(size=len(t)),250,1800)*np.sin(np.pi*t/1.1)**.7*(1+.5*np.sin(2*np.pi*23*t))+.6*np.sin(2*np.pi*np.cumsum(90+260*t/1.1)/S)*np.sin(np.pi*t/1.1); out('boule',rev(x,1.,.2))
def explosion(): t=T(1.); x=lp(R(11).normal(size=len(t)),1400)*env(t,.002,.16)*2+np.sin(2*np.pi*np.cumsum(200*np.exp(-t*12)+40)/S)*env(t,.002,.2); out('explosion',rev(np.tanh(x*1.4),1.2,.2))
def blesse(): t=T(.45); x=lp(R(12).normal(size=len(t)),420)*env(t,.001,.07)*4+.6*np.sin(2*np.pi*np.cumsum(110*np.exp(-t*8)+50)/S)*env(t,.002,.12); out('blesse',np.tanh(x))
def pas():
    for i in range(2): t=T(.22); x=lp(R(50+i).normal(size=len(t)),330+90*i)*env(t,.002,.03)*4+.10*bp(R(60+i).normal(size=len(t)),1500,4000)*env(t,.004,.03); out(f'pas{i+1}',x,.7)
def cloche(f0,d,s): t=T(d); return sum(a*np.sin(2*np.pi*f0*h*t+s*i)*np.exp(-t*q) for i,(h,a,q) in enumerate(((.5,.7,.6),(1,1,.9),(1.19,.6,1.2),(1.5,.45,1.5),(2,.6,1.9),(2.51,.3,2.6),(3.01,.2,3.4),(4.1,.12,5))))
def vague(): x=cloche(130,4.,1.); y=np.r_[np.zeros(int(.0*S)),x]; out('vague',rev(np.tanh(y*.7),2.6,.4))
def accord(f,d,a,r): t=T(d); return sum(np.sin(2*np.pi*(f*(1+r.normal()*.003))*t+r.uniform(0,6)) + .4*np.sin(2*np.pi*f*2.003*t) for _ in range(3))*np.minimum(t/a,1)*np.minimum((d-t)/a,1)
def victoire():
    r=R(13); x=np.zeros(int(6*S)); 
    for i,ch in enumerate(((147,220,294),(175,262,349),(196,294,392),(220,277,330,440,554))): 
        for f in ch: q=accord(f,1.4 if i<3 else 2.6,.12,r); a=int(i*1.05*S); x[a:a+len(q)]+=q
    out('victoire',rev(lp(x,2400),2.5,.35))
def defaite():
    r=R(14); x=np.zeros(int(4.6*S))
    for i,ch in enumerate(((110,131,165),(104,123,156),(98,117,147),(73,87,110))):
        for f in ch: q=accord(f,1.3 if i<3 else 1.6,.15,r); a=int(i*.95*S); x[a:a+len(q)]+=q
    out('defaite',rev(lp(x,1500),2.5,.4))
def boucle(x,k): k=int(k*S); y=x[:-k].copy(); f=np.linspace(0,1,k); y[:k]=y[:k]*np.sqrt(f)+x[-k:]*np.sqrt(1-f); return y
def ambiance():
    d=36; t=T(d); r=R(15); w=lambda f:np.interp(t,np.linspace(0,d,int(d*f)+3),r.uniform(size=int(d*f)+3)); x=sum(a*np.sin(2*np.pi*f*t+2*w(.3)*3)*w(.25) for f,a in((36.7,1.),(55,.7),(55.6,.6),(77.8,.35),(110.4,.18),(116.5,.16)))
    v=r.normal(size=len(t)); wind=sum(bp(v,f*.93,f*1.07)*w(.4)**2*a for f,a in((260,6),(410,5),(620,3))); x=x*.5+wind*.28
    for k in range(9): a=r.uniform(1,d-5); q=cloche(r.choice([311,370,466,587]),3.,k)*.05*r.uniform(.4,1); i=int(a*S); x[i:i+len(q)]+=q
    out('ambiance',boucle(x,4),.8,True)
def perc(k,seed): t=T(.5); return np.sin(2*np.pi*np.cumsum(k*2.2*np.exp(-t*22)+k)/S)*env(t,.002,.13)+.5*lp(R(seed).normal(size=len(t)),900)*env(t,.001,.03)
def musique(n,bpm,bars,basse,pat,mel,seed,drive):
    b=60/bpm; d=bars*4*b; x=np.zeros(int((d+3)*S)); r=R(seed); K=perc(48,seed); H=perc(95,seed+1)
    def put(y,at,g): i=int(at*S); x[i:i+len(y)]+=y*g
    for m in range(bars):
        f=basse[m%len(basse)]
        for s in range(16):
            a=(m*4+s/4)*b; q=T(b/4*.95); sw=(2*((f*q)%1)-1)+(2*((f*1.007*q)%1)-1); put(np.tanh(lp(sw,260+500*(pat[s]=='X'))*drive)*env(q,.004,.09)*1.,a,.42 if pat[s]!='.' else .0)
            if s in(0,6,10): put(K,a,1.); 
            if s in(4,12): put(H,a,.55); put(bp(r.normal(size=int(.16*S)),700,5000)*env(T(.16)[:int(.16*S)],.001,.04),a,.35)
            if s%2==0: q=T(.05); put(hp(r.normal(size=len(q)),6000)*env(q,.0005,.012),a,.10)
        for f2 in mel[m%len(mel)]: t=T(4*b); y=sum(2*(((f2*(1+e))*t)%1)-1 for e in(-.006,.004,.009)); put(lp(y,900)*np.minimum(t/.4,1)*np.minimum((4*b-t)/.3,1),m*4*b,.075)
    x=rev(x,1.8,.18)[:int(d*S)+int(1.5*S)]; k=int(1.5*S); y=x[:int(d*S)].copy(); y[:k]+=x[int(d*S):int(d*S)+k]*np.linspace(1,0,k); out(n,np.tanh(y*.9),.8,True,'80k')
def combat(): musique('combat',112,8,(36.7,36.7,43.65,34.65),'X.xXx.X.x.X.xXx.',((147,220),(147,233),(175,262),(139,208)),70,2.)
def boss(): musique('boss',138,8,(32.7,32.7,38.9,34.65,32.7,32.7,46.2,49),'XxXxX.XxXxX.XxXX',((131,196,311),(131,208,311),(156,233,370),(139,208,330)),80,3.2)
def station():
    # bourdonnement de machines, souffle, bips lointains et tole qui travaille
    d=28; t=T(d); r=R(90); w=lambda f:np.interp(t,np.linspace(0,d,int(d*f)+3),r.uniform(size=int(d*f)+3)); x=sum(a*np.sin(2*np.pi*f*t+w(.2)*4) for f,a in((40,1.),(60,.8),(60.4,.7),(120.5,.25),(181,.10)))*(.7+.3*w(.4)); x=x*.5+bp(r.normal(size=len(t)),180,900)*.35*(.5+w(.3))
    for a in(3.1,3.35,11.6,11.85,12.1,19.4): q=T(.12); i=int(a*S); y=np.sin(2*np.pi*(1180 if a<15 else 880)*q)*env(q,.004,.05)*.10; x[i:i+len(q)]+=y
    for a in(7.2,15.8,22.3): q=T(2.6); i=int(a*S); f=r.uniform(70,130); y=sum(np.sin(2*np.pi*f*k*(1-.12*q)*q+k)/k**.8 for k in(1,2.3,3.7,5.1))*env(q,.25,.7)*.28*(1+.6*np.sin(q*31)); x[i:i+len(q)]+=y
    out('station',boucle(rev(x,1.2,.12)[:len(t)],3),.75,True)
def vitre():
    t=T(.5); x=np.sin(2*np.pi*np.cumsum(95*np.exp(-t*9)+60)/S)*env(t,.002,.10)*1.2+bp(R(91).normal(size=len(t)),900,2600)*env(t,.001,.03)*1.1+sum(np.sin(2*np.pi*f*t)*env(t,.001,.09)*.16 for f in(742,1310,2190)); out('vitre',rev(x,.7,.25),.85)
if __name__=='__main__':
    F=[globals()[n] for n in sys.argv[2:]] or [tir,tir_ak,tir_mitraillette,tir_revolver,tir_pompe,pompe,chargeur,impact,tete,recharge,vide,grognes,attaque,morts,porte,rugit,frappe,boule,explosion,blesse,pas,vague,victoire,defaite,ambiance,combat,boss,station,vitre]
    with Pool(4) as p: [q.get() for q in [p.apply_async(f) for f in F]]

"""Textures raccordables du manoir (couleur + normale). Usage : python textures.py <dossier>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from multiprocessing import Pool
O=sys.argv[1] if len(sys.argv)>1 else '.'; N=1024
Y,X=np.mgrid[0:N,0:N].astype(np.float32)/N
def fft(beta,seed,sx=1.,sy=1.):
    r=np.random.default_rng(seed); f=np.fft.fft2(r.normal(size=(N,N))); ky,kx=np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N,indexing='ij')
    k=np.hypot(kx*sx,ky*sy); k[0,0]=1; g=np.real(np.fft.ifft2(f/k**beta*(k<N*.4))); g-=g.mean(); g/=g.std(); return np.clip(g*.22+.5,0,1)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def save(n,c,h,s):
    c=np.clip(c,0,1); Image.fromarray((np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)*255).astype('uint8')).save(f'{O}/{n}.jpg',quality=86)
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; v=np.stack([-gx,gy,np.ones_like(h)],-1); v/=np.linalg.norm(v,axis=-1,keepdims=True)
    Image.fromarray(((v*.5+.5)*255).astype('uint8')).save(f'{O}/{n}_n.jpg',quality=86)
col=lambda r,g,b,m:np.array([r,g,b],np.float32)*m[...,None]
def grain(seed,along_y=True): return fft(1.25,seed,1.,9.) if along_y else fft(1.25,seed,9.,1.)
def parquet():
    # planches verticales decalees, 8 par tuile (2 m)
    g=grain(1); g2=fft(1.6,2); r=np.random.default_rng(3); i=(X*8).astype(int); off=r.random(8)[i]; yy=(Y*2+off)%2; j=yy.astype(int)
    t=r.uniform(.6,1.25,(8,2))[i,j]; hue=r.uniform(-.1,.1,(8,2))[i,j]; ex=np.minimum((X*8)%1,1-(X*8)%1)/8; ey=np.minimum(yy%1,1-yy%1)/2; e=np.minimum(ex,ey)
    gap=ss(.0008,.0032,e); m=t*(.35+1.1*g)*(.6+.8*g2)*(.12+.88*gap); wear=ss(.6,.8,fft(1.8,5))*.35
    c=np.stack([.20*m*(1+hue),.098*m,.045*m*(1-hue)],-1)*(1+wear[...,None]); save('parquet',c,g*.35+gap*.8+t*.1,2.2)
def boiserie():
    g=grain(11); g2=fft(1.7,12); m=(.35+1.15*g)*(.65+.7*g2); save('boiserie',col(.135,.062,.03,m),g*.5+g2*.3,2.)
def tapisserie():
    # damas : motif symetrique 4x4 par tuile (2 m)
    u=((X*4)%1-.5); v=((Y*2+.5*((X*4).astype(int)%2))%1-.5)*2; a=np.abs(u); 
    def pet(cx,cy,rx,ry,ro):
        dx=a-cx; dy=v-cy; c,s=np.cos(ro),np.sin(ro); return ((dx*c+dy*s)/rx)**2+((-dx*s+dy*c)/ry)**2-1
    d=np.minimum.reduce([pet(0,.1,.07,.26,0),pet(.13,.12,.05,.2,-.6),pet(.2,-.1,.045,.19,-1.1),pet(.1,-.32,.05,.2,.7),pet(.0,-.5,.045,.13,0),pet(.27,.32,.04,.15,.5),pet(.0,.55,.09,.09,0),pet(.36,.0,.03,.3,.12),pet(.33,-.55,.05,.14,-.7)])
    veins=np.minimum(1,np.abs(np.sin(d*7))*2.2); p=ss(.15,-.12,d); f=fft(.4,21); st=fft(1.9,22); wt=ss(.58,.85,st)
    m=(.75+.5*f)*(1-.6*wt)*(.6+.7*fft(1.8,23)); c=col(.17,.016,.02,m*(1-p))+col(.33,.12,.055,m*p*(.55+.45*veins)); c=c*(1-.4*wt[...,None])+col(.035,.028,.02,.4*wt); save('tapisserie',c,p*.5+f*.12,1.6)
def damier():
    i=((X*4).astype(int)+(Y*4).astype(int))%2; w=fft(1.7,31); v1=1-ss(0,.045,np.abs(fft(1.5,32)-.5)); v2=1-ss(0,.03,np.abs(fft(1.5,33)-.5)); e=np.minimum(np.minimum((X*4)%1,1-(X*4)%1),np.minimum((Y*4)%1,1-(Y*4)%1))/4; gap=ss(.0006,.0022,e)
    a=col(.42,.39,.34,.6+.7*w)*(1-.35*v1[...,None]); b=col(.022,.022,.026,.7+w)+col(.16,.15,.14,v2*.7); cr=1-ss(0,.006,np.abs(fft(1.35,36)-.5))*1.; cr*=ss(.55,.7,fft(1.9,37)); d=.55+.6*fft(1.6,34)
    c=np.where(i[...,None]==0,a,b)*(d*(.25+.75*gap)*(1-.7*cr))[...,None]; save('damier',c,gap*.7-cr*.4,1.4)
def pierre():
    r=np.random.default_rng(41); R=6; row=(Y*R).astype(int); off=(row%2)*.5; xx=(X*3+off)%3; k=xx.astype(int); fy=(Y*R)%1; fx=xx%1; wob=(fft(1.4,42)-.5)*.07
    e=np.minimum(np.minimum(fx,1-fx)/3,np.minimum(fy,1-fy)/R)+wob*.16; g=ss(.002,.010,e); t=r.uniform(.6,1.3,(R,3))[row,k]; n=fft(1.35,43); f=fft(.8,44); m=t*(.35+1.1*n)*(.75+.5*f)*(.2+.8*g)
    moss=ss(.6,.85,fft(1.8,45))[...,None]*.5; c=col(.16,.15,.145,m)*(1-moss)+col(.055,.075,.035,m)*moss; save('pierre',c,g*.9+n*.8+f*.15,3.)
def platre():
    n=fft(1.6,51); f=fft(.6,52); cr=(1-ss(0,.012,np.abs(fft(1.5,53)-.5)))*ss(.5,.65,fft(1.9,54)); save('platre',col(.24,.21,.175,(.5+.75*n)*(.85+.3*f)*(1-.55*cr)),n*.5+f*.1-cr*.3,1.5)
def tapis():
    f=fft(.2,61); n=fft(1.7,62); u=np.abs((X*4)%1-.5); v=np.abs((Y*4)%1-.5); d=u+v; p=(ss(.40,.42,d)-ss(.46,.48,d))+(1-ss(.10,.12,d))+(ss(.2,.21,d)-ss(.235,.245,d)); m=(.6+.8*f)*(.5+.8*n); save('tapis',col(.21,.012,.018,m*(1-p))+col(.36,.20,.06,m*p),f*.7+p*.2,2.)
def cloison():
    # panneaux de station : joints decales, rivets, coulures de rouille
    r=np.random.default_rng(71); cols=np.array([0,.34,.5,.84,1.]); k=np.searchsorted(cols,X,side='right')-1; k=np.clip(k,0,3); w=cols[k+1]-cols[k]; fx=(X-cols[k])/w
    nr=np.array([2,4,2,3])[k]; j=(Y*nr).astype(int); fy=(Y*nr)%1; ex=np.minimum(fx,1-fx)*w; ey=np.minimum(fy,1-fy)/nr; e=np.minimum(ex,ey); gap=ss(.0025,.006,e); bev=ss(.006,.016,e)
    t=r.uniform(.7,1.2,(4,4))[k,j]; rv=np.hypot(ex-.026,ey-.026); rv=1-ss(.004,.007,rv); f=fft(.5,72); n=fft(1.6,73); st=ss(.55,.8,fft(1.5,74,1.,6.))
    vent=((k==1)&(j%2==0)); la=ss(.25,.6,np.abs(np.sin(fy*np.pi*9)))*(ss(.18,.24,fx)-ss(.76,.82,fx))*vent; m=t*(.6+.5*n)*(.85+.3*f)*(.12+.88*gap)*(1-.75*la)*(1+.35*rv)
    ru=(st*ss(.45,.75,n))[...,None]*.75; c=col(.15,.165,.185,m)*(1-ru)+col(.13,.055,.022,m)*ru; save('cloison',c,gap*.9+bev*.5+rv*.8-la*.9+f*.08,2.6)
def pont():
    # plaques de pont antiderapantes
    ex=np.minimum((X*2)%1,1-(X*2)%1)/2; ey=np.minimum((Y*2)%1,1-(Y*2)%1)/2; e=np.minimum(ex,ey); gap=ss(.003,.007,e); u=(X*24)%1-.5; v=(Y*24)%1-.5; o=((X*24).astype(int)+(Y*24).astype(int))%2
    a=np.where(o==0,(u+v)*.707,(u-v)*.707); b=np.where(o==0,(u-v)*.707,(u+v)*.707); d=1-ss(.7,1.,(a/.36)**2+(b/.12)**2); d=d*ss(.028,.034,e); rv=1-ss(.005,.008,np.hypot(ex-.017,ey-.017))
    n=fft(1.7,82); f=fft(.6,83); sale=ss(.5,.8,fft(1.8,84)); m=(.55+.6*n)*(.8+.4*f)*(.1+.9*gap)*(1+.55*d)*(1-.55*sale); save('pont',col(.12,.128,.14,m)+col(.05,.02,.01,sale*m),gap*.8+d*.55+rv*.5+f*.1,2.2)
if __name__=='__main__':
    L=[globals()[n] for n in sys.argv[2:]] or [parquet,boiserie,tapisserie,damier,pierre,platre,tapis,cloison,pont]
    with Pool(4) as p: [q.get() for q in [p.apply_async(f) for f in L]]

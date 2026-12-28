import sys,numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter
O=Image.new('RGB',(1024,1024)); r=np.random.default_rng(3)
for i,n in enumerate(['comte','servante','majordome','jardinier']):
    im=Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').filter(ImageFilter.ModeFilter(9)).filter(ImageFilter.UnsharpMask(3,80)); a=np.asarray(im,np.float32)/255
    s=gaussian_filter(r.normal(size=(512,512)),(1,5)); s/=s.std(); c=gaussian_filter(r.normal(size=(512,512)),5); cr=np.clip(1-np.abs(c/c.std())*22,0,1); y,x=np.mgrid[-1:1:512j,-1:1:512j]; v=np.clip(1.25-.55*(x*x+y*y),0,1)
    a=(a*(1+.10*s[...,None])*v[...,None]*(1-.4*cr[...,None]))*[1.05,.96,.80]+[.03,.02,.008]; O.paste(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')),((i%2)*512,(i//2)*512))
O.save(sys.argv[2],quality=90)

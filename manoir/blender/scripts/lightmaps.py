"""Debruite et encode les lightmaps. Usage : python lightmaps.py <dossier in> <dossier out>"""
import sys, json, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter
I,O=sys.argv[1:3]; out=[]
for i in range(5):
    a=np.load(f'{I}/lm_{i}.npy').astype(np.float32); m=(a.sum(-1)>1e-6).astype(np.float32)
    a=np.stack([np.where(a[...,k]>3*np.maximum(median_filter(a[...,k],3),1e-4),median_filter(a[...,k],3),a[...,k]) for k in range(3)],-1)
    w=np.maximum(gaussian_filter(m,.8),1e-3)[...,None]; b=np.stack([gaussian_filter(a[...,k]*m,.8) for k in range(3)],-1)/w; b*=m[...,None]
    s=float(np.percentile(b[m>0],99.3)); d=(np.random.default_rng(1).random(b.shape)-.5)/255
    Image.fromarray((np.clip((np.clip(b/s,0,1))**(1/2.2)+d,0,1)*255).round().astype('uint8')).save(f'{O}/lumiere_{i}.webp',quality=88,method=5)
    j=json.load(open(f'{I}/piece_{i}.json')); j['lm']=round(s,4); j['amb']=[round(float(q),4) for q in b[m>0].mean(0)]; out.append(j); print(i,j['nom'],s,j['amb'],j['tris'])
json.dump(out,open(f'{O}/manoir.json','w'),separators=(',',':'))

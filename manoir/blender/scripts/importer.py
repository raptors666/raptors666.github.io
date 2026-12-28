"""Adapte un zombie .glb externe (avec squelette) au squelette et aux animations du jeu.
Usage : python importer.py <source.glb> <errant|creature> <majordome.blend> <dossier de sortie> [nb triangles]"""
import bpy,sys,json,struct,io,numpy as np
from mathutils import Vector
SRC,NOM,BASE,OUT=sys.argv[1:5]; MAXT=int(sys.argv[5]) if len(sys.argv)>5 else 7000
b=open(SRC,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    z=np.dtype(t).itemsize; return np.ndarray((a['count'],c),t,B,v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride') or z*c,z)).copy()
zup=lambda p: np.stack([p[...,0],-p[...,2],p[...,1]],-1).astype(float)
s=j['skins'][0]; ibm=acc(s['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); noms=[j['nodes'][k]['name'] for k in s['joints']]
T={k:zup(np.linalg.inv(M)[:3,3]) for k,M in zip(noms,ibm)}
def psx(k):
    k=k.rsplit('_',1)[0]; S='L' if k.startswith('Left') else 'R'
    for a,c in(('Shoulder','chest'),('UpperArm','upperarm'+S),('LowerArm','forearm'+S),('Hand','hand'+S),('UpperLeg','thigh'+S),('LowerLeg','shin'+S),('Foot','foot'+S),('Toes','foot'+S)):
        if k[:4] in('Left','Righ') and k.endswith(a): return c
    return {'Spine':'spine','Chest':'chest','UpperChest':'chest','Neck':'neck','Head':'head'}.get(k,'hips')
def crea(k):
    if k.startswith('GLTF') or k=='Bone_61': return 'hips'
    q=k.rsplit('_',1)[0]; S='R' if q.endswith('.R') else 'L'; i=int(q.split('.')[1])
    if '.001.' in q[8:]: return {8:'hand',7:'forearm',30:'foot',29:'shin'}[i]+S
    if '.L' not in q and '.R' not in q: return {2:'spine',1:'chest',3:'neck'}.get(i,'head')
    return {6:'chest',7:'upperarm'+S,8:'forearm'+S,28:'hips',29:'thigh'+S,30:'shin'+S,31:'foot'+S,32:'foot'+S}.get(i,'hand'+S)
carte=psx if NOM=='errant' else crea
P=dict(errant=dict(hips='Hips_01',spine='Spine_02',chest='Chest_03',neck='Neck_05',head='Head_06'),creature=dict(hips='Bone.029.L_54',spine='Bone.002_50',chest='Bone.001_49',neck='Bone.003_4',head='Bone.004_3'))[NOM]
D={k:T[v] for k,v in P.items()}
for S,W in(('L','Left'),('R','Right')):
    f=(lambda a: next(v for k,v in T.items() if k.startswith(a)))
    if NOM=='errant': e=[f(W+x) for x in('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','Toes')]; main=e[2]+(e[2]-e[1])/np.linalg.norm(e[2]-e[1])*.15
    else: e=[f(f'Bone.{x}.{S}_') for x in('007','008','009','029','030','031','032')]; main=f(f'Bone.019.{S}_')
    for k,p in zip(('upperarm','forearm','hand','thigh','shin','foot'),e): D[k+S]=p
    D['+hand'+S]=main; D['+foot'+S]=e[6]
if NOM=='creature': D['hips'][0]=0
pr=[p for m in j['meshes'] for p in m['primitives']][0]; A=pr['attributes']; X=zup(acc(A['POSITION'])); UV=acc(A['TEXCOORD_0']); JO=acc(A['JOINTS_0']); W=acc(A['WEIGHTS_0']).astype(float); W/=W.sum(1,keepdims=True); I=acc(pr['indices']).reshape(-1,3); haut=X[:,2].max(); D['+head']=np.array([0,D['head'][1],haut])
# --- squelette du jeu
bpy.ops.wm.open_mainfile(filepath=BASE); ao=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for o in list(bpy.data.objects):
    if o is not ao: bpy.data.objects.remove(o)
suite=dict(hips='spine',spine='chest',chest='neck',neck='head'); R={}
for S in 'LR': suite.update({'upperarm'+S:'forearm'+S,'forearm'+S:'hand'+S,'thigh'+S:'shin'+S,'shin'+S:'foot'+S})
bones={x.name:x for x in ao.data.bones}; ech=1.8/haut
for k,x in bones.items():
    a=np.array(D[k]); c=np.array(D[suite[k]] if k in suite else D['+'+k]); h=np.array(x.head_local); t=np.array(x.tail_local)
    u=c-a; w=t-h; lu,lw=np.linalg.norm(u),np.linalg.norm(w); tronc=k in('hips','spine','chest','neck','head')
    if tronc: M=np.diag([ech,ech,lw/lu if k!='head' else ech])
    else:
        q=np.array(Vector(u).rotation_difference(Vector(w)).to_matrix()); d=u/lu; M=q@(ech*np.eye(3)+((lw/lu if k[:4] not in('hand','foot') else ech)-ech)*np.outer(d,d))
    R[k]=(M,h,a)
idx=[carte(k) for k in noms]; G=list(bones); w=np.zeros((len(X),len(G)))
for c in range(4): np.add.at(w,(np.arange(len(X)),np.array([G.index(k) for k in idx])[JO[:,c]]),W[:,c])
Y=sum(w[:,[i]]*((X-R[k][2])@R[k][0].T+R[k][1]) for i,k in enumerate(G))
Y[:,2]-=np.percentile(Y[:,2],.2)
# --- maillage : sommets soudes, UV par coin
_,ui,inv=np.unique((X*2e4).round().astype(int),axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); F=inv[I]; ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F=F[ok]; I=I[ok]
me=bpy.data.meshes.new(NOM); me.from_pydata(Y[ui].tolist(),[],F.tolist()); l=me.uv_layers.new(name='UVMap'); uv=UV[I.reshape(-1)].copy(); uv[:,1]=1-uv[:,1]; l.data.foreach_set('uv',uv.astype('f4').reshape(-1)); me.validate(); me.shade_smooth()
o=bpy.data.objects.new(NOM,me); bpy.context.scene.collection.objects.link(o)
for i,k in enumerate(G):
    g=o.vertex_groups.new(name=k)
    for q in np.nonzero(w[ui,i]>.01)[0]: g.add([int(q)],float(w[ui[q],i]),'REPLACE')
bpy.context.view_layer.objects.active=o; o.select_set(True)
if len(F)>MAXT: m=o.modifiers.new('d','DECIMATE'); m.ratio=MAXT/len(F); bpy.ops.object.modifier_apply(modifier='d')
o.parent=ao; o.modifiers.new('arm','ARMATURE').object=ao
# --- textures
from PIL import Image
mt=j['materials'][pr['material']]; mat=bpy.data.materials.new(NOM); mat.use_nodes=True; nt=mat.node_tree; bs=nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value=.8; me.materials.append(mat)
def img(t,suf,cs):
    v=j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; q=v.get('byteOffset',0); im=Image.open(io.BytesIO(B[q:q+v['byteLength']])).convert('RGB'); print(suf,im.size,np.array(im).mean((0,1)).round())
    f=f'{OUT}/{NOM}_{suf}.jpg'
    if suf=='couleur' and NOM=='creature': im=im.point(lambda v: int(255*(v/255)**.72))   # tres sombre a l'origine
    im.resize((1024,1024),Image.LANCZOS).save(f,quality=88); x=nt.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(f); x.image.colorspace_settings.name=cs; x.image.pack(); return x
nt.links.new(img(mt['pbrMetallicRoughness']['baseColorTexture'],'couleur','sRGB').outputs[0],bs.inputs['Base Color'])
if 'normalTexture' in mt: nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(img(mt['normalTexture'],'normal','Non-Color').outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],bs.inputs['Normal'])
ao.name=NOM+'_squelette'; print('OK',NOM,len(me.polygons),'triangles, hauteur',Y[:,2].max().round(2)); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{NOM}.blend')

"""Independent check of the actual packed 128-layer data, not of rig proxies."""
import gzip, hashlib, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import label
ROOT=Path(__file__).resolve().parents[4]
LAB=ROOT/'public/s-pixel-lab'
BASE=LAB/'reference-v4-gait-ik2/assets/voxels'
LAB=LAB/'dot003/joint-gallop'
def read(p):return json.loads(p.read_text())
idx=read(LAB/'poses/index.json');man=read(LAB/'assets/manifest.json');old=read(BASE/'index.json')
shape=idx['shape'];assert shape==old['shape']==[128,60,283] and idx['order']==['y','z','x']
assert idx['palette']==old['palette']==man['palette']
assert idx['referenceSHA256']==old['referenceSHA256']
assert len(idx['poses'])==len(man['poses'])==25
assert (BASE/'idle.u8.gz').read_bytes()==(LAB/'poses/idle.u8.gz').read_bytes()
out=[]
for r,m in zip(idx['poses'],man['poses']):
 assert r['name']==m['name'] and r['feet']==m['feet']
 data=gzip.decompress((LAB/'poses'/r['file']).read_bytes())
 assert hashlib.sha256(data).hexdigest()==r['sha256']
 raw=np.frombuffer(data,np.uint8).reshape(shape)
 im=Image.open(LAB/'assets/stack-128'/(r['name']+'.png'))
 assert im.mode=='P'
 rgb=np.array(im)
 atlas=np.zeros(shape,np.uint8)
 assert len(m['stacks']['128'])==128
 for j,(x,z,w,h,u,v) in enumerate(m['stacks']['128']):
  atlas[j,z:z+h,x:x+w]=rgb[v:v+h,u:u+w]
 assert np.array_equal(atlas,raw),r['name']
 ys=np.flatnonzero(np.any(raw>0,axis=(1,2)))
 _,counts=np.unique(label(raw>0,np.ones((3,3,3),bool))[0],return_counts=True)
 occ=int(np.count_nonzero(raw))
 sizes=sorted((int(i) for i in counts if i<=occ),reverse=True)
 assert sizes[0]<=occ and ys.size
 out.append({'pose':r['name'],'lowestOccupiedLayer':int(ys[0]),'occupiedVoxels':occ,
   'largestDetached26':sizes[1] if len(sizes)>1 else 0,'atlasRebuildByteIdentical':True})
d={'mode':'Source gzip hashes -> manifest -> actual indexed PNG -> reconstructed 128-layer voxel equality.',
 'groundNote':'Voxel storage and renderer start at y=0; lowest occupied layer is rasterized occupancy, not force/contact or an unclipped IK penetration measurement; for rig toe planting see validation.json.',
 'sourceReferenceSHA256':idx['referenceSHA256'],'samePalette':True,'idleCompressedByteIdentical':True,
 'runningPoses':24,'poses':out}
(LAB/'voxel-audit.json').write_text(json.dumps(d,indent=2)+'\n')
print('decoded atlas bytes equal all 25; largest detached component excluding main',max(r['largestDetached26'] for r in out))

"""Local, static-only anatomical section edits on saved R1 indexed voxels.

Patch interpolation is a 2D depth-field calculation, written directly into
the 128-layer array. No render mesh is an input or a modelling intermediate.
The unchanged v4.1 pixel surface extractor consumes the resulting array.
"""
import copy, gzip, hashlib, json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage
from scipy.spatial import Delaunay

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'scripts/s-pixel'))
import bake as rig
LAB=ROOT/'public/s-pixel-lab'; SRC=LAB/'reference-v1'; DEST=LAB/'reference-v2'
SPEC=json.loads(Path(__file__).with_name('anatomy.json').read_text())
META=json.loads((SRC/'assets/voxels/index.json').read_text())
Y,Z,X=np.meshgrid(502-(np.arange(128,dtype=np.float32)+.5)*3.625,
 -90+(np.arange(60,dtype=np.float32)+.5)*3,-35+(np.arange(283,dtype=np.float32)+.5)*3,indexing='ij')
MAPS,FEET=rig.rig(-1)
def sha(b):return hashlib.sha256(b).hexdigest()
def local(name):
 m,d=MAPS[name];a=np.linalg.inv(m)
 return a[0,0]*(X-d[0])+a[0,1]*(Y-d[1]),a[1,0]*(X-d[0])+a[1,1]*(Y-d[1])
def polygon(x,y,points):
 inside=np.zeros(x.shape,bool)
 for (a,b,*_),(c,d,*__) in zip(points,points[1:]+points[:1]):
  if b!=d:inside^=((y>b)!=(y>d))&(x<(c-a)*(y-b)/(d-b)+a)
 return inside
def difference(a,b):
 return dict(added=int(((a==0)&(b>0)).sum()),removed=int(((a>0)&(b==0)).sum()),
  repainted=int(((a>0)&(b>0)&(a!=b)).sum()),unchanged=int(((a>0)&(a==b)).sum()))

def revise(source,labels):
 out=source.copy();regions=np.zeros(source.shape,np.uint8);ops=[]
 # Freeze both occupied cells and a one-cell collar, including the whole
 # lower support area. There is no head/crest/tail generation code in R2.
 protected=ndimage.binary_dilation(np.isin(labels,[1,3,10,11,12,13]),iterations=1)|(Y>=430)
 def record(name,before):ops.append({'region':name,**difference(before,out)})
 def write(mask,ink,region):
  mask&=~protected
  out[mask]=ink if np.isscalar(ink) else np.broadcast_to(ink,out.shape)[mask]
  regions[mask]=region
 before=out.copy()
 clear=np.isin(labels,[7,8,9])|((labels==2)&((X<=446)|(X>=465)))
 # The original lower shafts, hocks, feet and every joint endpoint remain.
 # Only proximal chains and their transition into the upper shaft are reset.
 upper=np.zeros(source.shape,bool)
 for side in ['near','far']:
  for family in ['F','H']:
   for j in range(3):
    x,y=local(side+family+str(j));a,b=rig.BONES[family][j:j+2];dx,dy=b-a
    t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)
    d=((x-a[0])*dy-(y-a[1])*dx)/np.hypot(dx,dy)
    upper|=(t>=-.15)&(t<=(.36 if j==2 else 1.15))&(np.abs(d)<(37 if j==0 else 22))
 clear|=np.isin(labels,[4,5,6])&upper
 write(clear,0,1);record('remove-only-targeted-R1-body-and-proximal-sections',before)
 before=out.copy()
 for name,region in [('thorax',2),('pelvis',6)]:
  p=SPEC[name];top=np.interp(X,p['x'],p['top']);bottom=np.interp(X,p['x'],p['bottom'])
  width=np.interp(X,p['x'],p['width']);v=(Y-(top+bottom)/2)/((bottom-top)/2);q=np.abs(Z)/width
  mask=(X>=p['x'][0])&(X<=p['x'][-1])&(np.abs(v)**p['verticalExponent']+q**p['depthExponent']<=1)
  ink=np.full(out.shape,3,np.uint8);ink[v>.4]=2;ink[(v>.25)&(q>.55)]=4
  ink[v<-.65]=8;ink[(v<-.82)&(q<.55)]=9
  write(mask,ink,region)
 record('deeper-thoracic-vault-and-pelvic-root-sections',before)
 before=out.copy()
 for side,sign in [('far',-1),('near',1)]:
  for family in ['F','H']:
   p=SPEC['limbs'][family]
   for j,section in enumerate(p['segments']):
    x,y=local(side+family+str(j));a,b=rig.BONES[family][j:j+2];dx,dy=b-a
    t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)
    d=((x-a[0])*dy-(y-a[1])*dx)/np.hypot(dx,dy)
    front=np.interp(t,SPEC['limbs']['stations'],section['front'])
    back=np.interp(t,SPEC['limbs']['stations'],section['back'])
    width=np.interp(t,SPEC['limbs']['stations'],section['depth'])
    zc=sign*np.interp(t,[0,1],p['centers'][j:j+2]);v=d/np.where(d<0,front,back);w=(Z-zc)/width
    mask=(t>=-.04)&(t<=(.36 if j==2 else 1.04))&(np.abs(v)**2.15+np.abs(w)**2.05<=1)
    ink=np.full(out.shape,3,np.uint8);ink[v>.42]=2;ink[(v<-.4)&(w*sign>-.5)]=4
    ink[(v<-.5)&(w*sign>.3)]=5
    if family=='F' and j==0:
     ink[(v<.45)&(t<.9)]=8;ink[(v<-.4)&(t<.7)]=9
    if family=='F' and j==1:
     ink[(v<.45)&(t<.65)]=8
    if family=='H' and j==0:
     ink[(w*sign>-.05)&(t<.82)&(v<.94)]=8
     ink[(w*sign>.25)&(t<.5)&(v<-.2)]=9
    write(mask,ink,5 if family=='F' else 7)
 record('fixed-joint-humerus-elbow-femur-knee-and-upper-shaft-sections',before)
 # Each patch has authored depths on the complete perimeter and inside it.
 # Interpolate only the 2D scalar depth field; no 3D vertices/faces are saved.
 for p in SPEC['patches']:
  before=out.copy();points=np.array(p['boundary']+p['ridges'],float)
  field=Delaunay(points[:,:2]);simplices=field.simplices
  grad=np.stack([np.linalg.solve(np.c_[points[s,:2],np.ones(3)],points[s,2]) for s in simplices])
  for side,sign in [('far',-1),('near',1)]:
   frame=p['frame'] if p['frame']=='barrel' else side+p['frame']
   x,y=local(frame)
   # Affine frame coordinates are constant along z. Evaluate once per xy cell.
   xy=np.stack((x[:,0,:],y[:,0,:]),axis=-1);ids=field.find_simplex(xy)
   abc=grad[np.maximum(ids,0)];outer=(abc[...,0]*xy[...,0]+abc[...,1]*xy[...,1]+abc[...,2])[:,None,:]
   inside=polygon(x,y,p['boundary'])&(ids[:,None,:]>=0)
   mask=inside&(Z*sign>=p['inner'])&(Z*sign<=outer)
   # Surface ink is confined to the actual sloping outer cap. Embedded roots
   # remain dark tissue, so facing the torso does not expose a solid white slab.
   joint=p.get('material')=='joint'
   shade=np.clip(np.rint(p['tone']-1.6*abc[...,1]-.9*abc[...,0]),2 if joint else p.get('minInk',7),5 if joint else 10).astype(np.uint8)[:,None,:]
   ink=np.where(Z*sign>=outer-5.2,shade,3).astype(np.uint8)
   write(mask,ink,p['region'])
  record(p['name'],before)
 assert np.array_equal(out[protected],source[protected])
 return out,regions,protected,ops

def main():
 ref=ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png'
 assert sha(ref.read_bytes())==SPEC['referenceSHA256']
 raw=gzip.decompress((SRC/'assets/voxels/idle.u8.gz').read_bytes());assert sha(raw)==META['poses'][0]['sha256']
 source=np.frombuffer(raw,np.uint8).reshape(META['shape'])
 labeldata=gzip.decompress((SRC/'evidence/anatomical-regions.u8.gz').read_bytes());labels=np.frombuffer(labeldata,np.uint8).reshape(source.shape)
 out,regions,protected,ops=revise(source,labels);data=out.tobytes()
 assets=DEST/'assets/voxels';e=DEST/'evidence';assets.mkdir(parents=True,exist_ok=True);e.mkdir(parents=True,exist_ok=True)
 (assets/'idle.u8.gz').write_bytes(gzip.compress(data,mtime=0))
 meta=copy.deepcopy(META)
 meta.update(revision='reference-v2-local-static-sections',parentSource='reference-v1/assets/voxels',
  parentIndexSHA256=sha((SRC/'assets/voxels/index.json').read_bytes()),anatomySHA256=sha(Path(__file__).with_name('anatomy.json').read_bytes()),
  parentRegionSHA256=sha(labeldata),shapeInput='saved R1 idle cells; localized editable depth fields and proximal sections',
  scope='static-only; no running poses or race integration',frames=0)
 meta['poses']=[{**META['poses'][0],'parentSHA256':sha(raw),'sha256':sha(data),'occupied':int((out>0).sum())}]
 (assets/'index.json').write_text(json.dumps(meta,indent=2)+'\n')
 for name,array in [('edit-regions',regions),('protected-mask',protected.astype(np.uint8))]:
  (e/(name+'.u8.gz')).write_bytes(gzip.compress(array.tobytes(),mtime=0))
 cc,n=ndimage.label(out>0,np.ones((3,3,3)));sizes=np.bincount(cc.ravel())[1:]
 diff={'pose':'idle','before':int((source>0).sum()),'after':int((out>0).sum()),**difference(source,out),
  'components':sorted(sizes.tolist(),reverse=True),'protectedDifference':int((out[protected]!=source[protected]).sum()),'operations':ops}
 (e/'cell-diff.json').write_text(json.dumps(diff,indent=2)+'\n');print(json.dumps({k:v for k,v in diff.items() if k!='operations'}),flush=True)
if __name__=='__main__':main()

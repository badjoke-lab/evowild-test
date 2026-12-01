"""R4: edit saved R3 cells through authored rounded sections and shallow rebates.

All coordinates are canonical side-sheet pixels; z is the native 3-unit grid.
No mesh, raster recolouring, running poses or new rendering method is involved.
"""
import copy, gzip, hashlib, json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage
from scipy.interpolate import PchipInterpolator

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'scripts/s-pixel'))
import bake as rig
LAB=ROOT/'public/s-pixel-lab';SRC=LAB/'reference-v3';DEST=LAB/'reference-v4'
SPEC=json.loads(Path(__file__).with_name('anatomy.json').read_text())
META=json.loads((SRC/'assets/voxels/index.json').read_text())
Y,Z,X=np.meshgrid(502-(np.arange(128,dtype=np.float32)+.5)*3.625,
 -90+(np.arange(60,dtype=np.float32)+.5)*3,-35+(np.arange(283,dtype=np.float32)+.5)*3,indexing='ij')
MAPS,FEET=rig.rig(-1)
def sha(b):return hashlib.sha256(b).hexdigest()
def local(name):
 m,d=MAPS[name];a=np.linalg.inv(m)
 return a[0,0]*(X[:,0,:]-d[0])+a[0,1]*(Y[:,0,:]-d[1]),a[1,0]*(X[:,0,:]-d[0])+a[1,1]*(Y[:,0,:]-d[1])
def difference(a,b):
 return dict(added=int(((a==0)&(b>0)).sum()),removed=int(((a>0)&(b==0)).sum()),
  repainted=int(((a>0)&(b>0)&(a!=b)).sum()),unchanged=int(((a>0)&(a==b)).sum()))

def revise(source,protected):
 out=source.copy();regions=np.zeros(source.shape,np.uint8);ops=[]
 def surface(sign):return np.max(np.where((out>0)&(Z*sign>0),Z*sign,0),axis=1)
 def write(mask,ink,region):
  mask=mask&~protected
  out[mask]=ink if np.isscalar(ink) else np.broadcast_to(ink,out.shape)[mask]
  regions[mask]=region
 def cap(inside,depth,sign,ink,region,inner=12,shell=5.5):
  # Replace only the external lamina. Preserve all internal R3 material and
  # opposite-side cells. Connected roots extend into the old thoracic core.
  domain=inside[:,None,:]&(Z*sign>=inner)
  write(domain&(Z*sign>depth[:,None,:]),0,region)
  add=domain&(Z*sign<=depth[:,None,:])&(out==0)
  write(add,3,region)
  write(domain&(Z*sign<=depth[:,None,:])&(Z*sign>=depth[:,None,:]-shell),ink[:,None,:],region)
 for p in SPEC['lofts']:
  before=out.copy();rows=np.array(p['rows'],float)
  for side,sign in [('far',-1),('near',1)]:
   x,y=local(p['frame'] if p['frame']=='barrel' else side+p['frame'])
   # Rows: y, left x, crown x, right x, left z, crown z, right z.
   # PCHIP follows explicit anatomical stations without overshoot.
   vals=PchipInterpolator(rows[:,0],rows[:,1:],axis=0)(np.clip(y,rows[0,0],rows[-1,0]))
   left,mid,right,zl,zm,zr=[vals[...,i] for i in range(6)]
   u=np.clip(np.where(x<mid,(x-mid)/(mid-left),(x-mid)/(right-mid)),-1,1)
   edge=np.where(u<0,zl,zr)
   target=edge+(zm-edge)*np.cos(u*np.pi/2)**p.get('roundness',1.1)
   feather=np.minimum.reduce([x-left,right-x,y-rows[0,0],rows[-1,0]-y])
   inside=feather>0
   blend=np.clip(feather/p.get('feather',7),0,1)
   blend=blend*blend*(3-2*blend)
   old=surface(sign);depth=old+(target-old)*blend
   # Only the outer cap receives slope-linked ivory/slate; no volume-wide
   # colour mask. The same geometric design is used on both sides.
   gy,gx=np.gradient(target,-3.625,3)
   ink=np.clip(np.rint(p.get('tone',8.8)+1.1*gy+.65*gx),p.get('minInk',7),p.get('maxInk',10)).astype(np.uint8)
   cap(inside,depth,sign,ink,p['region'],p.get('inner',12),p.get('shell',5.5))
  ops.append({'name':p['name'],'kind':'rounded-section-loft',**difference(before,out)})
 for p in SPEC['grooves']:
  before=out.copy()
  for side,sign in [('far',-1),('near',1)]:
   x,y=local(p['frame'] if p['frame']=='barrel' else side+p['frame'])
   distance=np.full(x.shape,np.inf);along=np.zeros(x.shape)
   pts=np.array(p['points'],float);lengths=np.linalg.norm(np.diff(pts,axis=0),axis=1);total=sum(lengths);start=0
   for a,b,length in zip(pts,pts[1:],lengths):
    dx,dy=b-a;t=np.clip(((x-a[0])*dx+(y-a[1])*dy)/length**2,0,1)
    d=np.hypot(x-(a[0]+t*dx),y-(a[1]+t*dy));closer=d<distance
    along=np.where(closer,start+t*length,along);distance=np.minimum(distance,d);start+=length
   taper=np.clip(np.minimum(along,total-along)/p.get('endFade',6),0,1)
   cut=p['depth']*np.maximum(0,1-distance/p['width'])**.65*taper
   old=surface(sign);depth=np.maximum(p.get('floor',17),old-cut)
   inside=(distance<p['width'])&(cut>.6)&(old>p.get('floor',17)+1)
   # Ink is applied only where a cell has actually been removed, never as a
   # line on an unmodified surface. The new exposed rebate is shallow.
   removed=inside[:,None,:]&(Z*sign>depth[:,None,:])&(out>0)&~protected
   changed=removed.any(axis=1)
   write(removed,0,p['region'])
   write(changed[:,None,:]&(out>0)&(Z*sign>=depth[:,None,:]-3.1),p.get('ink',7),p['region'])
  ops.append({'name':p['name'],'kind':'shallow-cell-rebate',**difference(before,out)})
 assert np.array_equal(out[protected],source[protected])
 return out,regions,protected,ops

def protection(shape):
 original=np.frombuffer(gzip.decompress((SRC/'evidence/protected-mask.u8.gz').read_bytes()),np.uint8).reshape(shape)>0
 regions=np.frombuffer(gzip.decompress((SRC/'evidence/edit-regions.u8.gz').read_bytes()),np.uint8).reshape(shape)
 # Preserve the R3 forelimb work and the complete taper below the upper thigh.
 return original|np.isin(regions,[3,7])|(Y>=315)

def main():
 ref=ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png'
 assert sha(ref.read_bytes())==SPEC['referenceSHA256']
 raw=gzip.decompress((SRC/'assets/voxels/idle.u8.gz').read_bytes());assert sha(raw)==META['poses'][0]['sha256']
 source=np.frombuffer(raw,np.uint8).reshape(META['shape'])
 maskdata=gzip.decompress((SRC/'evidence/protected-mask.u8.gz').read_bytes())
 protected=protection(source.shape)
 out,regions,protected,ops=revise(source,protected);data=out.tobytes()
 assets=DEST/'assets/voxels';e=DEST/'evidence';assets.mkdir(parents=True,exist_ok=True);e.mkdir(parents=True,exist_ok=True)
 (assets/'idle.u8.gz').write_bytes(gzip.compress(data,mtime=0))
 meta=copy.deepcopy(META);meta.pop('parentRegionSHA256',None)
 meta.update(revision='reference-v4-static-shoulder-chest-pelvis',parentSource='reference-v3/assets/voxels',
  parentIndexSHA256=sha((SRC/'assets/voxels/index.json').read_bytes()),anatomySHA256=sha(Path(__file__).with_name('anatomy.json').read_bytes()),
  protectedMaskSHA256=sha(protected.astype(np.uint8).tobytes()),
  parentProtectedMaskSHA256=sha(maskdata),parentEditRegionsSHA256=sha(gzip.decompress((SRC/'evidence/edit-regions.u8.gz').read_bytes())),shapeInput='saved R3 idle cells; shoulder ramps, recessed and tensioned thoracic planes, iliac/femoral root facets',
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

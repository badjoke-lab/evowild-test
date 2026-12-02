"""Replay the authored R3/R4 depth sections in posed local frames.

Material gradients are expressed in the static frame, preventing a rotating
scapula/femur from changing its authored light/dark faces with gait phase.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from r2_sections import ROOT,rig,X,Y,Z,difference
REST,_=rig.rig(-1)
def local(maps,name):
 m,d=maps[name];a=np.linalg.inv(m)
 return a[0,0]*(X[:,0,:]-d[0])+a[0,1]*(Y[:,0,:]-d[1]),a[1,0]*(X[:,0,:]-d[0])+a[1,1]*(Y[:,0,:]-d[1])

def revise(source,protected,spec,frame,revision):
 maps,_=rig.rig(frame)
 out=source.copy();regions=np.zeros(source.shape,np.uint8);ops=[]
 def surface(sign):return np.max(np.where((out>0)&(Z*sign>0),Z*sign,0),axis=1)
 def write(mask,ink,region):
  mask=mask&~active_protected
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
 for p in spec['lofts']:
  before=out.copy();rows=np.array(p['rows'],float)
  for side,sign in [('far',-1),('near',1)]:
   name=p['frame'] if p['frame']=='barrel' else side+p['frame']
   x,y=local(maps,name)
   active_protected=protected
   if revision==4:
    rm,rd=REST[name];resty=rm[1,0]*x+rm[1,1]*y+rd[1]
    active_protected=protected|(resty[:,None,:]>=315)
   # Rows: y, left x, crown x, right x, left z, crown z, right z.
   # PCHIP follows explicit anatomical stations without overshoot.
   vals=PchipInterpolator(rows[:,0],rows[:,1:],axis=0)(np.clip(y,rows[0,0],rows[-1,0]))
   left,mid,right,zl,zm,zr=[vals[...,i] for i in range(6)]
   u=np.clip(np.where(x<mid,(x-mid)/(mid-left),(x-mid)/(right-mid)),-1,1)
   edge=np.where(u<0,zl,zr)
   target=edge+(zm-edge)*np.cos(u*np.pi/2)**p.get('roundness',1.1)
   feather=np.minimum.reduce([x-left,right-x,y-rows[0,0],rows[-1,0]-y])
   inside=feather>0
   blend=np.clip(feather/p.get('feather',7 if revision==4 else 4),0,1)
   if revision==4:blend=blend*blend*(3-2*blend)
   old=surface(sign);depth=old+(target-old)*blend
   # Only the outer cap receives slope-linked ivory/slate; no volume-wide
   # colour mask. The same geometric design is used on both sides.
   gy,gx=np.gradient(target,-3.625,3)
   if frame>=0:
    rel=maps[name][0]@np.linalg.inv(REST[name][0])
    gx,gy=rel[0,0]*gx+rel[1,0]*gy,rel[0,1]*gx+rel[1,1]*gy
   ink=np.clip(np.rint(p.get('tone',8.8)+1.1*gy+.65*gx),p.get('minInk',7),p.get('maxInk',10)).astype(np.uint8)
   cap(inside,depth,sign,ink,p['region'],p.get('inner',12),p.get('shell',5.5))
  ops.append({'name':p['name'],'kind':'rounded-section-loft',**difference(before,out)})
 for p in spec['grooves']:
  before=out.copy()
  for side,sign in [('far',-1),('near',1)]:
   name=p['frame'] if p['frame']=='barrel' else side+p['frame']
   x,y=local(maps,name)
   active_protected=protected
   if revision==4:
    rm,rd=REST[name];resty=rm[1,0]*x+rm[1,1]*y+rd[1]
    active_protected=protected|(resty[:,None,:]>=315)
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
   removed=inside[:,None,:]&(Z*sign>depth[:,None,:])&(out>0)&~active_protected
   changed=removed.any(axis=1)
   write(removed,0,p['region'])
   write(changed[:,None,:]&(out>0)&(Z*sign>=depth[:,None,:]-3.1),p.get('ink',7),p['region'])
  ops.append({'name':p['name'],'kind':'shallow-cell-rebate',**difference(before,out)})
 assert np.array_equal(out[protected],source[protected])
 return out,regions,protected,ops

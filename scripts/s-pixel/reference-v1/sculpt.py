"""Replace anatomical sections of the saved v5.1 indexed volume.

All modelling operations write 128-layer occupancy/ink arrays directly. Authored
side contours and depth stations come from the canonical PNG. No mesh input,
mesh modelling, raster warping, v5.2 or v5.3 experiment is used. The old rig
provides coordinate transforms only. Face, Cue Band and toe cells are retained.
"""
import argparse,copy,gzip,hashlib,json,sys
from pathlib import Path
import numpy as np
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'scripts/s-pixel'));import bake as motion
LAB=ROOT/'public/s-pixel-lab';SRC=LAB/'v5.1/assets/voxels';DEST=LAB/'reference-v1/assets/voxels'
REF=ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png'
SPEC=json.loads(Path(__file__).with_name('anatomy.json').read_text())
META=json.loads((SRC/'index.json').read_text())
Y,Z,X=np.meshgrid(502-(np.arange(128,dtype=np.float32)+.5)*3.625,-90+(np.arange(60,dtype=np.float32)+.5)*3,-35+(np.arange(283,dtype=np.float32)+.5)*3,indexing='ij')
def sha(b):return hashlib.sha256(b).hexdigest()
def local(maps,name):
 m,d=maps[name];a=np.linalg.inv(m)
 return a[0,0]*(X-d[0])+a[0,1]*(Y-d[1]),a[1,0]*(X-d[0])+a[1,1]*(Y-d[1])
def polygon(x,y,p):
 inside=np.zeros(X.shape,bool)
 for (a,b),(c,d) in zip(p,p[1:]+p[:1]):
  if b!=d:inside^=((y>b)!=(y>d))&(x<(c-a)*(y-b)/(d-b)+a)
 return inside

def contour_bounds(x,points):
 top=np.full(x.shape,np.inf,np.float32);bottom=np.full(x.shape,-np.inf,np.float32)
 for (a,b),(c,d) in zip(points,points[1:]+points[:1]):
  if c==a:continue
  within=(x>=min(a,c))&(x<=max(a,c));height=b+(x-a)*(d-b)/(c-a)
  top=np.minimum(top,np.where(within,height,np.inf));bottom=np.maximum(bottom,np.where(within,height,-np.inf))
 return top,bottom

def revise(source,frame):
 maps,feet=motion.rig(frame);out=source.copy();labels=np.zeros(out.shape,np.uint8);operations=[]
 # Preserve the actual saved cells, not newly manufactured replacements, for
 # the small face / Cue Band and the four original support/toe structures.
 x,y=local(maps,'face');keep=(x<174)&(y>184)&(y<244)
 for side,sign in [('near',1),('far',-1)]:
  for family in ['F','H']:
   x,y=local(maps,side+family+'ankle')
   zc=sign*(18 if family=='F' else 40)
   keep|=(y>=448)&(x>(330 if family=='F' else 632))&(x<(398 if family=='F' else 705))&(np.abs(Z-zc)<19)
 out[~keep]=0;labels[out>0]=1
 def write(mask,ink,label):
  if np.isscalar(ink):out[mask]=ink
  else:out[mask]=ink[mask]
  labels[mask]=label
 def record(name,before):
  operations.append({'region':name,'added':int(((before==0)&(out>0)).sum()),'removed':int(((before>0)&(out==0)).sum()),'repainted':int(((before>0)&(out>0)&(before!=out)).sum())})
 def loft(x,y,p,kind,label):
  top=np.interp(x,p['x'],p['top']);bottom=np.interp(x,p['x'],p['bottom']);width=np.interp(x,p['x'],p['width'])
  v=(y-(top+bottom)*.5)/np.maximum(1,(bottom-top)*.5);q=np.abs(Z)/width
  mask=(x>=p['x'][0])&(x<=p['x'][-1])&(np.abs(v)**1.85+q**2.55<=1)
  ink=np.full(out.shape,3,np.uint8)
  if kind=='trunk':
   ink[v<-.56]=9;ink[(v<-.33)&(q>.65)]=8;ink[(v>.35)&(q>.5)]=4;ink[v>.65]=2
   # A broad oblique ventral costal face; it is a section boundary, not noise.
   rib=(x>338)&(x<443)&(y>282)&(y<311)&(q>.65);ink[rib]=7
  else:
   ink[q>.65]=2;ink[(v<-.45)&(q>.6)]=5;ink[(v<-.72)&(x>176)]=8
   ink[(v>.6)&(q<.45)]=1
  write(mask,ink,label)
 def panel(x,y,p,sign,label):
  points=p['polygon'];inside=polygon(x,y,points)
  distance=np.full(out.shape,1e6,np.float32);edge=np.zeros(out.shape,np.uint8)
  for i,((a,b),(c,d)) in enumerate(zip(points,points[1:]+points[:1])):
   dx,dy=c-a,d-b;t=np.clip(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy),0,1)
   dist=np.hypot(x-a-t*dx,y-b-t*dy)
   update=dist<distance;distance[update]=dist[update];edge[update]=i
  # Section ends rise from an embedded root to a bevelled crest. Each edge
  # authors an actual sloped cell face, instead of a painted rectangular lobe.
  support=np.max(np.where(out>0,Z*sign,0),axis=1,keepdims=True)
  depth=np.maximum(p['base'],support-1.5)+np.minimum(p['rise']*.42,distance*.48)
  inner=p.get('inner',max(6,p['base']-12))
  mask=inside&(Z*sign>=inner)&(Z*sign<=depth)
  ink=np.take(np.array(p['edge'],np.uint8),edge)
  ink[(Z*sign<depth-5)]=7
  write(mask,ink,label)
 before=out.copy();x,y=local(maps,'barrel');loft(x,y,SPEC['trunk'],'trunk',2)
 x,y=local(maps,'neck');loft(x,y,SPEC['neck'],'neck',3)
 record('thoracic-cage-waist-pelvic-core-and-throat-sections',before)
 # Articulated muscle/bone sections. The same endpoints and original support
 # transforms are retained, with separately authored shaft and joint widths.
 before=out.copy()
 for side,sign in [('far',-1),('near',1)]:
  for family in ['F','H']:
   bones=motion.BONES[family];zs=[23,22,20,18] if family=='F' else [25,29,35,40]
   radii=[[15,14,10,9,11],[11,10,8,6,9],[9,6,4.1,4.8,8]] if family=='F' else [[24,24,21,17,13],[13,11,8,7,10],[10,6.5,4.5,5,8]]
   for j in range(3):
    x,y=local(maps,side+family+str(j));a,b=bones[j:j+2];dx,dy=b-a
    t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy);d=((x-a[0])*dy-(y-a[1])*dx)/np.hypot(dx,dy)
    r=np.interp(t,[0,.25,.6,.82,1],radii[j]);zc=sign*np.interp(t,[0,1],zs[j:j+2])
    rz=r*((.52 if family=='H' else .65) if j==0 else .72)
    mask=(t>=-.04)&(t<=1.04)&(np.abs(d/r)**2.1+np.abs((Z-zc)/rz)**2.25<=1)
    mask&=~keep
    ink=np.full(out.shape,3,np.uint8);ink[d/r>.4]=2;ink[d/r<-.4]=4
    ink[(Z*sign-zc*sign>rz*.58)&(d/r<-.2)]=5
    if family=='F' and j==0:ink[(d/r<.5)&(t<.82)]=8;ink[(d/r<-.25)&(t<.65)]=9
    if family=='F' and j==1:
     ink[(t<.62)&(d/r<.65)]=8;ink[(t<.4)&(d/r<-.2)]=9
    if family=='H' and j==0:
     lateral=(Z-zc)*sign>rz*.28
     ink[lateral&(t<.84)&(d/r<.65)]=8
     ink[lateral&(t<.5)&(d/r<-.05)]=9
     ink[lateral&(t>.45)&(d/r>.05)]=7
    write(mask,ink,4 if family=='F' else 5)
   # The angular carpal/hock shell has an apex on the rear edge, not a sphere.
   x,y=local(maps,side+family+'1')
   if family=='F':points=[[338,338],[357,351],[376,327],[373,353],[360,376],[349,369]]
   else:points=[[620,353],[636,358],[647,371],[638,387],[626,376],[618,366]]
   panel(x,y,{'polygon':points,'base':zs[2]+2,'rise':5,'inner':zs[2]-6,'edge':[4,5,3,2,4,5]},sign,6)
 record('four-independent-tapered-limb-chains-and-angular-joints',before)
 before=out.copy()
 for side,sign in [('far',-1),('near',1)]:
  x,y=local(maps,side+'Shoulder')
  for p in SPEC['shoulderPanels']:panel(x,y,p,sign,7)
  x,y=local(maps,'barrel')
  for p in SPEC['ribPanels']:panel(x,y,p,sign,8)
  x,y=local(maps,side+'Hip')
  for p in SPEC['hipPanels']:panel(x,y,p,sign,9)
 record('scapular-fans-costal-overlaps-and-iliac-femoral-fans',before)
 before=out.copy();x,y=local(maps,'barrel')
 spines=[([(229,225),(261,211),(281,210),(312,197),(298,219),(270,233)],7),
 ([(286,233),(319,205),(353,188),(405,182),(370,195),(345,219),(325,240)],10)]
 for points,width in spines:
  mask=polygon(x,y,points)&(np.abs(Z)<width)
  ink=np.full(out.shape,3,np.uint8);ink[Z>width*.35]=4
  top,_=contour_bounds(x,points);ink[(y<top+3.5)&(Z>0)]=12
  write(mask,ink,10)
 record('reference-scapular-dorsal-ridges',before)
 before=out.copy();x,y=local(maps,'face');p=SPEC['crest']
 top=np.interp(x,p['x'],p['top']);bottom=np.interp(x,p['x'],p['bottom']);w=np.interp(x,p['x'],p['width']);zc=np.interp(x,p['x'],p['center'])
 v=np.abs(y-(top+bottom)*.5)/np.maximum(1.85,(bottom-top)*.5)
 for sign in [-1,1]:
  mask=(x>=86)&(x<=389)&(v<=1)&(np.abs(Z-sign*zc)<np.where(x>315,np.maximum(1.55,w*(1-.5*v)),w*(1-.5*v)))
  ink=np.full(out.shape,3,np.uint8);ink[(y-top)/(bottom-top+1)<.22]=7
  ink[(Z-sign*zc)*sign>w*.2]=4;ink[(y-top)/(bottom-top+1)>.74]=1
  write(mask,ink,11)
  pts=[[126,186],[156,164],[196,145],[247,128],[307,115],[276,132],[241,150],[195,169],[157,181]]
  lower=polygon(x,y,pts)&(np.abs(Z-sign*(10+np.clip((x-126)/180,0,1)*6))<3.5)
  ink=np.full(out.shape,12,np.uint8);ink[y<-.34*(x-155)+171]=13;ink[y>-.34*(x-155)+178]=3
  write(lower,ink,11)
 record('arched-paired-crest-with-inward-tips-and-blue-secondary-vane',before)
 before=out.copy();x,y=local(maps,'tailStem');p=SPEC['tail']
 center=np.interp(x,p['x'],p['y']);radius=np.interp(x,p['x'],p['radius'])
 # Tail radius is perpendicular to its axis: a steep final curve must not
 # collapse into disconnected horizontal samples. Preserve a one-cell tip.
 slope=np.interp(x,(np.array(p['x'][:-1])+p['x'][1:])*.5,np.diff(p['y'])/np.diff(p['x']))
 radius=np.where(x>725,np.maximum(radius,1.6),radius)
 normalY=np.maximum(1.85,radius*.85*np.sqrt(1+slope*slope))
 stem=(x>=526)&(x<=749)&(y<=401)&(((y-center)/normalY)**2+(Z/radius)**2<=1)
 write(stem,3,12)
 for k,points in enumerate(p['leaves']):
  start=points[0][0];end=max(v[0] for v in points);t=np.clip((x-start)/(end-start),0,1)
  for sign in [-1,1]:
   centerZ=sign*(3+14*np.sin(t*np.pi*.78));thick=np.interp(t,[0,.3,.65,1],[4,6,4,1])
   mask=polygon(x,y,points)&(np.abs(Z-centerZ)<thick)
   ink=np.full(out.shape,3,np.uint8)
   ink[(Z-centerZ)*sign>thick*.2]=4
   upper,lower=contour_bounds(x,points);v=(y-upper)/np.maximum(1,lower-upper)
   ink[v<.32]=12;ink[(v>.08)&(v<.23)]=13;ink[v<.07]=6
   write(mask,ink,13)
 record('curved-caudal-axis-and-six-tapered-overlapping-branch-pairs',before)
 # Original feet and face win at shared seam cells. Never manufacture a new
 # toe footprint or replace the race Cue Band through a paint projection.
 out[keep&(source>0)]=source[keep&(source>0)];labels[keep&(source>0)]=1
 return out,operations,labels

def main():
 parser=argparse.ArgumentParser();parser.add_argument('stage',choices=['idle','all']);args=parser.parse_args()
 assert sha(REF.read_bytes())==SPEC['referenceSHA256']
 outmeta=copy.deepcopy(META);outmeta.update(revision='reference-v1-anatomical-sections',parentSource='v5.1/assets/voxels',parentIndexSHA256=sha((SRC/'index.json').read_bytes()),anatomySHA256=sha(Path(__file__).with_name('anatomy.json').read_bytes()),shapeInput='saved v5.1 volume; manually authored anatomical section replacements; PNG-only design')
 outmeta['poses']=[];rows=[];DEST.mkdir(parents=True,exist_ok=True);e=DEST.parents[1]/'evidence';e.mkdir(exist_ok=True)
 for i,p in enumerate(META['poses'][:1 if args.stage=='idle' else 25]):
  raw=gzip.decompress((SRC/p['file']).read_bytes());assert sha(raw)==p['sha256'];old=np.frombuffer(raw,np.uint8).reshape(META['shape'])
  candidate,ops,labels=revise(old,i-1);data=candidate.tobytes();(DEST/p['file']).write_bytes(gzip.compress(data,mtime=0))
  outmeta['poses'].append({**p,'parentSHA256':p['sha256'],'sha256':sha(data),'occupied':int((candidate>0).sum())})
  cc,n=ndimage.label(candidate>0,np.ones((3,3,3)));sizes=np.bincount(cc.ravel())[1:]
  row={'pose':p['name'],'before':int((old>0).sum()),'after':int((candidate>0).sum()),'added':int(((old==0)&(candidate>0)).sum()),'removed':int(((old>0)&(candidate==0)).sum()),'repainted':int(((old>0)&(candidate>0)&(old!=candidate)).sum()),'components32':sorted(sizes[sizes>=32].tolist(),reverse=True),'operations':ops}
  rows.append(row);print(p['name'],row['after'],row['components32'],flush=True)
  if i==0:(e/'anatomical-regions.u8.gz').write_bytes(gzip.compress(labels.tobytes(),mtime=0))
 (DEST/'index.json').write_text(json.dumps(outmeta,indent=2)+'\n');(e/'cell-diff.json').write_text(json.dumps(rows,indent=2)+'\n')
if __name__=='__main__':main()

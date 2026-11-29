"""v5.1: retain v5 volume, articulate it, and register reference facets on its skin.

The sole shape storage is the 128-layer indexed volume. No mesh input. The
original rig supplies transforms only; neither drawings nor parts are rebuilt.
"""
import argparse, copy, gzip, hashlib, json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'scripts/s-pixel'))
import bake as motion
LAB=ROOT/'public/s-pixel-lab'
BASE=LAB/'v3/assets/voxels'; SOURCE=LAB/'v5/assets/voxels'
DEST=LAB/'v5.1/assets/voxels'; EVIDENCE=DEST.parents[1]/'evidence'
REF=ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png'
SHA='93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6'
meta=json.loads((SOURCE/'index.json').read_text())
Y,Z,X=np.meshgrid(502-(np.arange(128,dtype=np.float32)+.5)*3.625,
 -90+(np.arange(60,dtype=np.float32)+.5)*3,-35+(np.arange(283,dtype=np.float32)+.5)*3,indexing='ij')

def sha(data):return hashlib.sha256(data).hexdigest()
def load(root,pose):
 raw=gzip.decompress((root/pose['file']).read_bytes());assert sha(raw)==pose['sha256']
 return np.frombuffer(raw,np.uint8).reshape(meta['shape'])
def local(maps,name):
 m,d=maps[name];a=np.linalg.inv(m)
 return a[0,0]*(X-d[0])+a[0,1]*(Y-d[1]),a[1,0]*(X-d[0])+a[1,1]*(Y-d[1])
def poly(x,y,points):
 inside=np.zeros(x.shape,bool)
 for (a,b),(c,d) in zip(points,points[1:]+points[:1]):
  if b!=d:inside ^= ((y>b)!=(y>d))&(x<(c-a)*(y-b)/(d-b)+a)
 return inside
def ellipsoid(x,y,z,cx,cy,cz,rx,ry,rz,slope=0):
 return ((x-cx)/rx)**2+((y-cy-slope*(x-cx))/ry)**2+((z-cz)/rz)**2<=1
def segment(x,y,a,b):
 dx,dy=b[0]-a[0],b[1]-a[1]
 t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)
 distance=np.abs((x-a[0])*dy-(y-a[1])*dx)/np.hypot(dx,dy)
 return t,distance

# Quantize the *specified PNG* to the unchanged indexed palette once. This
# yields coherent painted facets; it is not an alternate rendered sprite.
reference=np.asarray(Image.open(REF).convert('RGB'))
palette=np.array([tuple(bytes.fromhex(c[1:])) for c in meta['palette']],np.float32)
rgb=reference.astype(np.float32)
best=np.full(reference.shape[:2],np.inf,np.float32);REFERENCE_INK=np.ones(best.shape,np.uint8)
for i,c in enumerate(palette[1:],1):
 error=((rgb-c)**2*np.array([.28,.48,.24],np.float32)).sum(2)
 select=error<best;REFERENCE_INK[select]=i;best[select]=error[select]
del rgb,best

def reference_ink(x,y):
 xx=np.clip(np.rint(x).astype(int),0,reference.shape[1]-1)
 yy=np.clip(np.rint(y).astype(int),0,reference.shape[0]-1)
 return REFERENCE_INK[yy,xx]

# On thin dark appendages, a one-pixel registration error would sample the
# pale sheet background. Nearest dark/blue ink is restricted to that PNG crop.
INK_BANKS={}
for name,box in [('crest',(70,70,400,215)),('tail',(528,207,750,405)),
                 ('tailTop',(1090,693,1435,817)),('frontCrest',(823,105,900,221)),('rearCrest',(1000,105,1090,221)),
                 ('frontLeg',(794,321,925,462)),('rearLeg',(980,321,1110,462)),
                 ('sideLeg',(200,365,705,462))]:
 left,top,right,bottom=box
 crop=reference[top:bottom,left:right]
 valid=crop[:,:,0]<170
 nearest=ndimage.distance_transform_edt(~valid,return_distances=False,return_indices=True)
 INK_BANKS[name]=(box,REFERENCE_INK[top:bottom,left:right][tuple(nearest)])
def dark_ink(name,x,y):
 (left,top,right,bottom),ink=INK_BANKS[name]
 xx=np.clip(np.rint(x-left).astype(int),0,right-left-1)
 yy=np.clip(np.rint(y-top).astype(int),0,bottom-top-1)
 return ink[yy,xx]

def revise(v5,legacy,frame):
 maps,_=motion.rig(frame)
 # Keep v5 occupancy. Deep pre-existing cells retain their authored ink;
 # the v5 blanket colour overwrite is not rerun. Visible facets are authored
 # anew below from the PNG, so this is not a rollback of the v5 surface.
 out=np.where((v5>0)&(legacy>0),legacy,v5).astype(np.uint8)
 uvx,uvy=local(maps,'barrel');uvx=uvx.astype(np.float32);uvy=uvy.astype(np.float32)
 changes=[]
 def record(name,before):
  changes.append({'region':name,'added':int(((before==0)&(out>0)).sum()),
   'removed':int(((before>0)&(out==0)).sum()),'repainted':int(((before>0)&(out>0)&(before!=out)).sum())})
 def uv(mask,x,y):uvx[mask]=x[mask];uvy[mask]=y[mask]
 def fill(mask,ink=3):out[mask&(out==0)]=ink
 def relief(mask,delta):
  # Displace only lateral skin; core cells remain joined. Delta is in native
  # depth units, hence a groove or raised plane changes real cell occupancy.
  displacement=np.sign(Z)*delta*np.clip((np.abs(Z)-14)/18,0,1)
  sampled=ndimage.map_coordinates(out,[(502-Y)/3.625-.5,(Z-displacement+90)/3-.5,(X+35)/3-.5],order=0,mode='constant')
  out[mask]=sampled[mask]

 before=out.copy()
 for side,sign in [('far',-1),('near',1)]:
  x,y=local(maps,side+'Shoulder')
  region=poly(x,y,[(250,256),(270,231),(310,208),(333,232),(324,282),(326,318),(303,324),(270,308),(251,282)])&(Z*sign>12)
  diagonal=x+.65*y-463
  delta=3.8*np.exp(-((diagonal+15)/10)**2)+2.8*np.exp(-((diagonal-14)/12)**2)-3.4*np.exp(-(diagonal/3.4)**2)
  # A separate shallow groove at the scapula/humerus fold.
  fold=y-.48*(x-291)-294
  delta-=3.2*np.exp(-(fold/3)**2)*(y>280)
  relief(region,delta);uv(region,x,y)
 x,y=local(maps,'barrel')
 region=(x>328)&(x<433)&(y>230)&(y<296)&(np.abs(Z)>14)
 diagonal=x+.62*y
 delta=np.zeros(out.shape,np.float32)
 for line in [503,532,557]:delta+=2.7*np.exp(-((diagonal-line)/8)**2)-2.5*np.exp(-((diagonal-line-12)/2.6)**2)
 relief(region,delta);uv(region,x,y)
 record('scapular-planes-and-rib-grooves',before)

 before=out.copy()
 for side,sign in [('far',-1),('near',1)]:
  x,y=local(maps,side+'Hip')
  region=(x>483)&(x<598)&(y>220)&(y<350)&(Z*sign>8)
  # Keep the upper pelvic mass. The lower buttock follows a tapered femur
  # instead of ending in the bottom of a large ellipsoid.
  t=np.clip((y-278)/66,0,1);center=540+.52*(y-278)
  radiusX=31-18*t;radiusZ=23-13*t
  cut=region&(y>282)&(((x-center)/radiusX)**2+((Z-sign*25)/radiusZ)**2>1.20)
  # Original bones remain the structural interior, not a new disconnected shell.
  out[cut&(legacy==0)]=0
  groove=x-.54*(y-245)-526
  relief(region,2.8*np.exp(-((groove-14)/11)**2)-3.4*np.exp(-(groove/3.3)**2))
  uv(region,x,y)
 record('pelvic-fan-to-tapered-thigh',before)

 before=out.copy()
 for side,sign in [('far',-1),('near',1)]:
  for family in ['F','H']:
   bones=motion.BONES[family]
   for j in range(3):
    x,y=local(maps,side+family+str(j));a,b=bones[j:j+2]
    t,d=segment(x,y,a,b)
    zc=sign*((23,21,19)[j] if family=='F' else (25,29,34)[j])
    broad=(t>-.15)&(t<1.15)&(d<24)&(np.abs(Z-zc)<22)
    if j==2:
     # Pronounced proximal joint and wrist, slender load-bearing shaft.
     radius=np.interp(t,[0,.16,.55,.82,1],[10,7,4.3,5.7,10])
     mask=(t>=0)&(t<=1)&((d/radius)**2+((Z-zc)/(radius*.92))**2<1)
    else:
     radius=np.interp(t,[0,.35,.75,1],[12 if family=='F' else 16,11,8,12])
     mask=(t>=0)&(t<=1)&((d/radius)**2+((Z-zc)/(radius*.84))**2<1)
    # Sole and toe geometry is deliberately outside this edit.
    mask&=Y<461
    fill(mask,3);uv(broad&(Z*sign>10),x,y)
   # Angular elbow / stifle cap, joined to the existing limb.
   x,y=local(maps,side+family+'1')
   joint=ellipsoid(x,y,Z,*bones[1],sign*(21 if family=='F' else 29),11,13,11,.25)
   fill(joint,4);uv(joint,x,y)
 record('articulated-elbows-stifles-shafts-and-wrists',before)

 before=out.copy();x,y=local(maps,'neck')
 neck=poly(x,y,[(150,219),(179,234),(211,262),(242,293),(270,305),(260,316),(235,305),(207,276),(174,245)])
 width=np.interp(x,[150,180,210,245,270],[10,14,19,24,25])
 neck&=np.abs(Z)<width;fill(neck,3)
 neckRegion=(x>143)&(x<277)&(y>201)&(y<320)
 uv(neckRegion,x,y)
 relief(neckRegion&(np.abs(Z)>8),1.8*np.exp(-((y-.78*(x-170)-238)/6)**2))
 record('curved-throat-and-cervical-ridge',before)

 before=out.copy();x,y=local(maps,'face')
 head=(x<174)&(y>180)&(y<248);uv(head,x,y)
 crest=(x>82)&(x<400)&(y<185)
 out[crest]=0
 for sign in [-1,1]:
  stations=[84,115,150,190,235,280,335,389]
  top=np.interp(x,stations,[203,177,151,131,112,96,82,73])
  bottom=np.interp(x,stations,[214,199,181,161,139,117,94,73])
  t=np.clip((x-84)/305,0,1)
  center=sign*(5+20*t**.72)
  width=np.interp(x,stations,[3,5.5,6,5,4,3,1.8,.65])
  vertical=np.abs(y-(top+bottom)*.5)/np.maximum(1,(bottom-top)*.5)
  blade=(x>=84)&(x<=389)&(vertical<=1)&(np.abs(Z-center)<=width*(1-.42*vertical))
  fill(blade,4);uv(blade,x,y)
  vane=poly(x,y,[(133,183),(160,162),(197,150),(247,135),(307,115),(275,133),(241,151),(196,168),(158,180)])
  depth=np.interp(x,[133,175,245,307],[2,4.5,3,.7])
  vane&=np.abs(Z-sign*(13+3*t))<depth
  fill(vane,12);uv(vane,x,y)
 record('continuous-curved-paired-crest-and-vane-gap',before)

 before=out.copy();x,y=local(maps,'tailStem')
 limit=np.interp(x,[546,580,620,660,700,760],[235,272,297,329,365,430])
 tail=(x>546)&(y<limit);out[tail]=0
 xs=[529,555,583,613,644,673,700,724,743,749]
 ys=[215,219,231,246,269,294,324,352,380,399]
 center=np.interp(x,xs,ys);width=np.interp(x,xs,[9,10,9,8,7,6,5,4,2.5,1])
 stem=(x>=529)&(x<=749)&(((y-center)/(width*.8))**2+(Z/width)**2<=1)
 fill(stem,3);uv(stem,x,y)
 feathers=[[(530,218),(558,212),(584,216),(612,227),(661,240),(616,233),(576,225),(548,230)],
 [(548,228),(572,229),(592,243),(609,265),(624,280),(598,264),(570,243)],
 [(576,227),(605,230),(628,241),(655,257),(681,278),(657,266),(620,249),(592,240)],
 [(604,246),(626,253),(647,271),(662,297),(690,327),(659,307),(635,280)],
 [(636,257),(658,269),(687,289),(712,312),(737,353),(712,326),(683,302),(658,283)],
 [(663,286),(684,299),(710,326),(732,359),(745,399),(731,371),(709,341),(682,315)]]
 for sign in [-1,1]:
  for k,points in enumerate(feathers):
   a=min(p[0] for p in points);e=max(p[0] for p in points)
   t=np.clip((x-a)/(e-a),0,1)
   centerZ=sign*(3+(24+(k%2)*6)*np.sin(t*np.pi*.7))
   thick=np.interp(t,[0,.3,.7,1],[4,10,7,1.5])
   feather=poly(x,y,points)&(np.abs(Z-centerZ)<thick)
   fill(feather,12 if k%2 else 3);uv(feather,x,y)
 record('curved-tail-stem-and-separated-swept-branches',before)

 before=out.copy()
 solid=out>0
 skin=solid&~ndimage.binary_erosion(solid,iterations=1)
 # Sample only exposed skin, retaining deep indexed cells. Map new facets to
 # the exact reference drawing rather than painting the whole lobe a flat ink.
 ink=reference_ink(uvx,uvy)
 # Dark joint folds are real boundaries from the drawing. End-facing facets
 # use the front/back drawings; smooth occupancy gradients avoid a per-cell
 # checkerboard of side/end colours at a rounded cap.
 paint=skin&(uvy<461)
 out[paint]=ink[paint]
 appendage=paint&(uvx>528)&(uvy<410)&(uvy<np.interp(uvx,[528,580,630,680,750],[227,257,296,344,413]))
 out[appendage]=dark_ink('tail',uvx,uvy)[appendage]
 crown=paint&(uvx<400)&(uvy<190)
 out[crown]=dark_ink('crest',uvx,uvy)[crown]
 shaft=paint&(uvy>365)
 out[shaft]=dark_ink('sideLeg',uvx,uvy)[shaft]
 density=ndimage.gaussian_filter(solid.astype(np.float32),1.2)
 gy,gz,gx=np.gradient(density)
 endFace=(np.abs(gx)>.65*np.abs(gz))&(np.abs(gx)>.35*np.abs(gy))
 # The top illustration is a tail inset ONLY. Register its blue dorsal facets
 # on this tail, never on the trunk or as an invented whole-body top view.
 tailTop=appendage&((gy<-.015)|(gx<-.015))
 insetX=1090+(uvx-529)*(340/220)
 insetY=747-(insetX-1090)*(30/340)-np.abs(Z)*.9
 out[tailTop]=dark_ink('tailTop',insetX,insetY)[tailTop]
 torso=(uvx>143)&(uvx<585)&(uvy>218)&(uvy<326)&~appendage
 for facing,cx in [(gx>0,862),(gx<0,1045)]:
  area=skin&endFace&facing&torso
  end=reference_ink(cx+Z*1.12,uvy)
  out[area]=end[area]
  leg=paint&endFace&facing&(uvy>=326)
  out[leg]=dark_ink('frontLeg' if cx==862 else 'rearLeg',cx+Z*1.12,uvy)[leg]
 # The paired crest has its own narrow end-elevation strip, with a dark rim
 # and blue vane. Reference y=107 is the top of that elevation, not side y=73.
 x,y=local(maps,'face')
 upper=skin&(y<190)&(x>82)&(x<400)
 endY=107+(y-73)*(108/117)
 for facing,cx in [(gx>0,862),(gx<0,1045)]:
  area=upper&endFace&facing
  out[area]=dark_ink('frontCrest' if cx==862 else 'rearCrest',cx+Z*1.12,endY)[area]
 # Keep the small cyan/amber Cue Band in its original indexed cells.
 device=skin&(x<180)&(y>175)&(y<224)&np.isin(v5,[15,16,17])
 out[device]=v5[device]
 record('reference-registered-exposed-facets-only',before)
 return out,changes

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('stage',choices=['idle','all']);args=parser.parse_args()
 assert sha(REF.read_bytes())==SHA
 base=json.loads((BASE/'index.json').read_text());output=copy.deepcopy(meta)
 output.update(revision='v5.1-articulated-voxel-facets',parentSource='v5/assets/voxels',
  parentIndexSHA256=sha((SOURCE/'index.json').read_bytes()),referenceSHA256=SHA,
  shapeInput='v5 saved occupancy; direct cell articulation; canonical PNG registered to exposed skin only')
 count=1 if args.stage=='idle' else 25;output['poses']=[];rows=[]
 DEST.mkdir(parents=True,exist_ok=True);EVIDENCE.mkdir(exist_ok=True)
 for i,p in enumerate(meta['poses'][:count]):
  v5=load(SOURCE,p);legacy=load(BASE,base['poses'][i]);candidate,ops=revise(v5,legacy,i-1)
  skin=(candidate>0)&~ndimage.binary_erosion(candidate>0)
  repaint=(v5>0)&(candidate>0)&(v5!=candidate)
  raw=candidate.tobytes();(DEST/p['file']).write_bytes(gzip.compress(raw,mtime=0))
  output['poses'].append({**p,'parentSHA256':p['sha256'],'sha256':sha(raw),'occupied':int(np.count_nonzero(candidate))})
  rows.append({'pose':p['name'],'v5Occupied':int(np.count_nonzero(v5)),'candidateOccupied':int(np.count_nonzero(candidate)),
   'added':int(((v5==0)&(candidate>0)).sum()),'removed':int(((v5>0)&(candidate==0)).sum()),
   'repainted':int(repaint.sum()),'repaintedExposed6':int((repaint&skin).sum()),
   'interiorRestoredToAuthoredInk':int((repaint&~skin&(candidate==legacy)).sum()),'operations':ops})
  print(p['name'],rows[-1]['candidateOccupied'],rows[-1]['added'],rows[-1]['removed'],flush=True)
 (DEST/'index.json').write_text(json.dumps(output,indent=2)+'\n');(EVIDENCE/'cell-diff.json').write_text(json.dumps(rows,indent=2)+'\n')
if __name__=='__main__':main()

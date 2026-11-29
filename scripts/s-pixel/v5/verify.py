"""Check candidate provenance, section fidelity, supports, and runtime lineage."""
import gzip
import hashlib
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'scripts/s-pixel/v3'))
from volume import unpack_atlas
BASE=ROOT/'public/s-pixel-lab/v3/assets'
NEW=ROOT/'public/s-pixel-lab/v5/assets'
def read(path):return json.loads(path.read_text())
def sha(data):return hashlib.sha256(data).hexdigest()
def cells(root,index,pose):
 raw=gzip.decompress((root/'voxels'/pose['file']).read_bytes())
 assert sha(raw)==pose['sha256']
 return np.frombuffer(raw,np.uint8).reshape(index['shape'])

old=read(BASE/'voxels/index.json');new=read(NEW/'voxels/index.json');stack=read(NEW/'manifest.json')
assert len(new['poses'])==25 and new['shape']==[128,60,283]
for key in ['shape','palette','originXYZ','stepXYZ','frames','period','stride','referenceSHA256']:
 assert old[key]==new[key],key
runtime=read(NEW/'runtime/index.json')
assert runtime['sourcePoseSHA256']==[p['sha256'] for p in new['poses']]
paint=np.frombuffer(gzip.decompress((NEW/'runtime/paint.gz').read_bytes()),np.uint8).reshape(25,*runtime['paintSizeYZX'])
rows=[]
for i,(a,b,s) in enumerate(zip(old['poses'],new['poses'],stack['poses'],strict=True)):
 va,vb=cells(BASE,old,a),cells(NEW,new,b)
 assert a['feet']==b['feet']==s['feet']
 assert b['occupied']==int(np.count_nonzero(vb)) and vb.max()<18
 assert np.count_nonzero((va!=0)!=(vb!=0))>500
 full=unpack_atlas(NEW,s,128,new['shape']);assert np.array_equal(full,vb)
 coarse=unpack_atlas(NEW,s,64,new['shape'])
 assert np.array_equal(coarse!=0,(vb.reshape(64,2,60,283)!=0).any(1))
 # This catches a sole moving up/down, slipping along x, or a missing foot.
 # Lateral separation is intentional; x/y support footprints must be identical.
 # x<709 drawing units includes all 4 feet in all poses; the low tail tip is
 # behind that boundary and is intentionally curved by the sculpt operation.
 assert np.array_equal((va[:37,:,:248]!=0).any(1),(vb[:37,:,:248]!=0).any(1)),b['name']
 loc=np.array(np.where(vb!=0))-np.array(runtime['paintOriginYZX'])[:,None]
 assert np.all(paint[i][tuple(loc)]>0),b['name']
 components=[]
 for v in [va,vb]:
  labels,n=ndimage.label(v!=0,np.ones((3,3,3)))
  sizes=np.bincount(labels.ravel())[1:]
  components.append(sorted([int(n) for n in sizes if n>=32],reverse=True))
 rows.append({'pose':b['name'],'occupied':b['occupied'],'added':int(((va==0)&(vb!=0)).sum()),
  'removed':int(((va!=0)&(vb==0)).sum()),'stack128Difference':0,'coarseCoverageDifference':0,
  'footRegionYZX':[37,60,248],'footXYSupportDifference':0,'oldComponents32':components[0],'newComponents32':components[1]})

directions=read(NEW/'directions.json');atlas=NEW/directions['index']
assert not directions['index'].startswith('../')
assert directions['samples']==12000 and directions['directions']==48
assert sha(atlas.read_bytes())==directions['indexSHA256']
for name,digest in directions['pageSHA256'].items():assert sha((atlas.parent/name).read_bytes())==digest
protected=['public/s-pixel-lab/v3/assets','public/s-pixel-lab/v4.1/assets','public/s-form','src/main.js','src/ridge-ground.js']
changed=subprocess.check_output(['git','diff','422f2c8d60be7aba7ad84716092661f097769a63','--name-only','--',*protected],cwd=ROOT,text=True)
assert not changed,changed
report={'sourceHEAD':'422f2c8d60be7aba7ad84716092661f097769a63','referenceSHA256':new['referenceSHA256'],
 'protectedPathsUnchanged':protected,'runtimeSourceIndexSHA256':runtime['sourceIndexSHA256'],
 'farSamples':directions['samples'],'poses':rows}
(NEW.parent/'evidence/verification.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS: 25 sources, 128/64 sections, support footprints, runtime paint, 12000 far views, protected paths')

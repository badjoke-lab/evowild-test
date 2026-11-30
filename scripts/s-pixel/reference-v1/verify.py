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
from directions import input_hash, recipe_hash
BASE=ROOT/'public/s-pixel-lab/v5.1/assets'
V5=BASE
NEW=ROOT/'public/s-pixel-lab/reference-v1/assets'
def read(path):return json.loads(path.read_text())
def sha(data):return hashlib.sha256(data).hexdigest()
def cells(root,index,pose):
 raw=gzip.decompress((root/'voxels'/pose['file']).read_bytes())
 assert sha(raw)==pose['sha256']
 return np.frombuffer(raw,np.uint8).reshape(index['shape'])

old=read(BASE/'voxels/index.json');v5=read(V5/'voxels/index.json');new=read(NEW/'voxels/index.json');stack=read(NEW/'manifest.json')
assert len(new['poses'])==25 and new['shape']==[128,60,283]
for key in ['shape','palette','originXYZ','stepXYZ','frames','period','stride','referenceSHA256']:
 assert old[key]==new[key],key
runtime=read(NEW/'runtime/index.json')
assert new['parentIndexSHA256']==sha((BASE/'voxels/index.json').read_bytes())
assert new['anatomySHA256']==sha(Path(__file__).with_name('anatomy.json').read_bytes())
assert runtime['sourceIndexSHA256']==sha((NEW/'voxels/index.json').read_bytes())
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
 # The bottom 6 source layers (21.75 world units) are the contact/toe band.
 # The redesigned distal ankle contour may differ above that band; preserve
 # both occupancy and ink of every ground/toe cell, not only projected support.
 vv=cells(V5,v5,v5['poses'][i])
 assert np.array_equal(vv[:6],vb[:6]),b['name']
 assert a['feet']==v5['poses'][i]['feet']==b['feet']
 assert not vb[:,[0,-1],:].any() and not vb[:,:,[0,-1]].any() and not vb[-1].any()
 loc=np.array(np.where(vb!=0))-np.array(runtime['paintOriginYZX'])[:,None]
 assert np.all(paint[i][tuple(loc)]>0),b['name']
 components=[]
 for v in [va,vb]:
  labels,n=ndimage.label(v!=0,np.ones((3,3,3)))
  sizes=np.bincount(labels.ravel())[1:]
  components.append(sorted([int(n) for n in sizes if n>=32],reverse=True))
 assert len(components[1])==1,(b['name'],components)
 rows.append({'pose':b['name'],'occupied':b['occupied'],'added':int(((va==0)&(vb!=0)).sum()),
  'removed':int(((va!=0)&(vb==0)).sum()),'stack128Difference':0,'coarseCoverageDifference':0,
  'groundBandYZX':[6,60,283],'groundCellsAndInkDifferenceFromV51':0,'upperAnkleBandChangedCells':int(np.count_nonzero((vv[6:11]>0)!=(vb[6:11]>0))),'oldComponents32':components[0],'newComponents32':components[1]})

directions=read(NEW/'directions.json');atlas=NEW/directions['index']
assert directions['stack128SHA256']==input_hash(NEW)
assert directions['recipeSHA256']==recipe_hash()
assert not directions['index'].startswith('../')
assert directions['samples']==12000 and directions['directions']==48
assert sha(atlas.read_bytes())==directions['indexSHA256']
for name,digest in directions['pageSHA256'].items():assert sha((atlas.parent/name).read_bytes())==digest
protected=['public/s-pixel-lab/v3','public/s-pixel-lab/v4.1','public/s-pixel-lab/v5','public/s-pixel-lab/v5.1','public/s-form','src/main.js','src/ridge-ground.js']
changed=subprocess.check_output(['git','diff','dafa646538c76dc3deae9f034fbd74d07af2aabf','--name-only','--',*protected],cwd=ROOT,text=True)
assert not changed,changed
gate=read(NEW.parent/'evidence/static-gate.json')
assert gate['sourceSHA256']==new['poses'][0]['sha256']
for name,digest in gate['images'].items():assert sha((NEW.parent/'evidence'/name).read_bytes())==digest,name
report={'sourceHEAD':'dafa646538c76dc3deae9f034fbd74d07af2aabf','referenceSHA256':new['referenceSHA256'],
 'protectedPathsUnchanged':protected,'runtimeSourceIndexSHA256':runtime['sourceIndexSHA256'],
 'farSamples':directions['samples'],'poses':rows}
(NEW.parent/'evidence/verification.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS: 25 sources, 128/64 sections, ground occupancy, foot metadata, connectivity, runtime paint, 12000 far views, protected paths')

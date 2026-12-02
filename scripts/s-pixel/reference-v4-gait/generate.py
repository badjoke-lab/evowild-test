"""Independent R4 gait experiment: R1 posed cells + R2/R3/R4 local sections."""
import argparse,copy,gzip,hashlib,importlib.util,json
from pathlib import Path
import numpy as np
from scipy import ndimage
import r2_sections as r2
from depth_sections import revise as depth
ROOT=r2.ROOT;LAB=ROOT/'public/s-pixel-lab';BASE=LAB/'reference-v1';STATIC=LAB/'reference-v4';OUT=LAB/'reference-v4-gait'
REF=ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png'
EXPECTED='93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6'
spec=importlib.util.spec_from_file_location('r1_labels',ROOT/'scripts/s-pixel/reference-v1/sculpt.py')
r1=importlib.util.module_from_spec(spec);spec.loader.exec_module(r1)
SPECS={i:json.loads((ROOT/f'scripts/s-pixel/reference-v{i}/anatomy.json').read_text()) for i in [3,4]}
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_text())
def volume(p):return np.frombuffer(gzip.decompress(p.read_bytes()),np.uint8).reshape(128,60,283)
def connectivity(v):
 labels,n=ndimage.label(v>0,np.ones((3,3,3)));sizes=np.bincount(labels.ravel());sizes[0]=0
 return sorted(sizes[sizes>0].tolist(),reverse=True)
def replay(source,frame):
 reproduced,_,labels=r1.revise(source,frame)
 assert np.array_equal(source,reproduced),'R1 labels must reproduce the saved input exactly'
 v2,r2regions,protected,ops2=r2.revise(source,labels,frame)
 v3,r3regions,_,ops3=depth(v2,protected,SPECS[3],frame,3)
 v4,r4regions,_,ops4=depth(v3,protected|np.isin(r3regions,[3,7]),SPECS[4],frame,4)
 return v4,labels,protected,{'R2':ops2,'R3':ops3,'R4':ops4},[v2,v3]
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--frames',default='all');args=parser.parse_args()
 frames=list(range(-1,24)) if args.frames=='all' else [int(v) for v in args.frames.split(',')]
 assert sha(REF.read_bytes())==EXPECTED
 parent=read(BASE/'assets/voxels/index.json');meta=copy.deepcopy(parent);meta['poses']=[]
 meta.update(revision='reference-v4-gait-local-section-replay',parentSource='reference-v1/assets/voxels',
  parentIndexSHA256=sha((BASE/'assets/voxels/index.json').read_bytes()),staticR4SHA256=read(STATIC/'assets/voxels/index.json')['poses'][0]['sha256'],
  scope='independent 24-pose gait experiment; not production adoption; no race integration',
  shapeInput='saved R1 posed cells with R2/R3/R4 authored sections re-evaluated in existing joint-local frames',frames=24)
 for key in ['anatomySHA256','parentRegionSHA256']:meta.pop(key,None)
 meta['recipeSHA256']={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [
  ROOT/'scripts/s-pixel/bake.py',ROOT/'scripts/s-pixel/reference-v1/sculpt.py',
  *[ROOT/f'scripts/s-pixel/reference-v{i}/anatomy.json' for i in [2,3,4]],
  *[Path(__file__).with_name(n) for n in ['generate.py','r2_sections.py','depth_sections.py']]]}
 assets=OUT/'assets/voxels';e=OUT/'evidence';assets.mkdir(parents=True,exist_ok=True);e.mkdir(exist_ok=True);rows=[]
 for frame in frames:
  p=parent['poses'][frame+1];source=volume(BASE/'assets/voxels'/p['file']);assert sha(source.tobytes())==p['sha256']
  out,labels,protected,ops,stages=replay(source,frame)
  if frame<0:
   for i,v in zip([2,3,4],[*stages,out]):
    saved=volume(LAB/f'reference-v{i}/assets/voxels/idle.u8.gz')
    assert np.array_equal(saved,v),f'R{i} static mismatch: {np.count_nonzero(saved!=v)} cells'
  data=out.tobytes();(assets/p['file']).write_bytes(gzip.compress(data,mtime=0))
  # Anatomy labels are diagnostic provenance, not a replacement shape source.
  (e/(p['name']+'-r1-labels.u8.gz')).write_bytes(gzip.compress(labels.tobytes(),mtime=0))
  meta['poses'].append({**p,'parentSHA256':p['sha256'],'sha256':sha(data),'occupied':int((out>0).sum())})
  row={'frame':frame,'pose':p['name'],'R1Occupied':int((source>0).sum()),'R4Occupied':int((out>0).sum()),
   **r2.difference(source,out),'R1Components':connectivity(source),'R4Components':connectivity(out),
   'protectedR1HeadNeckCrestTailFeetDifference':int((source[protected]!=out[protected]).sum()),'operations':ops}
  rows.append(row);print(p['name'],row['R4Occupied'],row['R4Components'][:12],flush=True)
 (assets/'index.json').write_text(json.dumps(meta,indent=2)+'\n');(e/'cell-diff.json').write_text(json.dumps(rows,indent=2)+'\n')
if __name__=='__main__':main()

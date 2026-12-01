"""Verify the static R4 source, preserved cells, lineage and repeated captures."""
import gzip,hashlib,json,subprocess,sys
from pathlib import Path
import numpy as np
from scipy import ndimage
import sculpt
ROOT=sculpt.ROOT;NEW=sculpt.DEST;OLD=sculpt.SRC
sys.path.insert(0,str(ROOT/'scripts/s-pixel/v3'))
from volume import unpack_atlas
def read(p):return json.loads(p.read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def volume(p):return np.frombuffer(gzip.decompress(p.read_bytes()),np.uint8).reshape(128,60,283)
meta=read(NEW/'assets/voxels/index.json');parent=read(OLD/'assets/voxels/index.json')
raw=gzip.decompress((NEW/'assets/voxels/idle.u8.gz').read_bytes());a=volume(OLD/'assets/voxels/idle.u8.gz');b=volume(NEW/'assets/voxels/idle.u8.gz')
ref=ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png'
assert sha(ref.read_bytes())==sculpt.SPEC['referenceSHA256']==meta['referenceSHA256']
assert sha((sculpt.LAB/'v5/reference.png').read_bytes())==sha(ref.read_bytes())
assert meta['shape']==[128,60,283] and meta['frames']==0 and len(meta['poses'])==1 and meta['poses'][0]['name']=='idle'
assert len(list((NEW/'assets/voxels').glob('*.u8.gz')))==1
assert not list(NEW.rglob('run-*')) and not (NEW/'assets/directions.json').exists()
assert meta['parentIndexSHA256']==sha((OLD/'assets/voxels/index.json').read_bytes())
assert meta['anatomySHA256']==sha(Path(__file__).with_name('anatomy.json').read_bytes())
assert sha(raw)==meta['poses'][0]['sha256']
assert meta['poses'][0]['parentSHA256']==parent['poses'][0]['sha256']==sha(a.tobytes())
for key in ['palette','originXYZ','stepXYZ']:assert meta[key]==parent[key]
assert meta['poses'][0]['feet']==parent['poses'][0]['feet']
labels=volume(sculpt.LAB/'reference-v1/evidence/anatomical-regions.u8.gz')
protected=volume(NEW/'evidence/protected-mask.u8.gz')>0
assert np.array_equal(protected,sculpt.protection(a.shape))
assert np.all(protected[volume(OLD/'evidence/protected-mask.u8.gz')>0])
assert np.array_equal(a[sculpt.Y>=315],b[sculpt.Y>=315])
forelimb=np.isin(volume(OLD/'evidence/edit-regions.u8.gz'),[3,7]);assert np.array_equal(a[forelimb],b[forelimb])
assert meta['parentProtectedMaskSHA256']==sha(gzip.decompress((OLD/'evidence/protected-mask.u8.gz').read_bytes()))
assert meta['protectedMaskSHA256']==sha(gzip.decompress((NEW/'evidence/protected-mask.u8.gz').read_bytes()))
assert meta['parentEditRegionsSHA256']==sha(gzip.decompress((OLD/'evidence/edit-regions.u8.gz').read_bytes()))
assert np.array_equal(a[protected],b[protected]) and np.array_equal(a[:20],b[:20])
preserved={}
for name,ids in [('face-and-original-feet',[1]),('neck',[3]),('dorsal-ridges',[10]),('crest',[11]),('tail-axis-and-branches',[12,13])]:
 mask=np.isin(labels,ids);assert np.array_equal(a[mask],b[mask])
 preserved[name]={'cells':int(mask.sum()),'difference':0,'SHA256':sha(b[mask].tobytes())}
reproduced,regions,mask,ops=sculpt.revise(a,protected)
assert np.array_equal(b,reproduced) and np.array_equal(mask,protected)
assert np.array_equal(regions,volume(NEW/'evidence/edit-regions.u8.gz'))
def components(v):
 lab,n=ndimage.label(v>0,np.ones((3,3,3)));sizes=np.bincount(lab.ravel());sizes[0]=0
 small=(lab!=0)&(lab!=np.argmax(sizes));return sorted(sizes[sizes>0].tolist(),reverse=True),small
oldcc,oldsmall=components(a);newcc,newsmall=components(b)
assert np.array_equal(oldsmall,newsmall),'No new detached components are allowed'
assert np.all(labels[newsmall]>=12),'Inherited tiny components belong to protected tail only'
assert not b[-1].any() and not b[:,[0,-1],:].any() and not b[:,:,[0,-1]].any()
ground=(b[:3]>0).any(axis=0);groundlabels,feet=ndimage.label(ground,np.ones((3,3)))
assert feet==4 and np.array_equal(ground,(a[:3]>0).any(axis=0))
contacts=[]
for k in range(1,feet+1):
 points=np.argwhere(groundlabels==k)
 assert ((b[0]>0)&(groundlabels==k)).any()
 contacts.append({'zXIndexMin':points.min(0).tolist(),'zXIndexMax':points.max(0).tolist(),
  'bottomLayerCells':int(((b[0]>0)&(groundlabels==k)).sum())})
stack=read(NEW/'assets/manifest.json');assert len(stack['poses'])==1
assert np.array_equal(unpack_atlas(NEW/'assets',stack['poses'][0],128,meta['shape']),b)
assert np.array_equal(unpack_atlas(NEW/'assets',stack['poses'][0],64,meta['shape'])>0,(b.reshape(64,2,60,283)>0).any(1))
runtime=read(NEW/'assets/runtime/index.json');assert runtime['sourceIndexSHA256']==sha((NEW/'assets/voxels/index.json').read_bytes())
assert runtime['sourcePoseSHA256']==[sha(raw)] and len(runtime['poses'])==1
changes=subprocess.check_output(['git','diff','f6bd24d2b62604cc220437026203209c7344378a','--name-only'],cwd=ROOT,text=True).splitlines()
untracked=subprocess.check_output(['git','ls-files','--others','--exclude-standard'],cwd=ROOT,text=True).splitlines()
assert all(p.startswith(('public/s-pixel-lab/reference-v4/','scripts/s-pixel/reference-v4/')) for p in changes+untracked),changes+untracked
sourcechanges=np.flatnonzero(a.ravel()!=b.ravel())
records=read(NEW/'evidence/cell-change-format.json')
packed=np.frombuffer(gzip.decompress((NEW/'evidence/cell-changes.u32.gz').read_bytes()),dtype='<u4').reshape(-1,4)
assert np.array_equal(packed[:,0],sourcechanges)
assert np.array_equal(packed[:,1],a.ravel()[sourcechanges]) and np.array_equal(packed[:,2],b.ravel()[sourcechanges])
capture=read(NEW/'evidence/capture-settings.json');assert len(capture['rows'])==40
for row in capture['rows']:
 assert sha((NEW/'evidence'/row['file']).read_bytes())==row['sha256']
 assert row['file'].startswith(row['version']+'-') and '/'+row['version']+'/' in row['assetPath']
 if row['version']=='reference-v4':assert row['sourceIndexSHA256']==runtime['sourceIndexSHA256']
 else:assert row['sha256']==sha((OLD/'evidence'/row['file']).read_bytes()),'Preserved R1/R2/R3 renders differ from the R3 submission'
repeat=Path(sys.argv[1]) if len(sys.argv)>1 else None
if repeat:
 rerun=read(repeat/'capture-settings.json')
 assert capture['rows']==rerun['rows'],'Repeated fixed-camera captures differ'
anchors={}
for side in ['near','far']:
 for family in ['F','H']:
  bones=sculpt.rig.BONES[family];points=[sculpt.rig.transform(sculpt.MAPS[side+family+'0'],bones[0])]
  for j in range(3):points.append(sculpt.rig.transform(sculpt.MAPS[side+family+str(j)],bones[j+1]))
  points.append(sculpt.rig.transform(sculpt.MAPS[side+family+'ankle'],bones[4]))
  anchors[side+family]=np.array(points).round(6).tolist()
report={'sourceHEAD':'f6bd24d2b62604cc220437026203209c7344378a','referenceSHA256':sha(ref.read_bytes()),
 'scope':'one idle source only; no run assets, far atlas or race integration',
 'sourceReproductionSHA256':sha(reproduced.tobytes()),'protectedCellsAndCollarDifference':0,'R3ForelimbEditCellsDifference':0,'belowPNG315CellDifference':0,
 'preserved':preserved,'contactBottomLayers':20,'contactCellAndInkDifference':0,
 'fourGroundFootprints':contacts,'contactDefinition':'Actual occupancy in layers 0..2, each footprint reaches layer 0; inherited rig idle contact flags are not used',
 'componentsR3':oldcc,'componentsR4':newcc,'inheritedDetachedTailCells':int(newsmall.sum()),
 'jointAnchorsUnchangedRigPNG':anchors,'oldTrackedAssetsAndCodeUnchanged':True,
 'stack128Difference':0,'stack64OccupancyDifference':0,'runtimeSourceIndexSHA256':runtime['sourceIndexSHA256'],
 'matchedStaticImages':40,'preservedR1R2R3RenderHashesMatchR3Submission':True,'repeatedCaptureBitIdentical':bool(repeat)}
(NEW/'evidence/verification.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS: R3 input, deterministic static R4, protected cells, contacts, no new disconnected cells, source-derived surfaces and matched captures')

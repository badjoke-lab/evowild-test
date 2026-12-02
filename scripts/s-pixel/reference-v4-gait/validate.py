"""Source lineage checks and explicit motion diagnostics (not a quality gate)."""
import gzip,hashlib,json,subprocess,sys
from pathlib import Path
import numpy as np
from scipy import ndimage
from generate import ROOT,LAB,BASE,STATIC,OUT,EXPECTED,volume,sha,read
from r2_sections import rig,X,Y,Z
sys.path.insert(0,str(ROOT/'scripts/s-pixel/v3'))
from volume import unpack_atlas
def cc(v):
 labels,n=ndimage.label(v>0,np.ones((3,3,3)));sizes=np.bincount(labels.ravel());sizes[0]=0
 return labels,sizes,int(np.argmax(sizes))
def coord(x,y,z):return np.array([(502-y)/3.625-.5,(z+90)/3-.5,(x+35)/3-.5])
def invlocal(maps,name):
 m,d=maps[name];a=np.linalg.inv(m)
 return a[0,0]*(X-d[0])+a[0,1]*(Y-d[1]),a[1,0]*(X-d[0])+a[1,1]*(Y-d[1])
meta=read(OUT/'assets/voxels/index.json');parent=read(BASE/'assets/voxels/index.json');stack=read(OUT/'assets/manifest.json');runtime=read(OUT/'assets/runtime/index.json')
assert meta['referenceSHA256']==EXPECTED==sha((ROOT/'art/s-creature/references/00_s_type_modeling_image_v1.png').read_bytes())
assert len(meta['poses'])==25 and meta['frames']==24 and meta['shape']==[128,60,283]
for key in ['palette','originXYZ','stepXYZ','period','stride']:assert meta[key]==parent[key]
assert meta['parentIndexSHA256']==sha((BASE/'assets/voxels/index.json').read_bytes())
assert meta['staticR4SHA256']==sha(volume(STATIC/'assets/voxels/idle.u8.gz').tobytes())==meta['poses'][0]['sha256']
assert runtime['sourceIndexSHA256']==sha((OUT/'assets/voxels/index.json').read_bytes())
assert runtime['sourcePoseSHA256']==[p['sha256'] for p in meta['poses']]
for path,digest in meta['recipeSHA256'].items():assert sha((ROOT/path).read_bytes())==digest,path
rows=[];stretch=[];footrows={name:[] for name in ['nearF','farF','nearH','farH']};detached=[];tailAngles=[]
for i,p in enumerate(meta['poses']):
 f=i-1;a=volume(BASE/'assets/voxels'/p['file']);b=volume(OUT/'assets/voxels'/p['file']);labels=volume(OUT/'evidence'/(p['name']+'-r1-labels.u8.gz'))
 assert sha(a.tobytes())==p['parentSHA256']==parent['poses'][i]['sha256'];assert sha(b.tobytes())==p['sha256'];assert int((b>0).sum())==p['occupied']
 assert p['feet']==parent['poses'][i]['feet']
 assert np.array_equal(unpack_atlas(OUT/'assets',stack['poses'][i],128,meta['shape']),b)
 assert np.array_equal(unpack_atlas(OUT/'assets',stack['poses'][i],64,meta['shape'])>0,(b.reshape(64,2,60,283)>0).any(1))
 protected=ndimage.binary_dilation(np.isin(labels,[1,3,10,11,12,13]),iterations=1)
 assert np.array_equal(a[protected],b[protected]);assert not b[-1].any() and not b[:,[0,-1],:].any() and not b[:,:,[0,-1]].any()
 la,sa,ma=cc(a);lb,sb,mb=cc(b);smallA=(la>0)&(la!=ma);smalls=[]
 for k in np.flatnonzero(sb):
  if k==mb:continue
  pts=np.argwhere(lb==k);c=pts.mean(0);inherited=bool(np.all(smallA[lb==k]))
  item={'cells':int(sb[k]),'inheritedFromR1':inherited,'centerPNG':[float(-35+(c[2]+.5)*3),float(502-(c[0]+.5)*3.625)],'centerNativeZ':float(-90+(c[1]+.5)*3),'boundsYZX':[pts.min(0).tolist(),pts.max(0).tolist()]}
  smalls.append(item)
  if not inherited:detached.append({'frame':f,**item})
 maps,feet=rig.rig(f);dist,nearest=ndimage.distance_transform_edt(b==0,sampling=(3.625,3.96,3),return_indices=True)
 joints=[];feetReport=[]
 for side in ['near','far']:
  for fam in ['F','H']:
   name=side+fam;sign=1 if side=='near' else -1;bones=rig.BONES[fam];zs=[23,22,20,18] if fam=='F' else [25,29,35,40]
   chain=[rig.transform(maps[name+'0'],bones[0])]+[rig.transform(maps[name+str(j)],bones[j+1]) for j in range(3)]
   for j,pt in enumerate(chain):
    index=np.rint(coord(*pt,sign*zs[j])).astype(int);index=np.clip(index,0,np.array(b.shape)-1);ix=tuple(index)
    nearestComponent=int(lb[tuple(nearest[:,*ix])]);gap=0 if j==0 else float(np.linalg.norm(pt-rig.transform(maps[name+str(min(j,2))],bones[j]))) if j<3 else float(np.linalg.norm(pt-rig.transform(maps[name+'ankle'],bones[3])))
    joints.append({'chain':name,'joint':j,'PNG':pt.round(6).tolist(),'anchorGap':gap,'nearestSolidWorldDistance':float(dist[ix]),'attachedToMainComponent':nearestComponent==mb})
   lengths=[float(np.linalg.norm(chain[j+1]-chain[j])/np.linalg.norm(bones[j+1]-bones[j])) for j in range(3)]
   vectors=np.diff(np.array(chain),axis=0);turns=[float(np.degrees(np.arctan2(np.linalg.det(np.stack([u,v])),np.dot(u,v)))) for u,v in zip(vectors,vectors[1:])]
   if f>=0:stretch.append({'frame':f,'chain':name,'segmentLengthRatios':lengths,'signedJointTurnsDegrees':turns})
   x,y=invlocal(maps,name+'ankle');zc=sign*(18 if fam=='F' else 40)
   foot=(y>=448)&(y<=524)&(x>(330 if fam=='F' else 632))&(x<(398 if fam=='F' else 705))&(abs(Z-zc)<19)&(labels==1)
   assert np.array_equal(a[foot],b[foot]);solid=(b>0)&foot;ys=np.where(solid)[0];ground=solid[0]
   fr={'name':name,'rigContact':feet[name]['contact'],'toePNG':feet[name]['toe'],'minimumCellLayer':int(ys.min()) if len(ys) else None,'groundCells':int(ground.sum()),'groundCentroidPNGX':float(X[0][ground].mean()) if ground.any() else None,'cellDifferenceFromR1':0}
   feetReport.append(fr)
   if f>=0:footrows[name].append(fr)
 tm,td=maps['tailStem'];tailKeys=[k for k in maps if k.startswith('tail')]
 if f>=0:
  assert all(np.array_equal(maps[k][0],tm) and np.array_equal(maps[k][1],td) for k in tailKeys)
  tailAngles.append(float(np.degrees(np.arctan2(tm[1,0],tm[0,0]))))
 tailRoot=rig.transform(maps['tailStem'],np.array([525,222]));bodyRoot=rig.transform(maps['barrel'],np.array([525,222]))
 ti=tuple(np.clip(np.rint(coord(*tailRoot,0)).astype(int),0,np.array(b.shape)-1));tailMain=int(lb[tuple(nearest[:,*ti])])==mb
 assert tailMain
 tail={'sourceCellDifferences':int((a[np.isin(labels,[12,13])]!=b[np.isin(labels,[12,13])]).sum()),'rootAnchorGap':float(np.linalg.norm(tailRoot-bodyRoot)),'rootNearestSolidWorldDistance':float(dist[ti]),'rootAttachedToMainComponent':tailMain,'allPennonsShareStemTransform':f>=0}
 rows.append({'frame':f,'pose':p['name'],'mainComponentCells':int(sb[mb]),'R1ComponentSizes':sorted(sa[sa>0].tolist(),reverse=True),'R4ComponentSizes':sorted(sb[sb>0].tolist(),reverse=True),'smallComponents':smalls,'joints':joints,'feet':feetReport,'tail':tail,'protectedR1CellsDifference':0,'stack128Difference':0,'stack64OccupancyDifference':0})
 print('validated',p['name'],flush=True)
slips=[]
for name,fs in footrows.items():
 for f in range(24):
  a,b=fs[f],fs[(f+1)%24]
  if a['rigContact'] and b['rigContact']:
   residual=b['toePNG'][0]-a['toePNG'][0]-meta['stride']/24
   # Ground centroid may shift during toe roll; do not call this foot-anchor slip.
   centroid=None if a['groundCentroidPNGX'] is None or b['groundCentroidPNGX'] is None else b['groundCentroidPNGX']-a['groundCentroidPNGX']-meta['stride']/24
   slips.append({'chain':name,'from':f,'to':(f+1)%24,'compensatedToeShiftPNG':residual,'groundCentroidShiftAfterTravelPNG':centroid})
changes=subprocess.check_output(['git','diff','559ba88dabaf7626f1581bf988c08da1d37caec1','--name-only'],cwd=ROOT,text=True).splitlines()
untracked=subprocess.check_output(['git','ls-files','--others','--exclude-standard'],cwd=ROOT,text=True).splitlines()
assert all(p.startswith(('scripts/s-pixel/reference-v4-gait/','public/s-pixel-lab/reference-v4-gait/')) for p in changes+untracked),changes+untracked
maxstretch=max(stretch,key=lambda r:max(r['segmentLengthRatios']));air=[{'frame':r['frame'],**foot} for r in rows[1:] for foot in r['feet'] if foot['rigContact'] and (foot['minimumCellLayer'] is None or foot['minimumCellLayer']>1)]
extraContact=[{'frame':r['frame'],**foot} for r in rows[1:] for foot in r['feet'] if not foot['rigContact'] and foot['groundCells']>0]
report={'sourceHEAD':'559ba88dabaf7626f1581bf988c08da1d37caec1','referenceSHA256':EXPECTED,'staticR4SHA256':meta['staticR4SHA256'],
 'scope':'independent gait experiment, not production adoption or race integration','allOldTrackedFilesUnchanged':True,
 'staticR2R3R4ReplayBitIdentical':True,'rigAndFootTrajectoryUnchanged':True,'runtimeSourceIndexSHA256':runtime['sourceIndexSHA256'],
 'maximumBoneStretch':maxstretch,'allBoneMeasurements':stretch,'contactToeTravelResidualMaxPNG':max(abs(x['compensatedToeShiftPNG']) for x in slips),
 'contactIntervals':slips,'rigContactsWithoutGroundWithinOneCell':air,'nonContactFeetWithGroundCells':extraContact,
 'tailHingeAnglesDegrees':tailAngles,'maximumTailHingeStepDegrees':float(np.max(np.abs(np.diff(tailAngles+[tailAngles[0]])))),
 'connectivityDefinition':'26-neighbour occupied-cell components; every small component is listed, no minimum size threshold',
 'newDetachedComponents':detached,'poses':rows,
 'qualityDecision':'Review required: inherited rig reach/stretch and folded-joint behaviour are reported; numerical lineage checks do not approve shape quality.'}
(OUT/'evidence/validation.json').write_text(json.dumps(report,indent=2)+'\n')
print('Lineage checks passed; maximum stretch',maxstretch,'new detached components',len(detached),'unsupported contacts',len(air))

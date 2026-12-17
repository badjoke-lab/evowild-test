"""Validate the baked result, separately from exact-phase solver previews."""
import hashlib,gzip,json,sys
from pathlib import Path
import numpy as np
from retarget import O,V,INPUT_HOME,PHASES,BONES,oldrig,periodic24,context,original
from fit import obj_metric,target,angles,unwrap
data=json.loads((V/'index.json').read_text())
prior=json.loads(Path(sys.argv[1]).read_text())
old=INPUT_HOME/'../../reference-v4-gait-ik2/assets/voxels'
assert gzip.decompress((V/'idle.u8.gz').read_bytes())==gzip.decompress((old/'idle.u8.gz').read_bytes())
assert len({p['sha256'] for p in data['poses']})==25
for p in data['poses']:
    raw=gzip.decompress((V/p['file']).read_bytes())
    assert hashlib.sha256(raw).hexdigest()==p['sha256']
    assert len(raw)==128*60*283
tracks={};metrics=[];bones={}
def norm_chain(ch):
    z=np.asarray(ch)-ch[0]
    return z/np.linalg.norm(np.diff(z,axis=0),axis=1).sum()
for k in PHASES:
    q=np.array([r['feet'][k]['joints'] for r in data['poses'][1:]])
    toe=np.array([r['feet'][k]['toe'] for r in data['poses'][1:]])
    ct=np.array([r['feet'][k]['contact'] for r in data['poses'][1:]])
    shift=toe[ct,0]-np.flatnonzero(ct)*original.STRIDE/24
    slip=float(np.ptp(shift));ground=float(np.ptp(toe[ct,1]))
    a=np.array([angles(c) for c in q]); d=np.linalg.norm(np.diff(q,axis=1),axis=2)
    ratio=d/np.linalg.norm(np.diff(BONES[k[-1]][:4],axis=0),axis=1)
    assert np.max(np.abs(ratio-1))<1e-8 and slip<1e-4 and ground<1e-4
    steps=unwrap(np.roll(a,-1,axis=0)-a)
    hinge_step=float(np.degrees(np.abs(unwrap(np.diff(steps,axis=1)))).max())
    assert hinge_step<35.00005, (k,hinge_step)
    clearance=[r['feet'][k]['soleClearanceRigUnits'] for r in data['poses'][1:]]
    assert min(clearance)>-.011
    tracks[k]={'minTemplateCornerGroundClearanceRigUnits':min(clearance),'maxSwingClearanceLiftRigUnits':max(r['feet'][k]['swingClearanceLiftRigUnits'] for r in data['poses'][1:]),'stanceKeys':np.flatnonzero(ct).tolist(),'stanceToeWorldXVariation':slip,'stanceToeGroundYVariation':ground,'boneLengthRatio':[float(ratio.min()),float(ratio.max())],
      'cyclicAdjacentHingeDeltaMaxDeg':hinge_step,'adjacentAngleDeltaMaxDeg':float(np.degrees(np.abs(unwrap(np.roll(a,-1,axis=0)-a))).max()), 'adjacentToeDisplacementMax':float(np.linalg.norm(np.roll(toe,-1,axis=0)-toe,axis=1).max())}
    qc=periodic24(q)
    prev=periodic24([p['feet'][k]['joints'] for p in prior['poses'][1:]])
    for photo in (3,8,10,11):
        f=(photo-1)*24/15
        key=round(f)
        # Same generated pose phase applies to all three comparison builds.
        from retarget import frozen
        om,_=oldrig(key)
        arrays=[frozen.cycle.joints(om,k),prev(key),q[key]]
        obs=target(photo-1,k)
        metrics.append({'sourcePhoto':photo,'displayKey':key,'track':k,
          'angleRmsDeg':{label:obj_metric(val,photo-1,k) for label,val in zip(('ik2','batch002','batch003'),arrays)},
          'normalizedJointPositionRMSE':{label:float(np.sqrt(np.mean(np.sum((norm_chain(val)-norm_chain(obs))**2,axis=1)))) for label,val in zip(('ik2','batch002','batch003'),arrays)}})
flight=[i for i,r in enumerate(data['poses'][1:]) if not any(v['contact'] for v in r['feet'].values())]
out={'phaseTest':'same rounded displayed key in all three builds, geometry measured against requested actual photograph; avoids exact-phase preview-only gate',
     'tracks':tracks,'priorityMetrics':metrics,'candidateFlightKeys':flight,'knownReferenceAirbornePhotos':[2,3,4],
     'idleIdentical':True,'uniqueRunningPoses':24,'knownLimits':'Photo terminal points can be hoof-tip proxies for inferred ankle; sagittal fits have no measured far-side depth, left-right lead identity, or exact per-exposure timing.'}
(O/'validation.json').write_text(json.dumps(out,indent=2)+'\n')
for photo in (3,8,10,11):
 r=[x for x in metrics if x['sourcePhoto']==photo]; print(photo,[{k:round(float(np.mean([x[z][k] for x in r])),3) for k in ('ik2','batch002','batch003')} for z in ('angleRmsDeg','normalizedJointPositionRMSE')])
print(flight)

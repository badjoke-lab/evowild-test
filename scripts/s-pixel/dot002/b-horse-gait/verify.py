import json, numpy as np
from retarget import V,O,rig,oldrig,BONES,PHASES,original,contact,src
d=json.loads((V/'index.json').read_text())
orig=json.loads((O/'../../reference-v4-gait-ik2/assets/voxels/index.json').resolve().read_text())
assert d['poses'][0]['sha256']==orig['poses'][0]['sha256']
assert len({p['sha256'] for p in d['poses']})==25
checks={}
for k in PHASES:
    b=BONES[k[-1]]; stem=np.linalg.norm(np.diff(b[:4],axis=0),axis=1)
    seq=[p['feet'][k] for p in d['poses'][1:]]
    source=[r['frame'] for r in src['frames'] if r['paws'][k]['contact'] is True]
    cycle=[i for i,s in enumerate(seq) if s['contact']]
    lat=np.array([s['joints'] for s in seq])
    step=np.diff(np.concatenate([lat,lat[:1]]),axis=0)
    speed=np.linalg.norm(step,axis=2)
    vec=np.diff(lat,axis=1)
    dirs=np.arctan2(vec[:,:,1],vec[:,:,0])
    angle_step=np.rad2deg(np.angle(np.exp(1j*(np.roll(dirs,-1,axis=0)-dirs))))
    ratios=np.linalg.norm(vec,axis=2)/stem
    assert np.max(np.abs(ratios-1))<1e-8
    xo=[seq[i]['toe'][0]-i*original.STRIDE/24 for i in cycle]
    slip=max(xo)-min(xo); assert slip<1e-8
    checks[k]={'observedContactFrames626':source,'candidateContactSamples0to23':cycle,'rigSpacePlantedToeWorldTravelRange':slip,
      'boneLengthRatioRange':[float(ratios.min()),float(ratios.max())],'maxAttachmentShiftRigUnits':max(s['attachmentShift'] for s in seq),
      'maxAngularInterPoseStepDegrees':float(np.abs(angle_step).max()),'maxJointInterPoseStepRigUnits':float(speed.max()),
      'oldIK2ContactSamples0to23':[i for i in range(24) if oldrig(i)[1][k]['contact']]}
(O/'verification.json').write_text(json.dumps({'legs':checks,'candidateFlightSamples0to23':[i for i,p in enumerate(d['poses'][1:]) if not any(o['contact'] for o in p['feet'].values())],
  'referenceObservedFlightFrames626':[p['frame'] for p in src['frames'] if p['flight'] is True],
  'voxelDepth':128,'staticAssetIdentical':True,'clipRate':'same S setup; each path 24 key poses / .72 s in viewer, video slowdown explicitly labeled',
  'limitations':'2D visual landmarks/near-far correspondence uncertainty; sample contact boundaries approximated; stance lock is rig arithmetic, not pixel-segmented observation; zero slip does not imply loop is visually acceptable'},indent=2)+'\n')

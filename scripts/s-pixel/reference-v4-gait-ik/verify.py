"""Measure both the IK transforms and their actual saved, painted occupancy."""
import json
import sys
import subprocess
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from build import (ASSETS, ORIGINAL, R1, E, ROOT, PARENT, SOURCES, gait, motion, PHASES,
                   BONES, foot_cells, X, Y, Z)
sys.path.insert(0,str(ROOT/'scripts/s-pixel/v3'))
from volume import unpack_atlas

BASE = '0a25ba548c400b9834ffbd2ee47f1868847f5c0c'
meta = gait.read(ASSETS/'voxels/index.json')
runtime = gait.read(ASSETS/'runtime/index.json')
stacks = gait.read(ASSETS/'manifest.json')
prior = gait.read(ORIGINAL/'evidence/validation.json')
assert meta['referenceSHA256']==gait.EXPECTED==gait.sha(gait.REF.read_bytes())
assert meta['previousGaitIndexSHA256']==gait.sha((ORIGINAL/'assets/voxels/index.json').read_bytes())
assert meta['parentIndexSHA256']==gait.sha((R1/'assets/voxels/index.json').read_bytes())
for k in ['period','stride','palette','shape','originXYZ','stepXYZ','frames']:
    assert meta[k]==PARENT[k]==SOURCES[k]
for path,digest in meta['recipeSHA256'].items():
    assert gait.sha((ROOT/path).read_bytes())==digest,path
assert runtime['sourceIndexSHA256']==gait.sha((ASSETS/'voxels/index.json').read_bytes())
assert runtime['sourcePoseSHA256']==[p['sha256'] for p in meta['poses']]
assert len(meta['poses'])==25 and len(set(runtime['sourcePoseSHA256']))==25
assert (ASSETS/'voxels/idle.u8.gz').read_bytes()==(gait.STATIC/'assets/voxels/idle.u8.gz').read_bytes()
files = subprocess.check_output(['git','diff','--name-only',BASE],cwd=ROOT,text=True).splitlines()
assert all(p.startswith(('scripts/s-pixel/reference-v4-gait-ik/','public/s-pixel-lab/reference-v4-gait-ik/')) for p in files)


def connected(v):
    lab,_ = ndimage.label(v!=0,np.ones((3,3,3)))
    sizes = np.bincount(lab.ravel())[1:]
    main = lab==sizes.argmax()+1
    return main, sorted(sizes.tolist(),reverse=True)


def pelvis(v,maps):
    # Highest lateral pelvis cell in the barrel frame. The tail is excluded
    # by its narrow inner root and the x stop before the lateral pennons.
    m,d = maps['barrel']
    mask = (v>0)&(abs(Z)>=19.5)&(X>410)&(X<600)
    x,y = m.T @ (np.array([X[mask],Y[mask]])-d[:,None])
    return float(y[(x>=460)&(x<565)].min())


def measure_chain(name,maps,tree):
    fam=name[-1]
    bones=BONES[fam]
    z=np.array([23,22,20,18] if fam=='F' else [25,29,35,40])*(1 if name.startswith('near') else -1)
    joints=[motion.transform(maps[name+'0'],bones[0])]
    gaps=[]
    for i in range(3):
        end=motion.transform(maps[name+str(i)],bones[i+1])
        next_key=str(i+1) if i<2 else 'ankle'
        gaps.append(float(np.linalg.norm(end-motion.transform(maps[name+next_key],bones[i+1]))))
        joints.append(end)
    joints=np.array(joints)
    seg=np.diff(joints,axis=0)
    ratios=np.linalg.norm(seg,axis=1)/np.linalg.norm(np.diff(bones[:4],axis=0),axis=1)
    angles=np.degrees(np.diff(np.unwrap(np.arctan2(seg[:,1],seg[:,0]))))
    dist,_=tree.query(np.column_stack([joints,z*1.32]))
    assert max(gaps)<1e-7 and np.max(abs(ratios-1))<1e-7
    assert np.max(abs(angles))<125 and np.sign(angles[0])==(1 if fam=='F' else -1) and angles[0]*angles[1]<0
    assert dist.max()<9,(name,dist)
    return dict(joints=joints.tolist(),ratios=ratios.tolist(),turns=angles.tolist(),
                maxGap=max(gaps),jointDistanceToMain=dist.tolist())


rows=[]
for i,p in enumerate(meta['poses']):
    f=i-1
    v=gait.volume(ASSETS/'voxels'/p['file'])
    assert p['sha256']==gait.sha(v.tobytes()) and int((v>0).sum())==p['occupied']
    assert np.array_equal(unpack_atlas(ASSETS,stacks['poses'][i],128,meta['shape']),v)
    assert np.array_equal(unpack_atlas(ASSETS,stacks['poses'][i],64,meta['shape'])>0,(v.reshape(64,2,60,283)>0).any(1))
    if f<0:
        continue
    assert not (v[-1].any() or v[:,[0,-1]].any() or v[:,:,[0,-1]].any())
    prev=gait.volume(ORIGINAL/'assets/voxels'/p['file'])
    base=gait.volume(R1/'assets/voxels'/p['file'])
    assert gait.sha(base.tobytes())==p['parentSHA256']==SOURCES['poses'][i]['sha256']
    assert gait.sha(prev.tobytes())==p['previousGaitSHA256']==PARENT['poses'][i]['sha256']
    lab=gait.volume(ORIGINAL/'evidence'/(p['name']+'-r1-labels.u8.gz'))
    keep=np.isin(lab,[3,10,11,12,13])|((lab==1)&(Y<300))
    assert np.array_equal(v[keep],base[keep])
    main,sizes=connected(v)
    oldmain,_=connected(prev)
    small=(v!=0)&~main
    assert not (small&((prev==0)|oldmain)).any(),(f,sizes)
    tree=cKDTree(np.column_stack([X[main],Y[main],Z[main]*1.32]))
    maps,feet=motion.rig(f)
    assert feet==p['feet']
    chains={}
    sole=np.zeros_like(v[0],bool)
    for n in PHASES:
        chain=measure_chain(n,maps,tree)
        fp=foot_cells(n,maps)
        mask=fp>0
        assert np.array_equal(v[mask],fp[mask]) and main[mask].all(),(f,n)
        ground=mask[0]
        assert not (sole&ground).any()
        sole|=ground
        contact=feet[n]['contact']
        assert feet[n]['toe'][0]==PARENT['poses'][i]['feet'][n]['toe'][0]
        assert contact==PARENT['poses'][i]['feet'][n]['contact']
        chain.update(contact=contact,toe=feet[n]['toe'],lowestLayer=int(np.where(mask)[0].min()),
                     groundCells=int(ground.sum()),centroidX=float(X[0][ground].mean()) if ground.any() else None)
        chains[n]=chain
    assert np.array_equal(sole,v[0]!=0)
    priorlegs=[leg for leg in prior['allBoneMeasurements'] if leg['frame']==f]
    prevfeet=prior['poses'][i]['feet']
    row=dict(frame=f,beforeMax=max(max(leg['segmentLengthRatios']) for leg in priorlegs),
             afterMax=max(max(leg['ratios']) for leg in chains.values()),
             beforeMismatch=sum(bool(leg['groundCells'])!=leg['rigContact'] for leg in prevfeet),
             afterMismatch=sum(bool(leg['groundCells'])!=leg['contact'] for leg in chains.values()),
             beforePelvisY=pelvis(prev,maps),afterPelvisY=pelvis(v,maps),
             previousTurns={leg['chain']:leg['signedJointTurnsDegrees'] for leg in priorlegs},
             chains=chains,componentSizes=sizes,additionalDetachedCells=int((small&~(prev>0)).sum()),
             changedHeadNeckSpineTailCells=int((base[keep]!=v[keep]).sum()))
    rows.append(row)

slips=[]
for i,row in enumerate(rows):
    for n,a in row['chains'].items():
        b=rows[(i+1)%24]['chains'][n]
        a['nextTurnStep']=float(np.max(abs(np.subtract(a['turns'],b['turns']))))
        if a['contact'] and b['contact']:
            step=meta['stride']/24
            slips.append(dict(frame=i,chain=n,toe=b['toe'][0]-a['toe'][0]-step,
                              centroid=b['centroidX']-a['centroidX']-step))
summary=dict(beforeMax=max(r['beforeMax'] for r in rows),afterMax=max(r['afterMax'] for r in rows),
             beforeMismatch=sum(r['beforeMismatch'] for r in rows),afterMismatch=sum(r['afterMismatch'] for r in rows),
             beforeTurn=max(abs(a) for r in rows for turns in r['previousTurns'].values() for a in turns),
             afterTurn=max(abs(a) for r in rows for leg in r['chains'].values() for a in leg['turns']),
             maxTurnStep=max(leg['nextTurnStep'] for r in rows for leg in r['chains'].values()),
             stanceCount=sum(leg['contact'] for r in rows for leg in r['chains'].values()),
             maxAnchorResidual=max(abs(s['toe']) for s in slips),maxGroundCentroidResidual=max(abs(s['centroid']) for s in slips),
             maxJointDistance=max(max(leg['jointDistanceToMain']) for r in rows for leg in r['chains'].values()),
             beforePelvisYRange=np.ptp([r['beforePelvisY'] for r in rows]).item(),
             afterPelvisYRange=np.ptp([r['afterPelvisY'] for r in rows]).item())
print(summary,flush=True)
assert summary['beforeMismatch']==9 and summary['afterMismatch']==0 and summary['stanceCount']==28
assert summary['maxAnchorResidual']<1e-6 and summary['maxGroundCentroidResidual']<=3
(E/'validation.json').write_text(json.dumps(dict(base=BASE,referenceSHA256=gait.EXPECTED,
    sourceIndexSHA256=runtime['sourceIndexSHA256'],summary=summary,poses=rows,contactIntervals=slips),indent=2)+'\n')

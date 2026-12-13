"""Independent half-pose volume and quarter-pose kinematic checks, including 23→00."""
import json
import numpy as np
from scipy.ndimage import map_coordinates
from audit_ik2 import (inspect, movement, peaks, turns, motion, ik, PHASES, FORE, BONES,
                    gait, ASSETS, E, meta, depth_map)


def kinematics():
    rows=[]
    for i in range(96):
        f=i/4
        m,feet=motion.rig(f)
        old,old_feet=ik.rig(f)
        assert old_feet==feet
        legs={}
        for name in PHASES:
            now=motion.joints(m,name)
            prev=motion.joints(old,name)
            ref=np.linalg.norm(np.diff(BONES[name[-1]][:4],axis=0),axis=1)
            ratios=np.linalg.norm(np.diff(now,axis=0),axis=1)/ref
            assert np.max(abs(ratios-1))<1e-7
            assert np.max(abs(turns(now)))<125 and np.all(turns(now)*turns(prev)>0)
            if name not in FORE:
                assert np.array_equal(now,prev)
            legs[name]=dict(joints=now.tolist(),oldJoints=prev.tolist(),turns=turns(now).tolist(),
                            oldTurns=turns(prev).tolist(),ratios=ratios.tolist(),**feet[name])
        rows.append(dict(frame=f,chains=legs))
    peak=peaks(rows)
    for name in FORE:
        for key in ['maxTravel','maxSecondDifference','maxAngleStep']:
            assert np.all(np.array(peak[name]['joints'][key])[:2]<np.array(peak[name]['oldJoints'][key])[:2])
    print('quarter steps',peak['nearF'],peak['farF'],flush=True)
    return dict(step=.25,peaks=peak,poses=rows)


def fields(v,m):
    # Each patch is sampled in its moving R4 cross-section frame, not
    # the fixed camera. Local height is the last occupied signed Z.
    result={'side':v.any(axis=1),'front':v.any(axis=2)}
    for side,sign in [('near',1),('far',-1)]:
        z=depth_map(v,sign)
        for name,key,box in [
            ('Shoulder',side+'Shoulder',(265,242,322,266)),
            ('Chest','barrel',(330,274,372,298)),
            ('Pelvis','barrel',(496,238,540,266))]:
            l,t,r,b=box
            local=np.mgrid[l:r:2,t:b:2].reshape(2,-1)
            mat,d=m[key]
            x,y=mat@local+d[:,None]
            result[side+name]=map_coordinates(z,[(502-y)/3.625-.5,(x+35)/3-.5],order=1)
    return result


def change(a,b):
    result={}
    for k,x in a.items():
        y=b[k]
        if x.dtype==bool:
            result[k+'XorOverUnion']=float((x^y).sum()/(x|y).sum())
        else:
            d=abs(x-y)
            result[k]=dict(mean=float(d.mean()),p95=float(np.percentile(d,95)),
                           maximum=float(d.max()),missing=int((y==0).sum()))
    return result


def main():
    fine=kinematics()
    (E/'quarter-steps.json').write_text(json.dumps(fine,indent=2)+'\n')
    saved=gait.read(E/'validation.json')['poses']
    half,patches=[],[]
    for i,row in enumerate(saved):
        p=ASSETS/'voxels'/meta['poses'][i+1]['file']
        v=gait.volume(p)
        patches.append(fields(v,motion.rig(i)[0]))
        half.append(row)
        v=gait.volume(E/'midpoints'/f'{i:02d}-half.u8.gz')
        half.append(inspect(i+.5,v))
        patches.append(fields(v,motion.rig(i+.5)[0]))
    for i,row in enumerate(half):
        for n,a in row['chains'].items():
            assert a['joints']==fine['poses'][i*2]['chains'][n]['joints']
        row['nextFields']=change(patches[i],patches[(i+1)%48])
        if i%2==0:
            row['nextKeyFields']=change(patches[i],patches[(i+2)%48])
    slips=movement(half)
    assert max(abs(s['anchor']) for s in slips)<1e-6
    summary=dict(step=.5,peaks=peaks(half),poses=half,contactIntervals=slips,
        maxCentroidResidual=max(abs(s['foot']) for s in slips),
        maxOldCentroidResidual=max(abs(s['oldFoot']) for s in slips),
        mismatches=sum(a['contact']!=bool(a['foot']['groundCells']) for row in half for a in row['chains'].values()))
    (E/'half-steps.json').write_text(json.dumps(summary,indent=2)+'\n')
    print('half steps',summary['maxOldCentroidResidual'],summary['maxCentroidResidual'],summary['mismatches'])


if __name__=='__main__':
    main()

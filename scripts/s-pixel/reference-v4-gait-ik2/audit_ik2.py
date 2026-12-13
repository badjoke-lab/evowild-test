"""Measure both the IK transforms and their actual saved, painted occupancy."""
import json
import sys
import subprocess
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from bake_candidate import ASSETS, E, ROOT, PARENT, SOURCE, gait, prior, X, Y, Z
import cycle as motion
from cycle import BONES, PHASES, ik, FORE
from sections import axes, depth_map, body_lock, sole
sys.path.insert(0,str(ROOT/'scripts/s-pixel/v3'))
from volume import unpack_atlas

BASE = 'e69c04206bc138a118d13e43b3d545984f5e5f03'
meta = gait.read(ASSETS/'voxels/index.json')
runtime = gait.read(ASSETS/'runtime/index.json')
stacks = gait.read(ASSETS/'manifest.json')
assert meta['referenceSHA256']==gait.EXPECTED==gait.sha(gait.REF.read_bytes())
assert meta['ik1IndexSHA256']==gait.sha((SOURCE/'index.json').read_bytes())
for k in ['period','stride','palette','shape','originXYZ','stepXYZ','frames']:
    assert meta[k]==PARENT[k]
for path,digest in meta['recipeSHA256'].items():
    assert gait.sha((ROOT/path).read_bytes())==digest,path
assert runtime['sourceIndexSHA256']==gait.sha((ASSETS/'voxels/index.json').read_bytes())
assert runtime['sourcePoseSHA256']==[p['sha256'] for p in meta['poses']]
assert len(meta['poses'])==25 and len(set(runtime['sourcePoseSHA256']))==25
assert (ASSETS/'voxels/idle.u8.gz').read_bytes()==(gait.STATIC/'assets/voxels/idle.u8.gz').read_bytes()
files = subprocess.check_output(['git','diff','--name-only',BASE],cwd=ROOT,text=True).splitlines()
assert all(p.startswith(('scripts/s-pixel/reference-v4-gait-ik2/','public/s-pixel-lab/reference-v4-gait-ik2/')) for p in files)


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



def footprint(fp):
    contact=fp[0]!=0
    traces=[]
    for z in np.where(contact.any(axis=1))[0]:
        x=X[0,z][contact[z]].astype(float)
        assert np.all(np.diff(x)==3)
        traces.append([int(z),len(x),float(x.min()),float(x.max())])
    return dict(groundCells=int(contact.sum()),traces=traces,
                centroidX=float(X[0][contact].mean(dtype=float)) if traces else None,
                centroidZ=float(Z[0][contact].mean(dtype=float)*1.32) if traces else None,
                unsupported=int((contact&(fp[1]==0)).sum()))


def turns(chain):
    seg=np.diff(chain,axis=0)
    return np.degrees(np.diff(np.unwrap(np.arctan2(seg[:,1],seg[:,0]))))


def profile(v,maps,n):
    # Sample the outermost occupied cell along the humerus centre line.
    t,w=axes(maps,n)
    z=depth_map(v,1 if n.startswith('near') else -1)
    return [float(z.flat[np.argmin((t-j)**2+w*w)]) for j in range(10,56,5)]


def inspect(f,v,old=None):
    main,sizes=connected(v)
    small=(v!=0)&~main
    assert not (v[-1].any() or v[:,[0,-1]].any() or v[:,:,[0,-1]].any())
    maps,feet=motion.rig(f)
    previous,prior_feet=ik.rig(f)
    assert prior_feet==feet
    for key in previous:
        if key not in {n+str(k) for n in FORE for k in range(3)}:
            assert all(np.array_equal(a,b) for a,b in zip(previous[key],maps[key]))
    if old is not None:
        oldmain,_=connected(old)
        assert not (small&((old==0)|oldmain)).any(),(f,sizes)
        lock=body_lock(maps)
        assert np.array_equal(v.transpose(0,2,1)[lock],old.transpose(0,2,1)[lock])
        edited=(old!=v)&(Y<494.75)
        assert not (edited&(X>=400)).any()
        # Also check the swept hind shanks where they pass forward of x=400.
        for name,sign in [('nearH',1),('farH',-1)]:
            joints=motion.joints(maps,name)
            path=np.concatenate([np.linspace(a,b,50) for a,b in zip(joints,joints[1:])])
            changed=edited&(Z*sign>0)
            xy=np.column_stack([X[changed],Y[changed]])
            assert not (cKDTree(path).query(xy)[0]<38).any()
        assert pelvis(old,maps)==pelvis(v,maps)
    tree=cKDTree(np.column_stack([X[main],Y[main],Z[main]*1.32]))
    union=np.zeros_like(v[0],bool)
    chains={}
    for n in PHASES:
        a=measure_chain(n,maps,tree)
        prev=motion.joints(previous,n)
        contact=feet[n]['contact']
        fp=sole(n,maps,contact)
        fp0=prior.foot_cells(n,previous)
        mask=fp!=0
        assert np.array_equal(v[mask],fp[mask]) and main[mask].all(),(f,n)
        if old is not None:
            assert np.array_equal(old[fp0!=0],fp0[fp0!=0])
        assert not (union&mask[0]).any()
        union|=mask[0]
        assert bool(mask[0].any())==contact,(f,n)
        ground,baseline=footprint(fp),footprint(fp0)
        assert ground['unsupported']==baseline['unsupported'],(f,n)
        assert [r[:2] for r in ground['traces']]==[r[:2] for r in baseline['traces']]
        if contact:
            assert ground['groundCells']==(26 if n in FORE else 50)
        a.update(contact=contact,toe=feet[n]['toe'],lowestLayer=int(np.where(mask)[0].min()),
                 oldJoints=prev.tolist(),oldTurns=turns(prev).tolist(),oldFoot=baseline,foot=ground)
        if n in FORE:
            a['outerZ']=profile(v,maps,n)
            if old is not None:
                a['oldOuterZ']=profile(old,previous,n)
        chains[n]=a
    assert np.array_equal(union,v[0]!=0)
    return dict(frame=f,chains=chains,componentSizes=sizes,pelvisY=pelvis(v,maps),
                sha256=gait.sha(v.tobytes()))


def movement(rows):
    slips=[]
    for row,brow in zip(rows,rows[1:]+rows[:1]):
        for n,a in row['chains'].items():
            b=brow['chains'][n]
            a['next']={k:np.subtract(b[k],a[k]).tolist() for k in ['turns','oldTurns','joints','oldJoints']}
            if not (a['contact'] and b['contact']):
                continue
            step=meta['stride']/len(rows)
            s=dict(frame=row['frame'],to=brow['frame'],chain=n,anchor=b['toe'][0]-a['toe'][0]-step)
            for key in ('foot','oldFoot'):
                aa,bb=a[key],b[key]
                assert aa['centroidZ']==bb['centroidZ']
                s[key]=bb['centroidX']-aa['centroidX']-step
                # Endpoint displacement of each contiguous planted strip.
                s[key+'Rows']=[q[2]-p[2]-step for p,q in zip(aa['traces'],bb['traces'])]
            slips.append(s)
    return slips


def peaks(rows):
    result={}
    for n in PHASES:
        leg=[row['chains'][n] for row in rows]
        result[n]={}
        for k,kt in [('joints','turns'),('oldJoints','oldTurns')]:
            pos=np.array([a[k] for a in leg])
            angle=np.array([a[kt] for a in leg])
            result[n][k]=dict(maxAngleStep=abs(motion.delta(angle)).max(0).tolist(),
                maxTravel=np.linalg.norm(motion.delta(pos),axis=2).max(0).tolist(),
                maxSecondDifference=np.linalg.norm(motion.delta(motion.delta(pos)),axis=2).max(0).tolist())
    return result


def keys():
    rows=[]
    for i,p in enumerate(meta['poses']):
        v=gait.volume(ASSETS/'voxels'/p['file'])
        assert p['sha256']==gait.sha(v.tobytes()) and int((v>0).sum())==p['occupied']
        assert np.array_equal(unpack_atlas(ASSETS,stacks['poses'][i],128,meta['shape']),v)
        assert np.array_equal(unpack_atlas(ASSETS,stacks['poses'][i],64,meta['shape'])>0,(v.reshape(64,2,60,283)>0).any(1))
        if i==0:
            continue
        old=gait.volume(SOURCE/p['file'])
        assert gait.sha(old.tobytes())==p['ik1SHA256']==PARENT['poses'][i]['sha256']
        assert p['feet']==PARENT['poses'][i]['feet']==motion.rig(i-1)[1]
        rows.append(inspect(i-1,v,old))
    slips=movement(rows)
    peak=peaks(rows)
    for n in FORE:
        for metric in ['maxAngleStep','maxSecondDifference','maxTravel']:
            for j in range(2):
                assert peak[n]['joints'][metric][j]<peak[n]['oldJoints'][metric][j]
        def drop(key):
            sections=np.array([r['chains'][n][key][:6] for r in rows])
            return float(-np.diff(sections,axis=1).min())
        assert drop('outerZ')<=3 and drop('outerZ')<drop('oldOuterZ')
    step=rows[17]['chains']['nearF']['next']
    assert abs(step['turns'][0])<abs(step['oldTurns'][0])
    legs=[a for r in rows for a in r['chains'].values()]
    assert sum(a['contact'] for a in legs)==28
    assert max(abs(s['anchor']) for s in slips)<1e-7
    assert max(abs(s['oldFoot']) for s in slips)==2.25
    assert max(abs(s['foot']) for s in slips)<=.750001
    summary=dict(peaks=peak,stanceCount=sum(a['contact'] for a in legs),
        maxJointDistance=max(max(a['jointDistanceToMain']) for a in legs),
        maxLengthError=max(max(abs(np.subtract(a['ratios'],1))) for a in legs),
        mismatches=sum(a['contact']!=bool(a['foot']['groundCells']) for a in legs),
        maxContactResidual={k:max(abs(s[k]) for s in slips) for k in ['anchor','foot','oldFoot']},
        maxIndividualRowResidual=max(abs(x) for s in slips for x in s['footRows']),
        maxAttachmentShift=max(np.linalg.norm(np.subtract(a['joints'][0],a['oldJoints'][0])) for a in legs))
    print(summary,flush=True)
    (E/'validation.json').write_text(json.dumps(dict(base=BASE,referenceSHA256=gait.EXPECTED,
        sourceIndexSHA256=runtime['sourceIndexSHA256'],summary=summary,poses=rows,contactIntervals=slips),indent=2)+'\n')


if __name__=='__main__':
    keys()

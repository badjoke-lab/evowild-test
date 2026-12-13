"""Generate IK2 under a new namespace. Fractional poses are evaluation-only."""
import argparse
import copy
import gzip
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import cycle
from cycle import HERE, PHASES, FORE
from sections import body_lock, sole, taper
import build as prior
from build import ROOT, gait, r2, depth, X, Y, Z

OUT=gait.LAB/'reference-v4-gait-ik2'
E=OUT/'evidence'
ASSETS=OUT/'assets'
SOURCE=prior.ASSETS/'voxels'
PARENT=gait.read(SOURCE/'index.json')


def configure():
    prior.configure()
    # Only the new offline process sees these rig bindings.
    r2.rig=depth.rig=cycle


def fractional_base(f,maps):
    # Re-evaluate the original anatomical sections at the half step. R1's
    # authored head detail is sampled in the face frame of the rest source.
    seed=np.zeros_like(prior.REST)
    m,d=maps['face']
    u,v=X[:,0]-d[0],Y[:,0]-d[1]
    x,y=m[0,0]*u+m[1,0]*v,m[0,1]*u+m[1,1]*v
    r,c=np.where((x<174)&(y>184)&(y<244)&(x>0))
    iy=np.rint((502-y[r,c])/3.625-.5).astype(int)
    ix=np.rint((x[r,c]+35)/3-.5).astype(int)
    seed[r,:,c]=np.where(prior.REST_LABELS[iy,:,ix]==1,prior.REST[iy,:,ix],0)
    source,_,labels=gait.r1.revise(seed,f)
    return source,labels


def evaluate(f):
    is_key=float(f).is_integer()
    maps,feet=cycle.rig(f)
    if is_key:
        i=int(f)+1
        p=PARENT['poses'][i]
        base=gait.volume(prior.R1/'assets/voxels'/p['file'])
        assert gait.sha(base.tobytes())==p['parentSHA256']
        labels=gait.volume(prior.ORIGINAL/'evidence'/(p['name']+'-r1-labels.u8.gz')).copy()
        previous=gait.volume(SOURCE/p['file'])
        assert gait.sha(previous.tobytes())==p['sha256']
    else:
        base,labels=fractional_base(f,maps)
    candidate=base.copy()
    remove=np.isin(labels,[4,5,6])|((labels==1)&(Y>300))
    candidate[remove]=labels[remove]=0
    protected=labels>0
    for name in PHASES:
        prior.shaft(candidate,labels,name,maps,protected)
    for name in PHASES:
        fp=sole(name,maps,feet[name]['contact'])
        mask=fp>0
        candidate[mask]=fp[mask]
        labels[mask]=1
    v2,_,keep,_=r2.revise(candidate,labels,f)
    v3,regions,_,_=depth.revise(v2,keep,gait.SPECS[3],f,3)
    out,_,_,_=depth.revise(v3,keep|np.isin(regions,[3,7]),gait.SPECS[4],f,4)
    if is_key:
        lock=body_lock(maps)
        np.copyto(out,previous,where=lock[:,None,:])
    fitted=out.copy()
    taper(out,maps,keep)
    assert np.array_equal(out[keep],candidate[keep])
    raw=out.tobytes()
    if not is_key:
        # These arrays live outside assets and are never indexed by the viewer.
        (E/'midpoints'/f'{int(f):02d}-half.u8.gz').write_bytes(gzip.compress(raw,mtime=0))
        print(f,'evaluation',flush=True)
        return
    assert feet==p['feet']
    (ASSETS/'voxels'/p['file']).write_bytes(gzip.compress(raw,mtime=0))
    meta={**p,'sha256':gait.sha(raw),'ik1SHA256':p['sha256'],'occupied':int((out>0).sum())}
    stats=dict(frame=f,components=gait.connectivity(out),versusIK1=r2.difference(previous,out),
               humeralSectionOnly=r2.difference(fitted,out))
    print(p['name'],stats,flush=True)
    return meta,stats


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--probe',type=float,nargs='+')
    parser.add_argument('--midpoints',action='store_true')
    opt=parser.parse_args()
    assert gait.sha(gait.REF.read_bytes())==gait.EXPECTED
    (ASSETS/'voxels').mkdir(parents=True,exist_ok=True)
    (E/'midpoints').mkdir(parents=True,exist_ok=True)
    frames=opt.probe or [i+0.5 if opt.midpoints else i for i in range(24)]
    with ProcessPoolExecutor(2,initializer=configure) as pool:
        rows=list(pool.map(evaluate,frames))
    if opt.probe or opt.midpoints:
        return
    meta=copy.deepcopy(PARENT)
    (ASSETS/'voxels/idle.u8.gz').write_bytes((SOURCE/'idle.u8.gz').read_bytes())
    meta['poses']=[PARENT['poses'][0]]+[r[0] for r in rows]
    meta.update(revision='reference-v4-gait-ik2',shapeInput='R4 IK1 with cyclic forelimb fit, humeral stations and balanced sole sampling',
                ik1IndexSHA256=gait.sha((SOURCE/'index.json').read_bytes()))
    for path in (HERE/'cycle.py',HERE/'sections.py',Path(__file__)):
        meta['recipeSHA256'][str(path.relative_to(ROOT))]=gait.sha(path.read_bytes())
    (ASSETS/'voxels/index.json').write_text(json.dumps(meta,indent=2)+'\n')
    (E/'cell-diff.json').write_text(json.dumps([r[1] for r in rows],indent=2)+'\n')


if __name__=='__main__':
    main()

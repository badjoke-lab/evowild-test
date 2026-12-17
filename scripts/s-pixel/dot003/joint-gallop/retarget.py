"""Retarget ordinal NGA hoof landmarks into the frozen, rigid-link S voxel rig."""
import copy,gzip,hashlib,json,math,sys,os
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.interpolate import CubicSpline
ROOT=Path(__file__).resolve().parents[4]
BASE=ROOT/'scripts/s-pixel'
sys.path[:0]=[str(BASE/'reference-v4-gait-ik2'),str(BASE/'reference-v4-gait-ik'),str(BASE/'reference-v4-gait'),str(BASE)]
import bake_candidate as frozen
from cycle import ik, PHASES, BONES
from sections import sole,taper
O=ROOT/'public/s-pixel-lab/dot003/joint-gallop'
INPUT_HOME=O
O=Path(os.environ.get('EVO_OUT',O))
V=O/'poses'
src=json.loads((INPUT_HOME/'source626.json').read_text())
frames=src['frames'][:15]
oldrig=frozen.cycle.rig
original=ik.original
PK=15
def periodic(data):
    a=np.asarray(data); return CubicSpline(np.arange(PK+1),np.concatenate([a,a[:1]]),bc_type='periodic')
H=periodic([(r['trunk']['hipHeightNorm']+r['trunk']['shoulderHeightNorm'])/2 for r in frames])
P=periodic([r['trunk']['pitchDeg'] for r in frames])
N=periodic([(r['landmarksPx']['neck'][1]-r['landmarksPx']['head'][1])/r['trunk']['lengthPx'] for r in frames])
contact={'nearH':(4.5,6.5),'farH':(5.5,8.5),'nearF':(7.5,10.5),'farF':(10.5,13.5)}
obs={}
for k in PHASES:
    ax=np.array([[r['paws'][k]['xNorm'],r['paws'][k]['yNorm']] for r in frames])
    obs[k]=periodic(ax),float(np.mean(ax[:,0]))
from fit import solve,CONTACT,obj_metric,target,angles
from functools import lru_cache

def context(frame):
    maps,feet=oldrig(frame)
    t=frame*PK/24
    body_angle=float(np.clip(np.radians(float(P(t)))*.55,-.16,.16))
    bob=float(np.clip((.68-H(t))*72,-14,13))
    v=original.vec
    # The gathered phase visibly lifts the barrel; these rig-space offsets
    # are model assumptions, not measured millimeter distances.
    bob-=7*max(0,math.cos(math.tau*(t-1.8)/PK))**5
    body=original.rigid(v(409,253),v(409,253+bob),body_angle)
    oldbody=maps['barrel']
    D=body[0]@oldbody[0].T; T=body[1]-D@oldbody[1]
    maps={k:(D@m,D@d+T) for k,(m,d) in maps.items()}
    for k in maps:
        if k in ('face','neck') or k.startswith(('crest','cue','ear')):
            maps[k]=original.rigid(v(256,250),original.transform(body,v(256,250)),body_angle+float(np.clip((N(t)-.17)*.36,-.12,.12)))
    return maps,body,body_angle

def endpoints(k,frames):
    b=BONES[k[-1]]
    lo,hi=CONTACT[k]; mid=(lo+hi)/2
    # Match sampled running rhythm at the existing single-S stride with exact
    # stance world locks. Bound the placement to this S anatomy.
    correction={'nearF':-2,'farF':-27,'nearH':-20,'farH':-32}[k]
    anchor=(289 if k[-1]=='F' else 588)+correction
    times=np.array(frames)*PK/24
    olds=[];roots=[];offsets=[];stance=[];pitch=[]
    for frame,t in zip(frames,times):
        data,_,_=context(frame)
        _,body,_=context(frame)
        old,_=oldrig(frame)
        olds.append(frozen.cycle.joints(old,k))
        root=original.transform(body,b[0])
        planted=lo<=t<=hi
        phase=(t-lo)%PK
        q=0 if planted else (phase-(hi-lo))/(PK-(hi-lo))
        a=0 if planted else .27*math.sin(math.tau*q)*math.sin(math.pi*q)
        offset=b[4]-b[3]
        R=original.rigid(b[4],b[4],a)[0]
        roots.append(root); offsets.append(R@offset); pitch.append(a)
        stance.append([anchor+(t-mid)*original.STRIDE/PK,502.])
    chain,toe,st=solve(k,times,np.array(roots), olds,np.array(offsets),np.array(stance), np.linalg.norm(np.diff(b[:4],axis=0),axis=1),loop=len(frames)==24)
    return chain,toe,st,pitch

@lru_cache
def fit_all(frames):
    return {k:endpoints(k,frames) for k in PHASES}

@lru_cache
def sole_geometry(k):
    vox,(R0,d0)=frozen.prior.TEMPLATES[k]
    iy,iz,ix=np.nonzero(vox)
    return np.column_stack([(ix+.5)*3-35,502-(iy+.5)*3.625]),R0,d0

def sole_bottom(k,foot):
    src,R0,d0=sole_geometry(k)
    R1,d1=foot
    new=(src-d0)@R0@R1.T+d1
    return float(new[:,1].max()+np.abs((R1@R0.T)[1])@np.array([1.5,1.8125]))

def rig(frame):
    if frame<0:return oldrig(frame)
    maps,body,body_angle=context(frame)
    feet={}
    i=int(frame)
    assert i==frame
    for k,(chain,toe,st,pitch) in fit_all(tuple(range(24))).items():
        b=BONES[k[-1]]
        limb=chain[i].copy(); tip=toe[i].copy()
        foot=original.rigid(b[4],tip,pitch[i])
        lift=0 if st[i] else max(0.,sole_bottom(k,foot)-501.88)
        assert lift<3.01, (frame,k,lift)
        limb[:,1]-=lift; tip[1]-=lift
        foot=original.rigid(b[4],tip,pitch[i])
        clear=502-sole_bottom(k,foot)
        assert clear>-.011,(frame,k,clear)
        for j in range(3):maps[k+str(j)]=original.between(*b[j:j+2],*limb[j:j+2])
        for field in ('ankle','inner','outer'):maps[k+field]=foot
        ang=math.atan2(maps[k+'0'][0][1,0],maps[k+'0'][0][0,0])
        maps[k[:-1]+('Shoulder' if k[-1]=='F' else 'Hip')]=original.rigid(b[0],limb[0],body_angle+(.23 if k[-1]=='F' else .82)*(ang-body_angle))
        feet[k]={'contact':bool(st[i]),'toe':tip.tolist(),'joints':limb.tolist(),'sourceOrdinal':frame*PK/24+1,'sourceDirectionRmsDeg':obj_metric(limb,frame*PK/24,k),'swingClearanceLiftRigUnits':lift,'soleClearanceRigUnits':clear}
    return maps,feet

def key_report(priorPath):
    # Fit exact source landmarks first, before starting the whole stride.
    f=tuple((n-1)*24/15 for n in (3,8,10,11))
    res=fit_all(f)
    prior=json.loads(Path(priorPath).read_text())['poses'][1:]
    rows=[]
    for i,frame in enumerate(f):
        old,_=oldrig(frame)
        for k,item in res.items():
            prev=periodic24([p['feet'][k]['joints'] for p in prior])(frame)
            t=frame*PK/24
            rows.append(dict(photo=int(round(t+1)),limb=k,old=obj_metric(frozen.cycle.joints(old,k),t,k),batch002=obj_metric(prev,t,k),new=obj_metric(item[0][i],t,k),
              source=target(t,k).tolist(),oldChain=frozen.cycle.joints(old,k).tolist(),batch002Chain=prev.tolist(),newChain=item[0][i].tolist()))
    (O/'keyframes.json').write_text(json.dumps(rows,indent=2)+'\n')
    for n in (3,8,10,11):
        q=[r for r in rows if r['photo']==n]
        print(n,{m:round(float(np.mean([r[m] for r in q])),2) for m in ('old','batch002','new')},flush=True)

def periodic24(a):
    x=np.asarray(a);return CubicSpline(np.arange(25),np.concatenate([x,x[:1]]),bc_type='periodic')
def configure():
    frozen.configure()
    frozen.r2.rig=frozen.depth.rig=sys.modules[__name__]
    from types import SimpleNamespace
    frozen.gait.r1.motion=SimpleNamespace(**{**vars(original),"rig":rig})
def make(f):
    maps,feet=rig(f)
    p=frozen.PARENT['poses'][f+1]
    candidate,labels=frozen.fractional_base(f,maps)
    remove=np.isin(labels,[4,5,6])|((labels==1)&(frozen.Y>300))
    candidate[remove]=labels[remove]=0
    protected=labels>0
    for k in PHASES:frozen.prior.shaft(candidate,labels,k,maps,protected)
    for k in PHASES:
        fp=sole(k,maps,feet[k]['contact']); mask=fp>0
        candidate[mask]=fp[mask];labels[mask]=1
    v2,_,keep,_=frozen.r2.revise(candidate,labels,f)
    v3,regions,_,_=frozen.depth.revise(v2,keep,frozen.gait.SPECS[3],f,3)
    out,_,_,_=frozen.depth.revise(v3,keep|np.isin(regions,[3,7]),frozen.gait.SPECS[4],f,4)
    taper(out,maps,keep)
    p=frozen.PARENT['poses'][f+1]
    raw=out.tobytes(); (V/p['file']).write_bytes(gzip.compress(raw,mtime=0))
    print(f,'done',flush=True)
    return {**p,'sha256':hashlib.sha256(raw).hexdigest(),'feet':feet,'occupied':int((out>0).sum())}
if __name__=='__main__':
    if '--keyframes' in sys.argv:
        key_report(sys.argv[sys.argv.index('--keyframes')+1]);sys.exit()
    if '--patch-clearance' in sys.argv:
        plan=json.loads((V/'index.json').read_text())
        assert len(plan['poses'])==25
        cached={}
        for k in PHASES:
            lo,hi=CONTACT[k];times=np.arange(24)*PK/24
            rec=[p['feet'][k] for p in plan['poses'][1:]]
            st=np.array([r['contact'] for r in rec])
            assert np.array_equal(st,(lo<=times)&(times<=hi))
            q=np.where(st,0,(((times-lo)%PK)-(hi-lo))/(PK-(hi-lo)))
            pitch=.27*np.sin(math.tau*q)*np.sin(math.pi*q)
            cached[k]=(np.array([r['joints'] for r in rec]),np.array([r['toe'] for r in rec]),st,pitch)
        fit_all=lambda steps: cached
        configure()
        rows=[]
        for f,row in enumerate(plan['poses'][1:]):
            feet=rig(f)[1]
            if any(x['swingClearanceLiftRigUnits']>1e-8 for x in feet.values()):
                row=make(f)
            else:
                assert all(np.allclose(feet[k]['joints'],row['feet'][k]['joints'],atol=1e-6) for k in PHASES)
                row['feet']=feet
            rows.append(row)
        plan['poses']=[plan['poses'][0],*rows]
        (V/'index.json').write_text(json.dumps(plan,indent=2)+'\n')
        (O/'cyclic-fit.json').write_text(json.dumps([{'frame':f,'feet':r['feet']} for f,r in enumerate(rows)],indent=2)+'\n')
        sys.exit()
    fit_all(tuple(range(24)))
    V.mkdir(parents=True,exist_ok=True)
    old=frozen.ASSETS/'voxels'
    meta=copy.deepcopy(json.loads((old/'index.json').read_text()))
    (V/'idle.u8.gz').write_bytes((old/'idle.u8.gz').read_bytes())
    with ProcessPoolExecutor(5,initializer=configure) as pool: rows=list(pool.map(make,range(24)))
    meta['poses']=[meta['poses'][0],*rows]
    meta['revision']='joint-angle-retarget-626-experiment'
    (V/'index.json').write_text(json.dumps(meta,indent=2)+'\n')

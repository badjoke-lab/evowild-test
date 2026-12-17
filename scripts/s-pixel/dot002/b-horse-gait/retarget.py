"""Retarget ordinal NGA hoof landmarks into the frozen, rigid-link S voxel rig."""
import copy,gzip,hashlib,json,math,sys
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
O=ROOT/'public/s-pixel-lab/dot002/b-horse-gait'
V=O/'poses'
src=json.loads((O/'source626.json').read_text())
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
def rig(frame):
    maps,feet=oldrig(frame)
    if frame<0:return maps,feet
    t=frame*PK/24
    body_angle=np.clip(np.radians(float(P(t)))*.38,-.13,.13)
    bob=float(np.clip((.68-H(t))*46,-10,10))
    v=original.vec
    body=original.rigid(v(409,253),v(409,253+bob),body_angle)
    oldbody=maps['barrel']
    D=body[0]@oldbody[0].T; T=body[1]-D@oldbody[1]
    maps={k:(D@m,D@d+T) for k,(m,d) in maps.items()}
    for k in maps:
        if k in ('face','neck') or k.startswith(('crest','cue','ear')):
            maps[k]=original.rigid(v(256,250),original.transform(body,v(256,250)),body_angle+float(np.clip((N(t)-.17)*.25,-.09,.09)))
    for k in PHASES:
        family,side=k[-1],k[:-1]; b=BONES[family]; curve,center=obs[k]; lo,hi=contact[k]; planted=lo<=t<=hi
        anchor=(290 if family=='F' else 602)
        # Lock stance world X with the inherited S stride and retarget observed
        # swing X/Y separately. Cubic blend at the ordinal contact boundaries.
        mid=(lo+hi)/2
        anchor-=38*(float(curve(mid)[0])-center)
        phase=(t-lo)%PK
        stanceX=lambda u:anchor+(u-mid)*original.STRIDE/PK
        if planted: x,y,pitch=stanceX(t),502.,0.
        else:
            q=(phase-(hi-lo))/(PK-(hi-lo)); w=math.sin(math.pi*q)**1.15
            a=(1-q)*stanceX(hi)+q*stanceX(lo)
            x=a+w*(anchor-62*(float(curve(t)[0])-center)-a)
            y=502-max(8*w,float(np.clip(curve(t)[1],0,.45))*122*w)
            pitch=.35*math.sin(math.tau*q)*w
        toe=v(x,y);foot=original.rigid(b[4],toe,pitch); ankle=original.transform(foot,b[3])
        root=original.transform(body,b[0])
        lengths=np.linalg.norm(np.diff(b[:4],axis=0),axis=1)
        turns=np.array([0.,1.,.32])*(1 if family=="F" else -1)
        low=abs(lengths@np.exp(1j*turns*np.radians(124)))+.05
        adjusted=not planted and np.linalg.norm(ankle-root)<low
        if adjusted:
            need=np.sqrt(max(0.,low**2-(ankle[0]-root[0])**2))
            toe[1]+=max(0.,need-(ankle[1]-root[1]))
            foot=original.rigid(b[4],toe,pitch);ankle=original.transform(foot,b[3])
        # Smoothly preserve anatomy rather than accepting unreachable horse endpoints.
        direction=ankle-root; d=np.linalg.norm(direction); cap=np.linalg.norm(np.diff(b[:4],axis=0),axis=1).sum()-4
        shift=direction/d*max(0,d-cap)
        root+=shift
        chain=ik.solve(root,ankle,family,0)
        for i in range(3): maps[k+str(i)]=original.between(*b[i:i+2],*chain[i:i+2])
        for field in ('ankle','inner','outer'): maps[k+field]=foot
        ang=math.atan2(maps[k+'0'][0][1,0],maps[k+'0'][0][0,0])
        maps[side+('Shoulder' if family=='F' else 'Hip')]=original.rigid(b[0],root,body_angle+(.23 if family=='F' else .82)*(ang-body_angle))
        feet[k]={'contact':bool(planted),'toe':toe.tolist(),'joints':chain.tolist(),'reachAdjusted':bool(adjusted),'attachmentShift':float(np.linalg.norm(shift)),'sourceOrdinal':t+1,'sourceHoofNorm':curve(t).tolist()}
    return maps,feet
def configure():
    frozen.configure()
    frozen.r2.rig=frozen.depth.rig=sys.modules[__name__]
    from types import SimpleNamespace
    frozen.gait.r1.motion=SimpleNamespace(**{**vars(original),"rig":rig})
def make(f):
    maps,feet=rig(f)
    p=frozen.PARENT['poses'][f+1]
    existing=V/p['file']
    if '--reuse-unaffected' in sys.argv and existing.exists() and not any(k['reachAdjusted'] for k in feet.values()):
        raw=gzip.decompress(existing.read_bytes())
        return {**p,'sha256':hashlib.sha256(raw).hexdigest(),'feet':feet,'occupied':int(np.count_nonzero(np.frombuffer(raw,dtype=np.uint8)))}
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
    V.mkdir(parents=True,exist_ok=True)
    old=frozen.ASSETS/'voxels'
    meta=copy.deepcopy(json.loads((old/'index.json').read_text()))
    (V/'idle.u8.gz').write_bytes((old/'idle.u8.gz').read_bytes())
    with ProcessPoolExecutor(5,initializer=configure) as pool: rows=list(pool.map(make,range(24)))
    meta['poses']=[meta['poses'][0],*rows]
    meta['revision']='photo-retarget-626-experiment'
    (V/'index.json').write_text(json.dumps(meta,indent=2)+'\n')

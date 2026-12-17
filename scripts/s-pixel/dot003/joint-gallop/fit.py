"""Bounded landmark- and angle-constrained lateral retargeting of Muybridge 626."""
import json,sys,os
from pathlib import Path
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import minimize
P=Path(__file__).resolve().parents[4]
O=P/'public/s-pixel-lab/dot003/joint-gallop'
F=json.loads((O/'source626.json').read_text())['frames'][:15]
N=15; SCALE=234.
KEYS=('nearF','farF','nearH','farH')
# #1/5/15 are uncertain; transition bounds are modeling choices.
CONTACT={'nearH':(4.2,6.55),'farH':(5.65,8.7),'nearF':(7.65,10.7),'farF':(10.7,14.25)}
def periodic(a):
    x=np.asarray(a);return CubicSpline(np.arange(16),np.concatenate([x,x[:1]]),bc_type='periodic')
def unit(a):return np.stack([np.cos(a),np.sin(a)],axis=-1)
def normalize(x):return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-8)
def unwrap(a):return np.angle(np.exp(1j*a))
def chain_curve(k):
    data=np.array([[point if point is not None else [np.nan,np.nan] for point in r['paws'][k]['chainFixedScale']] for r in F],float)*-1
    for j in range(4):
        good=np.isfinite(data[:,j,0]); x=np.flatnonzero(good); y=data[good,j]
        data[~good,j]=np.column_stack([np.interp(np.flatnonzero(~good),x,y[:,i],period=15) for i in (0,1)])
    return periodic(data)
CURVE={k:chain_curve(k) for k in KEYS}
# Removing hip translation preserves signed sagittal offsets and actual measured
# orientations while allowing the S rig's different leg lengths.
def target(t,k):
    x=CURVE[k](t);return x-x[:1]
def angles(row):
    a=np.diff(row,axis=0)
    return np.arctan2(a[:,1],a[:,0])
def obj_metric(chain,t,k):
    a=angles(chain); b=angles(target(t,k))
    return float(np.sqrt(np.mean(np.rad2deg(unwrap(a-b))**2)))
def solve(k,times,roots,oldchains,foot_offsets,stance_targets,lengths,loop=False):
    st=np.array([CONTACT[k][0]<=t<=CONTACT[k][1] for t in times])
    tar=np.array([target(t,k) for t in times])
    dirs=normalize(np.diff(tar,axis=1)); aa=np.arctan2(dirs[:,:,1],dirs[:,:,0])
    baseline=np.array([angles(chain) for chain in oldchains])
    base=aa+unwrap(baseline-aa)
    target_points=tar[:,1:]*SCALE
    def data(v):
        a=v.reshape(-1,3); d=unit(a)
        j=np.cumsum(d*lengths[None,:,None],axis=1)
        toe=roots+j[:,-1]+foot_offsets
        return a,d,j,toe
    def loss(v):
        a,d,j,toe=data(v)
        # All projected joints inform the fit; the second hinge is not
        # reconstructible from a hoof coordinate alone.
        err=(d-dirs)*np.array([1.0,1.10,1.05])[None,:,None]
        loss=5*np.sum(err**2)+.7*np.sum((unwrap(np.diff(a,axis=1)-np.diff(aa,axis=1)))**2)
        loss+=.8*np.sum(((j-target_points)/85)**2)+.025*np.sum(unwrap(a-base)**2)
        if loop:
            vel=unwrap(np.roll(a,-1,axis=0)-a)
            acc=unwrap(np.roll(vel,-1,axis=0)-vel)
            loss+=2.2*np.sum(vel**2)+2.1*np.sum(acc**2)
        return loss
    def ground(v):
        a,d,j,toe=data(v)
        return 500.0-toe[~st,1]
    cons=[{'type':'ineq','fun':ground}] if np.any(~st) else []
    if st.any():
        cons.append({'type':'eq','fun':lambda v: (data(v)[3][st]-stance_targets[st]).ravel()/70})
    # No continuous reversal of a link: a segment can point horizontally
    # during the fold, but cannot spear back up through its own attachment.
    cons.append({'type':'ineq','fun':lambda v: data(v)[1][:,:,1].ravel()+.30})
    if loop and os.getenv('EVO_SMOOTH_MODE','1')=='1':
        def limit(v):
            a=data(v)[0]
            step=unwrap(np.roll(a,-1,axis=0)-a)
            hinge=unwrap(np.diff(step,axis=1))
            return np.r_[np.radians(35)-np.abs(step).ravel(),np.radians(35)-np.abs(hinge).ravel()]
        cons.append({'type':'ineq','fun':limit})
    for initial in (base,aa,(base+aa)/2):
        res=minimize(loss,initial.ravel(),method='SLSQP',constraints=cons,options={'maxiter':450,'ftol':2e-8})
        a,d,j,toe=data(res.x)
        if res.success and (not st.any() or np.max(np.abs(toe[st]-stance_targets[st]))<2e-5) and np.min(toe[:,1])>340:
            chain=np.concatenate([roots[:,None],roots[:,None]+j],axis=1)
            return chain,toe,st
    raise RuntimeError((k,res.message, np.max(np.abs(toe[st]-stance_targets[st])) if st.any() else None))

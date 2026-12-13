"""Cyclic fixed-length forelimb fit. All positions are in the original rig plane."""
from pathlib import Path
import sys

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'reference-v4-gait-ik'))
import motion as ik
from motion import BONES, PHASES, transform, original, N

FORE = ('nearF', 'farF')
LENGTH = np.linalg.norm(np.diff(BONES['F'][:4], axis=0), axis=1)


def joints(maps, name):
    bones = BONES[name[-1]]
    return np.array([transform(maps[name+'0'], bones[0])] +
                    [transform(maps[name+str(i)], bones[i+1]) for i in range(3)])


def delta(a):
    return np.roll(a, -1, axis=0)-a


def backwards(angles, ankle):
    segments = np.stack((np.cos(angles),np.sin(angles)), axis=-1)*LENGTH[:,None]
    return ankle[...,None,:] - np.cumsum(segments[...,::-1,:],axis=-2)[...,::-1,:]


def fit(name):
    reference = np.array([joints(ik.rig(i)[0],name) for i in range(N)])
    directions = np.diff(reference,axis=1)
    angles = np.unwrap(np.arctan2(directions[:,:,1],directions[:,:,0]),axis=0)
    # Limit the shoulder slide independently for each limb. Smoothing the
    # elbow alone can otherwise transfer a jerk to the far shoulder.
    def shoulder_motion(points):
        velocity=delta(points[:,0])
        return np.stack([np.linalg.norm(v,axis=1) for v in (velocity,delta(velocity))])
    limits=.92*shoulder_motion(reference).max(axis=1,keepdims=True)
    def residual(x):
        a = x.reshape(N,3)
        positions = backwards(a,reference[:,3])
        turn = np.degrees(np.diff(a,axis=1))
        speed = delta(turn)
        # Retain scapular attachment and the original action, and spread the
        # release of the elbow across the cycle instead of hitting a reach stop.
        return np.concatenate([
            ((positions-reference[:,:3]) / np.array([3.2,5.,6.])[:,None]).ravel(),
            (delta(delta(positions)) / np.array([1.6,3.3,5.])[:,None]).ravel(),
            (4*np.maximum(0.,shoulder_motion(positions)-limits)).ravel(),
            ((a-angles)/.16).ravel(), (delta(speed)/6).ravel(),
            (np.maximum(0.,np.abs(speed)-15)/1.7).ravel()
        ])
    result=least_squares(residual,angles.ravel(),ftol=1e-10,xtol=1e-10)
    assert result.success
    a=result.x.reshape(N,3)
    root=backwards(a,reference[:,3])[:,0]
    def periodic(values):
        return CubicSpline(np.arange(N+1),np.vstack([values,values[0]]),bc_type='periodic')
    return periodic(a),periodic(root)


CURVES={name:fit(name) for name in FORE}


def sample_angles(name,frame,ankle):
    directions,roots=CURVES[name]
    a=directions(frame)
    if float(frame).is_integer():
        return a
    # Offline probes only. The inherited toe clearance switches on as soon
    # as contact ends. A cubic angle curve alone would transmit that entire
    # step to the shoulder. Project the root error back to small rotations,
    # damping the proximal link more than the distal link. The ankle stays
    # fixed and the final angles are evaluated with the exact link lengths.
    error=roots(frame)-backwards(a,ankle)[0]
    jacobian=np.stack((np.sin(a),-np.cos(a)))*LENGTH
    bends=np.diff(np.eye(3),axis=0)
    penalty=16.5**2*(np.diag([1.5,1.,.75])+.35*bends.T@bends)
    return a+np.linalg.solve(jacobian.T@jacobian+penalty,jacobian.T@error)


def rig(frame):
    maps, feet = ik.rig(frame)
    if frame < 0:
        return maps, feet
    for name in FORE:
        ankle = transform(maps[name+'ankle'], BONES['F'][3])
        chain = np.vstack((backwards(sample_angles(name,frame,ankle),ankle),ankle))
        for j in range(3):
            maps[name+str(j)] = original.between(*BONES['F'][j:j+2],*chain[j:j+2])
    # The original shoulder surface transform, depth anchors, rear legs,
    # contact flags, ankle rotations and toe positions are deliberately fixed.
    return maps, feet

"""An isolated three-link solver for the existing S gait, in PNG rig units."""
import math
from pathlib import Path
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE.parent/'reference-v4-gait'))
import bake as original

BONES = original.BONES
transform = original.transform
PHASES = original.PHASES
N = original.NFRAMES


def solve(root, ankle, family, phase):
    """Bend elbow/wrist or stifle/hock in opposite directions, without axial scale."""
    lengths = np.linalg.norm(np.diff(BONES[family][:4], axis=0), axis=1)
    reach = np.linalg.norm(ankle - root)
    axis = math.atan2(*(ankle - root)[::-1])
    # Distribute flexion between the two hinges. Fixed signs throughout the loop
    # prevent a second, reflected IK solution from being picked during recovery.
    ratio = .68 + .34*math.sin(math.pi*phase)**2 if family == 'F' else .98
    turns = np.array([0., 1., 1.-ratio]) * (1 if family == 'F' else -1)
    def vector(bend):
        return lengths @ np.exp(1j*turns*bend)
    lo, hi = 0., math.radians(124)
    assert abs(vector(hi)) <= reach <= lengths.sum(), (family, reach)
    for _ in range(48):
        angle = (lo+hi)/2
        if abs(vector(angle)) > reach:
            lo = angle
        else:
            hi = angle
    angles = axis - np.angle(vector(angle)) + turns*angle
    segments = lengths[:,None] * np.column_stack([np.cos(angles),np.sin(angles)])
    joints = np.vstack([root,root+np.cumsum(segments,axis=0)])
    assert np.linalg.norm(joints[-1]-ankle)<1e-8
    return joints


def rig(frame):
    maps, feet = original.rig(frame)
    if frame < 0:
        return maps, feet
    body_angle = math.atan2(maps['barrel'][0][1,0],maps['barrel'][0][0,0])
    for name, delay in PHASES.items():
        fam, side = name[-1], name[:-1]
        bones = BONES[fam]
        p = (frame/N - delay) % 1
        q = max(0., (p-original.DUTY)/(1-original.DUTY))
        envelope = math.sin(math.pi*q)
        # Fixed soles in stance. In flight, turn the toes back before reach.
        pitch = -.75*math.sin(math.tau*q)*envelope**.8 - .08*envelope**2
        toe = np.array(feet[name]['toe'])
        root = transform(maps[name+'0'], bones[0])
        if q:
            # Preserve horizontal travel. Keep the lowest corner of a rotating
            # R1 sole clear of the entire bottom voxel layer.
            lift = (38 if fam=='F' else 48)*envelope**1.35
            clearance = 5.5 + max(-18*math.sin(pitch),36*math.sin(pitch))
            toe[1] = 502-max(lift,clearance)
            ankle = transform(original.rigid(bones[4],toe,pitch),bones[3])
            # Leave enough span for a readable fold. Only recovery height varies.
            span = (145-11*envelope**2 if fam=='F' else 168)
            dy = math.sqrt(max(0.,span**2-(ankle[0]-root[0])**2))
            toe[1] += max(0.,root[1]+dy-ankle[1])
        foot = original.rigid(bones[4],toe,pitch)
        ankle = transform(foot,bones[3])
        # A small shoulder slide keeps a bend at maximum extension.
        direction = ankle-root
        d = np.linalg.norm(direction)
        maximum = np.linalg.norm(np.diff(bones[:4],axis=0),axis=1).sum()-5.
        root = root + direction/d * max(0.,d-maximum)
        joints = solve(root,ankle,fam,q)
        for i in range(3):
            maps[name+str(i)] = original.between(*bones[i:i+2],*joints[i:i+2])
        for key in ('ankle','inner','outer'):
            maps[name+key] = foot
        delta = maps[name+'0'][0]
        rotation = math.atan2(delta[1,0],delta[0,0])
        shell = 'Shoulder' if fam=='F' else 'Hip'
        fraction = .23 if fam=='F' else .82
        maps[side+shell] = original.rigid(bones[0],root,body_angle+fraction*(rotation-body_angle))
        feet[name]['toe'] = toe.tolist()
    return maps, feet


def hip_local(maps, name, X, Y):
    """Bind the iliac rim to the barrel, transitioning to thigh rotation below it."""
    def inverse(key):
        m, d = maps[key]
        return m[0,0]*(X-d[0])+m[1,0]*(Y-d[1]),m[0,1]*(X-d[0])+m[1,1]*(Y-d[1])
    bx, by = inverse('barrel')
    hx, hy = inverse(name)
    weight = np.clip((by-224)/72,0,1)
    weight = weight*weight*(3-2*weight)
    return bx+(hx-bx)*weight, by+(hy-by)*weight

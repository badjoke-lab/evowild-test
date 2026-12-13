"""Local humeral depth profile and balanced sampling of planted voxel soles."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from cycle import BONES, FORE
import build as prior
from r2_sections import X, Y, Z

# Distance from shoulder, centre offset tangential to the shell, leading and
# trailing half-widths, radial depth at the crown and both return edges.
STATIONS = np.array([
    [ 5,  4, 20, 19, 43, 31, 33],
    [12,  3, 21, 19, 43, 32, 31],
    [21,  2, 20, 18, 40, 31, 29],
    [29,  1, 19, 17, 40, 30, 28],
    [38, -1, 17, 15, 41, 29, 27],
    [46, -2, 14, 14, 39, 27, 26],
    [53, -1, 12, 11, 36, 26, 25],
    [59,  0, 10, 10, 33, 24, 24],
],float)
PROFILE = PchipInterpolator(STATIONS[:,0],STATIONS[:,1:])


def axes(maps,name):
    a,b=BONES['F'][:2]
    m,d=maps[name+'0']
    ux,uy=m@((b-a)/np.linalg.norm(b-a))
    x,y=m@a+d
    dx,dy=X[:,0]-x,Y[:,0]-y
    return ux*dx+uy*dy,uy*dx-ux*dy


def body_lock(maps):
    m,d=maps['barrel']
    u,v=X[:,0]-d[0],Y[:,0]-d[1]
    x,y=m[0,0]*u+m[1,0]*v,m[0,1]*u+m[1,1]*v
    # No edits above the shoulder return or within the medial costal field.
    return (y<=289)|((x>=322)&(y<=313))


def depth_map(v,sign):
    return np.where(v>0,Z*sign,0).max(axis=1)


def taper(v,maps,protected):
    # Re-seat the surface instead of applying an extra band of solid ink.
    for name,sign in zip(FORE,[1,-1]):
        t,w=axes(maps,name)
        offset,front,back,crown,leading,trailing=PROFILE(np.clip(t,5,59)).transpose(2,0,1)
        q=(w-offset)/np.where(w<offset,front,back)
        edge=np.where(q<0,leading,trailing)
        target=edge+(crown-edge)*np.sqrt(np.maximum(0.,1-q*q))
        # A shallow return on the trailing side keeps two differently
        # inclined faces visible. There is no cut across the entire arm.
        target-=2.6*np.exp(-((q-.57)/.16)**2-((t-24)/14)**2)
        old=depth_map(v,sign)
        fade=np.clip(np.minimum.reduce([(t-5)/10,(59-t)/10,(1-abs(q))/.34]),0,1)
        valid=(fade>0)&(old>19)&~body_lock(maps)
        mix=fade*fade*(3-2*fade)
        cap=old+(target-old)*mix
        # Move the existing three-cell shell with its surface. The deep
        # material remains intact. Both additions and removals are possible.
        idx=np.nonzero(valid)
        for iy,ix in zip(*idx):
            row=v[iy,:,ix]
            z=Z[iy,:,ix]*sign
            top=int(np.argmax(z==old[iy,ix]))
            dst=int(np.argmax(np.where(z<=cap[iy,ix],z,-np.inf)))
            move=(dst-top)*sign
            if move==0:
                continue
            saved=row.copy()
            domain=(z>15)&~protected[iy,:,ix]
            if move<0:
                row[domain&(z>z[dst])]=0
            else:
                row[domain&(z>z[top])&(z<=z[dst])]=saved[top-2*sign] or saved[top]
            for k in range(3):
                j=dst-k*sign
                if domain[j] and saved[top-k*sign]:
                    row[j]=saved[top-k*sign]


def sole(name,maps,contact):
    out=prior.foot_cells(name,maps)
    if not contact:
        return out
    # A planted foot is a translation of a level R1 template. Quantize its
    # contiguous contact rows separately. The same row always has the same
    # threshold in foot-local coordinates, even across the loop boundary.
    rest,(_,offset)=prior.TEMPLATES[name]
    rot,pos=maps[name+'ankle']
    assert np.allclose(rot,np.eye(2)) and abs(pos[1]-offset[1])<1e-6
    travel=(pos[0]-offset[0])/3
    traces=np.flatnonzero(rest[0].any(axis=1))
    order=[0,1] if len(traces)==2 else [0,2,3,1]
    if name.startswith('far'):
        traces=traces[::-1]
    for rank,i in enumerate(order):
        z=traces[i]
        step=int(np.floor(travel+(rank+.5)/len(traces)))
        # Carry the same offset into the supporting layer so that a toe
        # never acquires an extra unsupported edge at a rounding boundary.
        out[:2,z]=np.roll(rest[:2,z],step,axis=1)
    return out

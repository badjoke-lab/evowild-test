"""Measure oriented cuts through the actual indexed LOD triangles."""
import numpy as np
from build import STEP,ORIGIN,chain,part,LEGS


def cut(v,t,center,axis,lateral):
    # Intersect oriented edges with the plane. The original winding gives
    # a directed 2D segment on each crossing triangle. Opposing duplicates
    # cancel and a flat fold has zero area even if indices are connected.
    dx = v[:,:2]-center
    along = dx@axis
    across = dx@np.array([-axis[1],axis[0]])
    cross = t[(along[t].min(1)<0)&(along[t].max(1)>=0)]
    a = cross.ravel()
    b = np.roll(cross,-1,axis=1).ravel()
    def intersect(up):
        take = (along[a]<0 if up else along[a]>=0)&(along[b]>=0 if up else along[b]<0)
        i,j = a[take],b[take]
        yz = np.c_[across,v[:,2]]
        return yz[i]+(yz[j]-yz[i])*(along[i]/(along[i]-along[j]))[:,None]
    u,w = intersect(True),intersect(False)
    # A cut can also cross other legs and the tail. Follow the complete
    # contour at the requested shank rather than cropping individual faces.
    links = {}
    for i,(p,q) in enumerate(zip(u,w)):
        for pt in (p,q):
            links.setdefault(tuple(pt.round(5)),[]).append(i)
    mid = (u+w)*.5
    dist = np.linalg.norm(mid-[0,lateral],axis=1)
    todo = list(np.flatnonzero(dist<16))
    seen = set()
    while todo:
        i = todo.pop()
        if i in seen:
            continue
        seen.add(i)
        for pt in (u[i],w[i]):
            todo.extend(links[tuple(pt.round(5))])
    use = sorted(seen)
    u,w = u[use],w[use]
    closed = sorted(map(tuple,np.round(u,5)))==sorted(map(tuple,np.round(w,5)))
    area = abs(np.sum(u[:,0]*w[:,1]-u[:,1]*w[:,0]))*.5
    return dict(area=round(float(area),4) if closed else None,faces=cross[use].tolist(),
                endPoints=np.round(u,4).tolist(),closed=closed)


def profiles(data,pose,level):
    raw,t = part(data,pose,level)
    v = raw/64*STEP+ORIGIN
    result = {}
    for n in LEGS:
        _,_,hock,ankle=chain(pose,n)
        delta=ankle-hock
        axis=delta/np.linalg.norm(delta)
        samples=[]
        for f in np.arange(15,86,5):
            z = (24 if n.endswith('F') else 50)*(1 if n.startswith('near') else -1)
            s=cut(v,t,hock+delta*(f/100),axis,z)
            samples.append(s['area'])
        result[n]=samples
    return result

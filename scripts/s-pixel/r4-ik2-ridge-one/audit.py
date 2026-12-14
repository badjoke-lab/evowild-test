"""Measure feet against the actual track, camera and S-only colour changes."""
from pathlib import Path
from functools import lru_cache
from collections import Counter
import gzip
import json
import hashlib
import os
import numpy as np
from PIL import Image

LAB=Path(__file__).resolve().parents[3]/'public/s-pixel-lab'
E=LAB/'r4-ik2-ridge-one/evidence'
CACHE=Path(os.environ.get('RIDGE_ONE_CACHE','/tmp/evowild-ik-ridge-one'))
load=lambda f:json.loads(f.read_text())
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
source=load(E/'sources.json')
game=load(E/'game.json')
road=load(E/'road.json')
rig=load(LAB/'reference-v4-gait-ik2/evidence/validation.json')['poses']
rows=game['approach']+game['samples']
WH=np.array(game['versions'][0]['raster'])
legs=['nearF','farF','nearH','farH']
vertices=np.array(road['position']).reshape(-1,3)
tri=vertices[np.array(road['indices']).reshape(-1,3)]
normal=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
assert road['frontOnly'] and np.all(normal[:,1]<0) and np.allclose(vertices[:,1],.03)
assert np.array_equal(np.array(road['matrix']).reshape(4,4),np.eye(4))
ROAD=vertices[0,1]
GROUND=road['terrainY']


def in_road(p):
    # Point inside a projected triangle iff its three edge tests have one sign.
    t=tri[:,:,[0,2]]
    a=np.roll(t,-1,axis=1)-t
    b=p[[0,2]]-t
    c=a[:,:,0]*b[:,:,1]-a[:,:,1]*b[:,:,0]
    return bool(np.any(np.all(c>=0,axis=1)|np.all(c<=0,axis=1)))


def project(d,p):
    clip=np.array(d['vp']).reshape(4,4).T@np.r_[p,1]
    return (.5+clip[:2]/clip[3]*[.5,-.5])*WH


def world(d,x,y,z):
    c,s=-np.array(d['direction'])
    return np.array(d['base'])+d['unit']*np.array([c*x-s*z,y,s*x+c*z])


@lru_cache(None)
def package(key):
    a=LAB/source[key]['revision']/'assets'
    meta=load(a/'voxels/index.json')
    info=load(a/'runtime/index.json')
    data=gzip.decompress((a/'runtime/geometry.gz').read_bytes())
    vb=np.frombuffer(data[:info['vertexBytes']],'<u2').reshape(-1,4)
    ib=np.frombuffer(data[info['vertexBytes']:],'<u4')
    return a,meta,info,vb,ib


@lru_cache(None)
def sole_data(key,pose,lod):
    a,meta,info,vb,ib=package(key)
    p=meta['poses'][pose]
    raw=gzip.decompress((a/'voxels'/p['file']).read_bytes())
    assert hashlib.sha256(raw).hexdigest()==p['sha256']
    v=np.frombuffer(raw,'u1').reshape(meta['shape'])
    origin,step=np.array(meta['originXYZ']),np.array(meta['stepXYZ'])
    z,x=np.nonzero(v[0])
    bottom=np.c_[x+.5,np.zeros_like(x),z+.5]*step+origin
    level=info['poses'][pose][lod]
    selected=vb[np.unique(ib[level['first']:level['first']+level['count']])]
    assert (selected[:,3]==pose).all()
    points=selected[:,:3]/info['quantization']*step+origin
    soles={}
    for i,n in enumerate(legs):
        def foot(xyz):
            return xyz[((xyz[:,0]<35)==(i<2))&((xyz[:,2]>0)==(i%2==0))]
        cells=foot(bottom)
        assert bool(len(cells))==p['feet'][n]['contact']
        if len(cells):
            pts=foot(points)
            assert np.min(pts[:,1])==0
            soles[n]=(cells,pts[pts[:,1]==0],p['feet'][n]['toe'][0]-385)
    return soles


def mask_path(key,f):
    return CACHE/key/f'{f+90:03d}-mask.png'


def frame_path(key,f):
    return CACHE/key/f'{f+90:03d}.png'


def inspect(row,key,last):
    f,d=row['frame'],row['draw']
    path=mask_path(key,f)
    assert sha(path)==row[key]['maskSHA256'] and sha(frame_path(key,f))==row[key]['pngSHA256']
    mask=np.asarray(Image.open(path))[:,:,0]!=0
    assert mask.sum()==row[key]['area']
    y,x=np.nonzero(mask)
    xy=np.c_[x+.5,y+.5]
    detail=dict(bbox=[int(a) for a in (min(x),min(y),max(x)+1,max(y)+1)],
                area=len(x),normalizedArea=len(x)/d['span']**2,feet={})
    # Measure a solid surface only. A far sprite uses depth reprojection,
    # so report silhouette and LOD there instead of claiming exact vertices.
    if d['card']>0:
        return detail
    soles=sole_data(key,d['pose'],d['level'])
    assert d['feet']==sum((n in soles)<<i for i,n in enumerate(legs))
    drift=d['fraction']*558/24
    for n,(cells,pts,toe) in soles.items():
        cx,_,cz=cells.mean(axis=0)
        center=world(d,cx+drift,0,cz)
        anchor=world(d,toe+drift,0,cz)
        ground=center.copy()
        ground[1]=GROUND
        surface=center.copy()
        surface[1]=ROAD
        assert in_road(center)
        screen=project(d,center)
        targets=np.array([project(d,world(d,u+drift,0,v)) for u,_,v in pts])
        # At an occlusion a nearby changed pixel may belong to a different
        # limb. This is a coverage check, not a per-pixel foot ID.
        distance=np.linalg.norm(xy-screen,axis=1)
        # Compare strip endpoints relative to the rig toe. Measuring in the
        # current basis cancels travel, steering and camera movement. The
        # compensated whole-foot metric below still includes actual turns.
        traces=[[float(z),float(xx.min()-toe),float(xx.max()-toe)]
                for z in np.unique(cells[:,2]) for xx in [cells[cells[:,2]==z,0]]]
        a=dict(count=len(cells),minimumVertexY=float(center[1]),bottomVertices=len(pts),
               stripsZMinMaxRelativeToToe=traces,
               world=center.tolist(),anchor=anchor.tolist(),pixel=screen.tolist(),
               terrainPixel=project(d,ground).tolist(),roadPixel=project(d,surface).tolist(),
               gapTerrainPx=float(np.linalg.norm(project(d,ground)-screen)),
               gapRoadPx=float(np.linalg.norm(project(d,surface)-screen)),
               vertexExtentPx=[targets.min(0).tolist(),targets.max(0).tolist()],
               nearestActorPx=float(distance.min()),coveredPixelsWithin3=int((distance<=3).sum()))
        if last and n in last['feet']:
            prev=last['feet'][n]
            old=prev['stripsZMinMaxRelativeToToe']
            assert len(old)==len(traces)
            shifts=[]
            for (z,x1,x2),(oz,u1,u2) in zip(traces,old):
                assert z==oz and abs((x2-x1)-(u2-u1))<1e-7
                def at(x):
                    return project(d,world(d,toe+drift+x,0,z))
                shifts.append([x1-u1,float(max(np.linalg.norm(at(x1)-at(u1)),
                                                np.linalg.norm(at(x2)-at(u2))))])
            a['stripDeltas']=shifts
            a['stripUnits']=round(max(abs(s[0]) for s in shifts),6)
            a['stripPx']=max(s[1] for s in shifts)
            # Reproject previous ground positions through the current VP to
            # remove camera motion, retaining the turn and real course travel.
            a['worldStep']=float(np.linalg.norm(center-prev['world']))
            a['compensatedPx']=float(np.linalg.norm(screen-project(d,prev['world'])))
            a['anchorPx']=float(np.linalg.norm(project(d,anchor)-project(d,prev['anchor'])))
            a['roundingPx']=float(np.linalg.norm((screen-project(d,prev['world']))-
                                      (project(d,anchor)-project(d,prev['anchor']))))
        detail['feet'][n]=a
    return detail


def summarize(data,key):
    main=data[90:]
    contacts=[(r['frame'],n,a) for r in main for n,a in r[key]['feet'].items()]
    def peak(k,subset=contacts):
        v,f,n=max((a[k],f,n) for f,n,a in subset if k in a)
        return dict(value=v,frame=f,foot=n)
    by_leg={}
    for n in legs:
        group=[c for c in contacts if c[1]==n]
        by_leg[n]={k:peak(k,group) for k in ('compensatedPx','roundingPx','anchorPx')}
    return dict(stances=len(contacts),footMaxima=by_leg,
                peaks={k:peak(k) for k in ('gapTerrainPx','gapRoadPx','nearestActorPx','compensatedPx',
                                           'anchorPx','roundingPx','worldStep','stripPx','stripUnits')},
                minimumCoverage=min(a['coveredPixelsWithin3'] for _,_,a in contacts))


def main():
    data=[]
    switches=[]
    wraps=[]
    for i,r in enumerate(rows):
        f,d=r['frame'],r['draw']
        assert f==i-90 and r['ik1']['hashes']==r['ik2']['hashes']
        assert r['pose']==d['pose']-1==d['step']%24
        assert all(not r[k]['gl'] and not r[k]['contextLost'] and not r[k]['atlasErrors'] for k in source)
        if i and rows[i-1]['draw']['lod']!=d['lod']:
            switches.append(f)
        if i and rows[i-1]['pose']==23 and r['pose']==0:
            wraps.append(f)
        z=dict(frame=f,game_ms=r['state']['elapsed_ms'],view=r['state']['view'],pose=r['pose'],lod=d['lod'])
        for key in source:
            assert r[key]['poseSHA256']==source[key]['sourcePoseSHA256'][d['pose']]
            z[key]=inspect(r,key,data[-1][key] if i else None)
        assert z['ik1']['feet'].keys()==z['ik2']['feet'].keys()
        data.append(z)
    assert len(data)==270 and len(wraps)>=2
    assert set(r['pose'] for r in data[90:])==set(range(24))
    for r in rig:
        for n in legs:
            a=r['chains'][n]
            assert np.allclose(a['ratios'],1,atol=1e-8,rtol=0)
            if n.endswith('H'):
                assert a['joints']==a['oldJoints']
    report=dict(roadTriangles=len(tri),downwardFaces=int((normal[:,1]<0).sum()),
                roadY=ROAD,terrainY=GROUND,baseY=rows[0]['draw']['base'][1],
                mainLOD=Counter(a['lod'] for a in data[90:]),approachLOD=Counter(a['lod'] for a in data[:90]),
                switchFrames=switches,wrapFrames=wraps,
                pendingFrames=[r['frame'] for r in rows if r['ik2']['atlasPending']],
                measuredFrames=180,summary={key:summarize(data,key) for key in source})
    assert report['summary']['ik2']['peaks']['stripUnits']['value']==2.25
    print(report)
    (E/'contact.json').write_text(json.dumps(dict(report=report,rows=data),indent=1)+'\n')


if __name__=='__main__':
    main()

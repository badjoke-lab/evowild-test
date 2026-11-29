"""Edit the saved v3 indexed cells; the existing rig supplies motion ONLY.

No mesh, GLB, newly reconstructed drawing or image generation is a shape input.
Every operation is a registered cell mask, a cell displacement, or indexed ink.
Run idle first, review, then run all to propagate the same edits to 24 poses.
"""
import argparse
import copy
import gzip
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts/s-pixel'))
import bake as motion

SOURCE = ROOT / 'public/s-pixel-lab/v3/assets/voxels'
DEST = ROOT / 'public/s-pixel-lab/v5/assets/voxels'
REF = ROOT / 'art/s-creature/references/00_s_type_modeling_image_v1.png'
SHA = '93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6'
meta = json.loads((SOURCE / 'index.json').read_text())
Y, Z, X = np.meshgrid(502-(np.arange(128)+.5)*3.625,
                     -90+(np.arange(60)+.5)*3,
                     -35+(np.arange(283)+.5)*3, indexing='ij')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def local(maps, name):
    m, d = maps[name]
    inv = np.linalg.inv(m)
    return inv[0,0]*(X-d[0])+inv[0,1]*(Y-d[1]), inv[1,0]*(X-d[0])+inv[1,1]*(Y-d[1])


def lobe(x, y, z, cx, cy, cz, rx, ry, rz, slope=0):
    """Cross-section edit: elliptical longitudinal profile, rounded lateral rim."""
    u=(x-cx)/rx
    v=(y-cy-slope*(x-cx))/ry
    w=(z-cz)/rz
    return u*u+v*v+np.abs(w)**2.6 < 1


def polygon(x,y,points):
    inside=np.zeros(x.shape,bool)
    for (a,b),(c,d) in zip(points,points[1:]+points[:1]):
        if b!=d: inside ^= ((y>b)!=(y>d)) & (x<(c-a)*(y-b)/(d-b)+a)
    return inside


def revise(old, frame):
    maps, _ = motion.rig(frame)
    out = old.copy()
    changes=[]
    def record(name, before):
        changes.append(dict(region=name, added=int(((before==0)&(out>0)).sum()),
                            removed=int(((before>0)&(out==0)).sum()),
                            repainted=int(((before>0)&(out>0)&(before!=out)).sum())))
    # Add connected rib sections, with three shallow structural ridges.
    before=out.copy(); x,y=local(maps,'barrel')
    chest=lobe(x,y,Z,326,268,0,79,51,37,-.10)
    belly=(y>294)&(x>342)
    chest &= ~belly
    ink=np.full(out.shape,8,np.uint8)
    ink[y>281]=7; ink[y>294]=4
    ink[(y<244)&(np.abs(Z)<26)]=9
    out[chest & (out==0)] = ink[chest & (out==0)]
    # Rib relief: joined to the barrel, scalloped ventral edge, no floating plates.
    for cx,cy,rx,ry,rz in [(350,256,27,29,39),(380,255,25,27,36),(408,250,23,23,31)]:
        mask=lobe(x,y,Z,cx,cy,0,rx,ry,rz,-.28)
        ink=np.full(out.shape,9,np.uint8)
        ink[(y-cy+.28*(x-cx))>8]=8
        ink[(y-cy+.28*(x-cx))>19]=7
        ink[(x-cx)<-rx*.60]=8
        ink[(y-cy+.28*(x-cx))<-13]=10
        ink[polygon(x,y,[(cx-21,cy+5),(cx+1,cy-15),(cx+19,cy-5),(cx+6,cy+10)])]=8
        out[mask]=ink[mask]
    record('thorax-and-rib-relief',before)
    # Scapular fans and the humeral root are physically continuous with the chest.
    before=out.copy()
    for side,sign in [('far',-1),('near',1)]:
        x,y=local(maps,side+'Shoulder')
        upper=lobe(x,y,Z,294,254,sign*25,32,37,22,-.62)
        lower=lobe(x,y,Z,281,283,sign*26,25,28,21,.32)
        root=lobe(x,y,Z,311,304,sign*25,22,19,17,.52)
        mask=upper|lower|root
        ink=np.full(out.shape,9,np.uint8)
        rel=(Z*sign-25)/23
        ink[rel<-.5]=8
        ink[(x<280)&(y<279)]=10
        ink[(y>299)&(x<302)]=7
        ink[(x>310)&(y<266)]=8
        ink[(x>314)&(y>293)]=9
        ink[polygon(x,y,[(277,262),(300,231),(313,238),(294,266),(287,285)])]=8
        ink[polygon(x,y,[(294,266),(310,249),(307,282),(296,301),(283,282)])]=7
        ink[polygon(x,y,[(259,263),(271,245),(289,228),(277,251),(267,270)])]=10
        ink[polygon(x,y,[(280,286),(296,299),(316,310),(305,314),(285,300)])]=8
        out[mask]=ink[mask]
    record('scapula-to-thorax',before)
    # Neck underside flows into sternum; preserve the small jaw and Cue Band.
    before=out.copy(); x,y=local(maps,'neck')
    throat=lobe(x,y,Z,249,287,0,48,21,23,.60)
    ink=np.full(out.shape,3,np.uint8); ink[(y-287-.60*(x-249))>10]=2
    out[throat & (out==0)]=ink[throat & (out==0)]
    record('throat-sternum',before)
    # Pelvis and proximal thigh volume, fitted through the existing hip transforms.
    before=out.copy(); x,y=local(maps,'rump')
    pelvis=lobe(x,y,Z,512,245,0,44,31,36,.12)
    out[pelvis & (out==0)]=8
    for side,sign in [('far',-1),('near',1)]:
        x,y=local(maps,side+'Hip')
        hip=lobe(x,y,Z,533,266,sign*23,37,45,22,.68)
        thigh=lobe(x,y,Z,553,304,sign*24,26,31,19,.72)
        mask=hip|thigh
        ink=np.full(out.shape,9,np.uint8)
        ink[(Z*sign-23)>12]=8
        ink[(y-266-.68*(x-533))>13]=7
        ink[(x>552)&(y>299)]=5
        ink[(x<523)&(y<263)]=10
        ink[polygon(x,y,[(510,237),(534,246),(548,271),(541,291),(530,267)])]=8
        ink[polygon(x,y,[(539,282),(550,266),(561,289),(572,313),(564,320),(548,302)])]=7
        out[mask]=ink[mask]
        # Add a dark femoral bridge; keep its distal taper and hock clear.
        x,y=local(maps,side+'H0')
        bridge=lobe(x,y,Z,549,299,sign*23,34,23,16,.98)
        out[bridge & (out==0)]=3
    record('pelvis-and-thigh',before)
    # Sample the saved cells through a small curved crest displacement.
    # This retains the painted blades and their two roots rather than substituting art.
    before=out.copy(); x,y=local(maps,'face')
    crest=(y<177)&(x>140)&(x<400)
    t=np.clip((x-140)/250,0,1)
    dy=-5*np.sin(np.pi*t)
    dz=np.sign(Z)*3*np.sin(np.pi*t)
    m,_=maps['face']
    coords=np.array([(502-(Y-m[1,1]*dy))/3.625-.5,
                     (Z-dz+90)/3-.5,(X-m[0,1]*dy+35)/3-.5])
    shifted=ndimage.map_coordinates(out,coords,order=0,mode='constant',cval=0)
    out[crest]=shifted[crest]
    record('paired-crest-curve',before)
    # Tail-only sweep: preserve root, fan the existing paired pennons laterally.
    before=out.copy(); x,y=local(maps,'tailStem')
    limit=np.interp(x,[552,600,650,700,760],[235,262,300,355,425])
    tail=(x>552)&(y<limit)
    t=np.clip((x-552)/200,0,1); bend=-7*np.sin(np.pi*t)
    scale=1+.22*np.sin(np.pi*t)
    m,_=maps['tailStem']
    coords=np.array([(502-(Y-m[1,1]*bend))/3.625-.5,
                     (Z/scale+90)/3-.5,(X-m[0,1]*bend+35)/3-.5])
    shifted=ndimage.map_coordinates(out,coords,order=0,mode='constant',cval=0)
    out[tail]=shifted[tail]
    record('tail-curve-and-fan',before)
    # Hind tracks lie outside fore tracks in front/back elevations. Move only
    # laterally, leaving the saved x/y support cells and stride timing unchanged.
    before=out.copy()
    lower=(Y>365)&(X>410)
    shift=np.sign(Z)*3*np.clip((Y-365)/80,0,1)
    coords=np.array([(502-Y)/3.625-.5,(Z-shift+90)/3-.5,(X+35)/3-.5])
    shifted=ndimage.map_coordinates(out,coords,order=0,mode='constant',cval=0)
    out[lower]=shifted[lower]
    record('hind-track-separation',before)
    return out,changes


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=['idle','all'])
    args=parser.parse_args()
    assert sha(REF.read_bytes())==SHA
    output=copy.deepcopy(meta)
    output.update(parentSource='v3/assets/voxels',parentIndexSHA256=sha((SOURCE/'index.json').read_bytes()),
                  revision='v5-cell-sculpt-1',shapeInput='saved v3 indexed cells; no GLB/mesh input')
    poses=meta['poses'][:1] if args.stage=='idle' else meta['poses']
    output['poses']=[]; report=[]
    DEST.mkdir(parents=True,exist_ok=True)
    for i,p in enumerate(poses):
        raw=gzip.decompress((SOURCE/p['file']).read_bytes()); assert sha(raw)==p['sha256']
        old=np.frombuffer(raw,np.uint8).reshape(meta['shape'])
        revised,ops=revise(old,i-1)
        new=revised.tobytes(); (DEST/p['file']).write_bytes(gzip.compress(new,mtime=0))
        entry={**p,'sha256':sha(new),'occupied':int(np.count_nonzero(revised)), 'parentSHA256':p['sha256']}
        output['poses'].append(entry)
        row=dict(pose=p['name'],oldOccupied=p['occupied'],newOccupied=entry['occupied'],
                 added=int(((old==0)&(revised>0)).sum()),removed=int(((old>0)&(revised==0)).sum()),
                 repainted=int(((old>0)&(revised>0)&(old!=revised)).sum()),operations=ops)
        report.append(row); print(p['name'],row['added'],row['removed'],flush=True)
    (DEST/'index.json').write_text(json.dumps(output,indent=2)+'\n')
    evidence=DEST.parents[1]/'evidence';evidence.mkdir(exist_ok=True)
    (evidence/'cell-diff.json').write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__': main()

"""Re-evaluate the original R2–R4 sections on R1 poses with rigid leg segments."""
import argparse
import copy
import gzip
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from scipy import ndimage
import motion
from motion import HERE, ROOT, BONES, PHASES
import generate as gait
import r2_sections as r2
import depth_sections as depth
from r2_sections import X, Y, Z

OUT = gait.LAB/'reference-v4-gait-ik'
E = OUT/'evidence'
ASSETS = OUT/'assets'
ORIGINAL = gait.OUT
R1 = gait.BASE
PARENT = gait.read(ORIGINAL/'assets/voxels/index.json')
SOURCES = gait.read(R1/'assets/voxels/index.json')
REST = gait.volume(R1/'assets/voxels/idle.u8.gz')
REST_LABELS = gait.volume(ORIGINAL/'evidence/idle-r1-labels.u8.gz')


def configure():
    # Only modules loaded by this offline process see the alternative rig.
    # Keep the old files and the static rest matrices untouched.
    section_local, depth_local = r2.local, depth.local
    def sections(name):
        if name.endswith('Hip'):
            return motion.hip_local(r2.MAPS, name, X, Y)
        return section_local(name)
    def lofts(maps, name):
        if name.endswith('Hip'):
            return motion.hip_local(maps, name, X[:,0,:], Y[:,0,:])
        return depth_local(maps, name)
    r2.rig = depth.rig = motion
    r2.local, depth.local = sections, lofts


def foot_template(name):
    family, sign = name[-1], 1 if name.startswith('near') else -1
    # The two rest soles are separated laterally. Sample each in its own rest
    # frame so the near/far materials and the original ankle seam survive.
    anchor = BONES[family][4]
    rest = motion.rig(-1)[0][name+'ankle']
    x, y = motion.transform(rest, anchor)
    z = sign*(18 if family=='F' else 40)
    mask = (REST_LABELS==1)&(Y>=448)&(abs(X-x)<42)&(abs(Z-z)<19)
    return np.where(mask,REST,0), rest


TEMPLATES = {n:foot_template(n) for n in PHASES}


def foot_cells(name, maps):
    template, (rest, offset) = TEMPLATES[name]
    rot, pos = maps[name+'ankle']
    m = rest @ rot.T
    shift = offset - m @ pos
    # Z is invariant. Only evaluate rows around the transformed ankle.
    x,y = motion.transform(maps[name+'ankle'],BONES[name[-1]][4])
    iy = np.where(abs(Y[:,0,0]-y)<84)[0]
    ix = np.where(abs(X[0,0]-x)<84)[0]
    xx, yy = np.meshgrid(X[0,0,ix],Y[iy,0,0])
    u = np.rint((m[0,0]*xx+m[0,1]*yy+shift[0]+35)/3-.5).astype(int)
    v = np.rint((502-m[1,0]*xx-m[1,1]*yy-shift[1])/3.625-.5).astype(int)
    foot = template[v.clip(0,127),:,u.clip(0,282)].transpose(0,2,1)
    foot *= ((v>=0)&(v<128)&(u>=0)&(u<283))[:,None,:]
    out = np.zeros_like(template)
    out[iy[0]:iy[-1]+1,:,ix[0]:ix[-1]+1] = foot
    return out


def shaft(out, labels, name, maps, protected):
    # Exact R1 shaft stations from reference-v1/sculpt.py. R2 owns the
    # proximal 36% and the two preceding bones. Leave no old distal ghost.
    fam = name[-1]
    a,b = BONES[fam][2:4]
    dx,dy = b-a
    m,d = maps[name+'2']
    u,v = X-d[0],Y-d[1]
    x = m[0,0]*u+m[1,0]*v-a[0]
    y = m[0,1]*u+m[1,1]*v-a[1]
    t = (x*dx+y*dy)/(dx*dx+dy*dy)
    across = (x*dy-y*dx)/np.hypot(dx,dy)
    sign = 1 if name.startswith('near') else -1
    radii = [9,6,4.1,4.8,8] if fam=='F' else [10,6.5,4.5,5,8]
    radius = np.interp(t,[0,.25,.6,.82,1],radii)
    center = sign*np.interp(t,[0,1],[20,18] if fam=='F' else [35,40])
    slope = across/radius
    lateral = (Z-center)/(.72*radius)
    mask = (t>=.30)&(t<=1.04)&(abs(slope)**2.1+abs(lateral)**2.25<=1)&~protected
    out[mask] = 3
    out[mask&(slope>.4)] = 2
    out[mask&(slope<-.4)] = 4
    out[mask&(slope<-.2)&(lateral*sign>.58)] = 5
    labels[mask] = 4 if fam=='F' else 5


def pose(frame):
    p = SOURCES['poses'][frame+1]
    old = PARENT['poses'][frame+1]
    base = gait.volume(R1/'assets/voxels'/p['file'])
    before = gait.volume(ORIGINAL/'assets/voxels'/p['file'])
    assert gait.sha(base.tobytes())==p['sha256'] and gait.sha(before.tobytes())==old['sha256']
    labels = gait.volume(ORIGINAL/'evidence'/(p['name']+'-r1-labels.u8.gz')).copy()
    maps, feet = motion.rig(frame)
    candidate = base.copy()
    # The R1 face and feet share label 1. Only the feet lie below y=300.
    remove = np.isin(labels,[4,5,6])|((labels==1)&(Y>300))
    candidate[remove] = labels[remove] = 0
    protected = labels>0
    for name in PHASES:
        shaft(candidate,labels,name,maps,protected)
    for name in PHASES:
        foot = foot_cells(name,maps)
        mask = foot!=0
        candidate[mask] = foot[mask]
        labels[mask] = 1
    v2,_,keep,ops2 = r2.revise(candidate,labels,frame)
    v3,regions,_,ops3 = depth.revise(v2,keep,gait.SPECS[3],frame,3)
    out,_,_,ops4 = depth.revise(v3,keep|np.isin(regions,[3,7]),gait.SPECS[4],frame,4)
    assert np.array_equal(out[keep],candidate[keep])
    raw = out.tobytes()
    (ASSETS/'voxels'/p['file']).write_bytes(gzip.compress(raw,mtime=0))
    meta = {**p,'parentSHA256':p['sha256'],'previousGaitSHA256':old['sha256'],
            'sha256':gait.sha(raw),'feet':feet,'occupied':int((out>0).sum())}
    stats = {'frame':frame,'components':gait.connectivity(out),'versusPreviousGait':r2.difference(before,out),
             'replay':{'R2':ops2,'R3':ops3,'R4':ops4}}
    print(p['name'],stats['components'],flush=True)
    return meta, stats


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--jobs',type=int,default=2)
    args.add_argument('--probe',type=int,nargs='+',help='Only produce the named poses, without updating the index')
    opt = args.parse_args()
    assert gait.sha(gait.REF.read_bytes())==gait.EXPECTED
    (ASSETS/'voxels').mkdir(parents=True,exist_ok=True)
    E.mkdir(exist_ok=True)
    with ProcessPoolExecutor(opt.jobs,initializer=configure) as pool:
        rows = list(pool.map(pose,opt.probe or range(24)))
    if opt.probe:
        return
    meta = copy.deepcopy(PARENT)
    idle = (gait.STATIC/'assets/voxels/idle.u8.gz').read_bytes()
    assert gait.sha(gzip.decompress(idle))==PARENT['staticR4SHA256']
    (ASSETS/'voxels/idle.u8.gz').write_bytes(idle)
    meta['poses'] = [PARENT['poses'][0]] + [r[0] for r in rows]
    meta.update(revision='reference-v4-gait-ik',shapeInput='R1 posed cells, rigid legs, R2/R3/R4 section replay',
                previousGaitIndexSHA256=gait.sha((ORIGINAL/'assets/voxels/index.json').read_bytes()))
    for file in [HERE/'build.py',HERE/'motion.py']:
        meta['recipeSHA256'][str(file.relative_to(ROOT))]=gait.sha(file.read_bytes())
    (ASSETS/'voxels/index.json').write_text(json.dumps(meta,indent=2)+'\n')
    (E/'cell-diff.json').write_text(json.dumps([r[1] for r in rows],indent=2)+'\n')


if __name__=='__main__':
    main()

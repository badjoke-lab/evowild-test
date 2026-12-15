"""Offline IK2-only LOD experiment. The voxel/paint packages are read-only."""
import gzip
import json
import hashlib
import subprocess
import importlib.util
from pathlib import Path
import numpy as np
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

HERE = Path(__file__).resolve().parent
LAB = HERE.parents[2]/'public/s-pixel-lab'
OUT = LAB/HERE.name
E = OUT/'evidence'
SRC = LAB/'reference-v4-gait-ik2/assets'
RUNTIME = SRC/'runtime'
VOX = SRC/'voxels'
REDUCE = HERE.parent/'v4/reduce.mjs'
RIG = json.loads((SRC.parent/'evidence/validation.json').read_text())['poses']
META = json.loads((VOX/'index.json').read_text())
STEP = np.array(META['stepXYZ'],np.float32)
ORIGIN = np.array(META['originXYZ'])
LEGS = ('nearF','farF','nearH','farH')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(folder):
    index = json.loads((folder/'index.json').read_text())
    raw = gzip.decompress((folder/'geometry.gz').read_bytes())
    vb = np.frombuffer(raw[:index['vertexBytes']],'<u2').reshape(-1,4)
    ib = np.frombuffer(raw[index['vertexBytes']:],'<u4')
    assert ib.nbytes == index['indexBytes']
    assert index['sourceIndexSHA256'] == digest((VOX/'index.json').read_bytes())
    assert index['sourcePoseSHA256'] == [p['sha256'] for p in META['poses']]
    assert index['quantization']==64
    return index,vb,ib


def part(data,pose,level):
    index,vb,ib = data
    s = index['poses'][pose][level]
    used,faces = np.unique(ib[s['first']:s['first']+s['count']],return_inverse=True)
    assert (vb[used,3]==pose).all()
    return vb[used,:3],faces.reshape(-1,3)


def original():
    spec = importlib.util.spec_from_file_location('legacy',HERE.parent/'v4.1/surface.py')
    legacy = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(legacy)
    return legacy


def shell(legacy,pose):
    # Match v4.1 up to the reducer input. Keep the original smoothing mask
    # independent of the new constraints. Validate against the published bytes.
    p = META['poses'][pose]
    raw = gzip.decompress((VOX/p['file']).read_bytes())
    assert digest(raw)==p['sha256']
    volume = np.frombuffer(raw,'u1').reshape(META['shape'])
    solid = ndimage.binary_fill_holes(volume!=0)
    xyz,indices = legacy.exterior(solid)
    locks = legacy.endpoint_locks(solid,xyz)
    y = xyz[:,1]
    span = y.max()-y.min()
    for selected,pitch in [(y>y.max()-.24*span,8),(y<y.min()+.13*span,13)]:
        ids = np.flatnonzero(selected)
        for sign in (-1,1):
            order = np.argsort(sign*xyz[ids,2],kind='stable')
            _,first = np.unique(xyz[ids[order]]//pitch,axis=0,return_index=True)
            locks[ids[order[first]]] = 1
    t = indices.reshape(-1,3)
    edges = np.unique(np.sort(np.concatenate((t[:,[0,1]],t[:,[1,2]],t[:,[2,0]])),axis=1),axis=0)
    edges = edges[(np.abs(xyz[edges[:,0]]-xyz[edges[:,1]]).sum(axis=1)==1)]
    start,end = np.concatenate((edges,edges[:,::-1])).T
    degree = np.maximum(1,np.bincount(start,minlength=len(xyz)))[:,None]
    smooth = xyz.astype(float)
    for weight in [0.48,-0.5]*8:
        total = np.column_stack([np.bincount(start,weights=smooth[end,k],minlength=len(xyz)) for k in range(3)])
        smooth += weight*(total/degree-smooth)
    blend = np.clip((y.max()-.22*span-y)/(.13*span),0,1)
    blend[locks!=0] = 0
    world = ((xyz+(smooth-xyz)*blend[:,None])*STEP).astype('<f4')
    return xyz,world,indices,locks


def reduce(shell,locks,targets):
    xyz,world,indices,_ = shell
    raw = subprocess.run(['node',str(REDUCE),str(len(xyz)),str(len(indices)),*map(str,targets.values())],
        input=world.tobytes()+indices.tobytes()+locks.tobytes(),stdout=subprocess.PIPE,check=True).stdout
    data = np.frombuffer(raw,'<u4')
    pos = 0
    for level in targets:
        count = int(data[pos])
        pos += 1
        worldFit = data[pos:pos+xyz.size].view('<f4').reshape(-1,3)
        pos += xyz.size
        used,local = np.unique(data[pos:pos+count],return_inverse=True)
        pos += count
        scaled = np.rint(np.clip(worldFit[used]/STEP,xyz.min(0),xyz.max(0))*64)
        assert scaled.min()>=0 and scaled.max()<=65535
        yield level,scaled.astype('<u2'),local.reshape(-1,3),used,worldFit[used]+ORIGIN
    assert pos==len(data)


def chain(pose,leg):
    return np.array(RIG[pose-1]['chains'][leg]['joints'])*[1,-1]+[-385,502]


def toe_distances(raw,t,pose):
    # Connectivity by shared edges after cancelling coincident, oppositely
    # wound pairs. A single index or a double-sided flat fin is not a tube.
    v = raw/64*STEP+ORIGIN
    orientation = np.sign(np.prod(t-np.roll(t,1,1),axis=1))
    faces,groups = np.unique(np.sort(t,axis=1),axis=0,return_inverse=True)
    kept = faces[np.bincount(groups,weights=orientation)!=0]
    a,b,c = v[kept].transpose(1,0,2)
    kept = kept[np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-7]
    edges = np.sort(np.stack([kept,np.roll(kept,1,1)],axis=2).reshape(-1,2),axis=1)
    _,ids = np.unique(edges,axis=0,return_inverse=True)
    incidence = coo_matrix((np.ones(len(ids)),(np.repeat(np.arange(len(kept)),3),ids))).tocsr()
    _,labels = connected_components(incidence@incidence.T,directed=False)
    body = v[np.unique(kept[labels==np.bincount(labels).argmax()])]
    assert body[:,1].max()>300
    result = {}
    for n in LEGS:
        toe = np.array(META['poses'][pose]['feet'][n]['toe'])*[1,-1]+[-385,502]
        side = body[((body[:,2]>0)==n.startswith('near'))&((body[:,0]<35)==n.endswith('F'))]
        result[n] = round(float(np.linalg.norm(side[:,:2]-toe,axis=1).min()),3) if len(side) else None
    return result


def protect(shell,pose,refine=()):
    # A pair of opposite triangles can still share an index path while
    # covering no area. Preserve four corners *across* each thin shank.
    xyz,world,_,old = shell
    locks = old.copy()
    pt = world+ORIGIN
    samples = {}
    for name in LEGS:
        _,knee,hock,ankle = chain(pose,name)
        layers = []
        # If a first pass still fails the foot-to-body edge walk, bisect
        # the long unsupported intervals on that limb only.
        for u in ((.10,.23,.36,.49,.62,.74,.86) if name in refine else (.10,.36,.62,.86)):
            center = hock+u*(ankle-hock)
            layer = round(center[1]/STEP[1])
            ids = np.flatnonzero((xyz[:,1]==layer)&(abs(pt[:,0]-center[0])<18)&
                    ((pt[:,2]>0)==name.startswith('near')))
            assert len(ids)>=4,(pose,name,center)
            xz = pt[ids][:,[0,2]]
            # Diagonal supports on the smoothed exterior, never invented points.
            ring = ids[np.argmax(xz@np.array([[1,1,-1,-1],[1,-1,-1,1]]),axis=0)]
            assert len(set(ring))>=3
            locks[ring] = 1
            layers.append(dict(gridY=layer,ids=ring.tolist()))
        samples[name] = layers
    return locks,samples


def validate(old,legacy,pose,s):
    for level,v,f,_,_ in reduce(s,s[3],legacy.levels):
        ov,of = part(old,pose,level)
        assert np.array_equal(v,ov) and np.array_equal(f,of),(pose,level,len(v),len(ov))


def build():
    legacy = original()
    old = read(RUNTIME)
    index = old[0].copy()
    index['poses'] = []
    vertex,faces,records = [],[],[]
    nv = ni = 0
    for pose in range(len(META['poses'])):
        data = {l:part(old,pose,l) for l in legacy.levels}
        if pose:
            s = shell(legacy,pose)
            validate(old,legacy,pose,s)
            refine = set()
            for attempt in range(2):
                locks,samples = protect(s,pose,refine)
                extra = int(locks.sum()-s[3].sum())
                # A closed triangular shell has about two faces per added
                # vertex. Offset only the newly locked points, not a global %.
                targets = {l:legacy.levels[l]+2*extra for l in ('race','mid')}
                results = list(reduce(s,locks,targets))
                failed = {n for _,v,f,_,_ in results for n,d in toe_distances(v,f,pose).items()
                          if d is None or d>18}
                if not failed:
                    break
                refine.update(failed)
            assert not failed,(pose,failed)
            for level,v,f,used,_ in results:
                data[level] = v,f
                # Meshoptimizer can discard all incident faces of a locked
                # point. Record referenced supports, not only requested locks.
                live = set(used)
                supports = {n:[dict(**r,referenced=[i for i in r['ids'] if i in live])
                               for r in seq] for n,seq in samples.items()}
                assert all(len(set(r['referenced']))>=3 for seq in supports.values() for r in seq)
                records.append(dict(pose=pose-1,level=level,extra=extra,targets=targets,supports=supports,
                                    refined=sorted(refine),vertices=len(v),triangles=len(f)))
        levels = {}
        for l,(v,t) in data.items():
            levels[l] = dict(first=ni,count=t.size)
            vertex.append(np.column_stack((v,np.full(len(v),pose,'<u2'))))
            faces.append((t+nv).astype('<u4'))
            nv += len(v)
            ni += t.size
        index['poses'].append(levels)
        print(pose,flush=True)
    vb = np.concatenate(vertex).tobytes()
    ib = np.concatenate(faces).tobytes()
    index.update(vertexBytes=len(vb),indexBytes=len(ib))
    dst = OUT/'runtime'
    dst.mkdir(exist_ok=True,parents=True)
    E.mkdir(exist_ok=True)
    (dst/'geometry.gz').write_bytes(gzip.compress(vb+ib,compresslevel=6,mtime=0))
    (dst/'index.json').write_text(json.dumps(index,separators=(',',':'))+'\n')
    (E/'locks.json').write_text(json.dumps(records,separators=(',',':'))+'\n')


if __name__=='__main__':
    build()

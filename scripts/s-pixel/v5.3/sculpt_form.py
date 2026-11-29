"""Anatomically directed displacement of indexed S voxels (NOT a 3D mesh).

Create two genuine 128-layer form-edit candidates, keeping:
- the canonical SHA-locked design, voxel palette and pixel drawing pipeline
- untouched head/crest, tail, distal limbs and floor contact cells
- the original version as a separate immutable input.

This is an idle-only visual candidate, never automatic product promotion.
"""
from pathlib import Path
import hashlib, gzip, json
import numpy as np
from scipy import ndimage as ndi

ROOT=Path(__file__).resolve().parents[3]
LAB=ROOT/"public/s-pixel-lab"
SRC=LAB/"v5.1/assets/voxels"
OUT=LAB/"v5.3"
ART=ROOT/"art/s-creature/references/00_s_type_modeling_image_v1.png"
ART_SHA="93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6"
def sha(b):return hashlib.sha256(b).hexdigest()
meta=json.loads((SRC/"index.json").read_text())
pose=meta["poses"][0]
def get():
    raw=gzip.decompress((SRC/pose["file"]).read_bytes())
    assert sha(raw)==pose["sha256"]
    return np.frombuffer(raw,np.uint8).reshape(meta["shape"])

# Exact canonical authoring coordinate system, voxel [y,z,x].
iy=np.arange(128,dtype=np.float32)[:,None,None]
iz=np.arange(60,dtype=np.float32)[None,:,None]
ix=np.arange(283,dtype=np.float32)[None,None,:]
Y=502-(iy+.5)*3.625
X=-35+(ix+.5)*3
Z=-90+(iz+.5)*3
S=np.broadcast_shapes(Y.shape,X.shape,Z.shape)
assert S==(128,60,283)

def peak(x,y,z,cx,cy,cz,rx,ry,rz):
    return np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2+((np.abs(z)-cz)/rz)**2))

def sculpt(src,variant):
    if variant=="C":
        height=-11.0
        belly=7.0
        thigh=-7.5
    else:
        height=-17.0
        belly=10.0
        thigh=-10.5

    # Shape, not paint: a forward rising scapular ridge, a shallow ventral
    # thoracic connection, and an inward-tapered proximal hind leg.
    scap=peak(X,Y,Z,304,261,29,42,34,24)
    rib=peak(X,Y,Z,380,288,24,71,25,21)
    hip=peak(X,Y,Z,536,298,31,36,37,20)
    dy=height*scap+belly*rib
    dz=np.sign(Z)*thigh*hip

    # Guard narrow parts and keep deformation zero at segment boundaries.
    shoulder=(X>260)&(X<357)&(Y>230)&(Y<315)&(np.abs(Z)>12)
    chest=(X>332)&(X<446)&(Y>249)&(Y<322)&(np.abs(Z)>14)
    haunch=(X>490)&(X<572)&(Y>254)&(Y<335)&(np.abs(Z)>13)
    editable=np.broadcast_to(shoulder|chest|haunch,S).copy()
    # Do not deform any cell lower than drawing Y=350 (distal limbs/feet).
    editable &= np.broadcast_to((Y<350)&(Y>215),S)

    # Sampling at inverse displaced coordinates preserves the exact original
    # 17-color indexed form. No polygon shader or hand-invented RGB texture.
    src_y=np.broadcast_to(iy+dy/3.625,S)
    src_z=np.broadcast_to(iz-dz/3.0,S)
    src_x=np.broadcast_to(ix,S)
    warped=ndi.map_coordinates(src,[src_y,src_z,src_x],
                                 order=0,mode="constant",cval=0)
    result=src.copy()
    result[editable]=warped[editable]
    assert np.array_equal(result[~editable],src[~editable])
    assert np.array_equal(result[(Y[:,0,0]>350),:,:],src[(Y[:,0,0]>350),:,:])
    assert np.array_equal(result[(Y[:,0,0]<215),:,:],src[(Y[:,0,0]<215),:,:])
    added=int(((src==0)&(result!=0)).sum())
    removed=int(((src!=0)&(result==0)).sum())
    recolored=int(((src!=0)&(result!=0)&(src!=result)).sum())
    if added+removed < 300:
        raise ValueError("Anatomy deformation is too weak to justify a version")
    return result,dict(variant=variant,added=added,removed=removed,
                       recolored=recolored,sourceOccupied=int((src!=0).sum()),
                       candidateOccupied=int((result!=0).sum()),
                       untouchedFarAppendages=True,voxelShape=meta["shape"])

def main():
    assert sha(ART.read_bytes())==ART_SHA
    src=get()
    results=[]
    for variant in ("C","D"):
        candidate,info=sculpt(src,variant)
        data=candidate.tobytes()
        folder=OUT/variant/"assets/voxels"
        folder.mkdir(parents=True,exist_ok=True)
        (folder/"idle.u8.gz").write_bytes(gzip.compress(data,mtime=0))
        idx={**meta,"poses":[{**pose,"sha256":sha(data),
                                "occupied":int(np.count_nonzero(candidate))}],
             "revision":"v5.3-anatomical-reprofile-"+variant,
             "shapeInput":"v5.1 registered indexed voxels only",
             "parentIndexSHA256":sha((SRC/"index.json").read_bytes())}
        (folder/"index.json").write_text(json.dumps(idx,indent=2)+"\n")
        results.append(info)
        print(info,flush=True)
    evidence=OUT/"evidence";evidence.mkdir(parents=True,exist_ok=True)
    (evidence/"form-diff.json").write_text(json.dumps(results,indent=2)+"\n")

if __name__=="__main__":main()

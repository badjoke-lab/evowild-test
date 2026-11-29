"""v5.3 experimental *original indexed-voxel* anatomy cleanup.

From saved v5.1 idle pose, produce TWO non-adopted candidates (A and B).
No GLB, Blender mesh, or alternative rendering system. This is a controlled
128-layer sculpt experiment on shoulder, rib and proximal pelvic anatomy.
Do not process 24 poses until comparison against the locked original art.
"""
import gzip, hashlib, json
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi

ROOT=Path(__file__).resolve().parents[3]
LAB=ROOT/"public/s-pixel-lab"
SOURCE=LAB/"v5.1/assets/voxels"
DEST=LAB/"v5.3"
REF=ROOT/"art/s-creature/references/00_s_type_modeling_image_v1.png"
REF_SHA="93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6"
index=json.loads((SOURCE/"index.json").read_text())
xs=(-35+(np.arange(283,dtype=np.float32)+.5)*3)[None,None,:]
ys=(502-(np.arange(128,dtype=np.float32)+.5)*3.625)[:,None,None]
zs=(-90+(np.arange(60,dtype=np.float32)+.5)*3)[None,:,None]

def sha(data):return hashlib.sha256(data).hexdigest()

# Full contour masking is NOT allowed: keep head, crest, narrow tail vanes,
# distal limbs, hooves and the dark sternum intact.
SCAPULA=((xs>269)&(xs<349)&(ys>233)&(ys<316)&(np.abs(zs)>11))
RIBS=((xs>326)&(xs<445)&(ys>229)&(ys<303)&(np.abs(zs)>15))
PELVIS=((xs>481)&(xs<570)&(ys>250)&(ys<327)&(np.abs(zs)>11))
ALLOWED=np.broadcast_to(SCAPULA|RIBS|PELVIS,index["shape"])
# Edits begin and end within the canonical anatomical volumes, not at a
# sharp rectangular region boundary where a voxel step would be obvious.
INNER=((xs>280)&(xs<339)&(ys>245)&(ys<305)&(np.abs(zs)>16))|\
      ((xs>338)&(xs<433)&(ys>241)&(ys<294)&(np.abs(zs)>19))|\
      ((xs>490)&(xs<558)&(ys>262)&(ys<314)&(np.abs(zs)>15))
INNER=np.broadcast_to(INNER,index["shape"])

def sculpt(src,variant):
    assert src.shape==(128,60,283)
    solid=src!=0
    if variant=="A":
        sigma=(1.00,1.10,1.20)
        threshold=0.50
    else:
        sigma=(1.55,1.70,1.70)
        threshold=0.48
    smooth=ndi.gaussian_filter(solid.astype(np.float32),sigma=sigma,mode="constant")
    candidate=smooth>=threshold
    # Only confidently interior anatomical skin is moved by one or a few cells;
    # the rest of the exact 128-layer model remains unchanged.
    add=INNER & ~solid & candidate
    drop=INNER & solid & ~candidate
    dst=src.copy()
    dst[drop]=0
    if np.any(add):
        # New voxels inherit an actual neighboring indexed color.
        _, nearest = ndi.distance_transform_edt(~solid,return_indices=True)
        nearestInk=src[tuple(nearest)]
        dst[add]=nearestInk[add]
    # Version B also removes isolated tiny pale facets while avoiding dark seams.
    repaint=np.zeros(src.shape,bool)
    if variant=="B":
        skin=(dst!=0)&~ndi.binary_erosion(dst!=0)
        white=np.isin(dst,[7,8,9,10])
        # Majority must be a pale shade; never replace a dark seam or crest.
        votes=np.stack([ndi.convolve((dst==c).astype(np.uint8),
                   np.ones((3,3,3),np.uint8),mode="constant") for c in [7,8,9,10]],axis=0)
        winner=votes.argmax(axis=0)
        winningVotes=votes.max(axis=0)
        own=np.zeros(dst.shape,np.uint8)
        for i,c in enumerate([7,8,9,10]):
            own[dst==c]=votes[i][dst==c]
        replace=np.array([7,8,9,10],dtype=np.uint8)[winner]
        repaint=INNER & skin & white & (winningVotes>=10)&(own<=3)&(replace!=dst)
        dst[repaint]=replace[repaint]
    edited=(dst!=src)
    assert not np.any(edited&~ALLOWED)
    # Contact area and slender appendages remain byte-for-byte identical.
    assert np.array_equal(dst[ys[:,0,0]>350, :, :],src[ys[:,0,0]>350, :, :])
    assert np.array_equal(dst[ys[:,0,0]<215, :, :],src[ys[:,0,0]<215, :, :])
    occupancy=int(np.count_nonzero(dst!=src))
    return dst,{"variant":variant,"added":int(add.sum()),"removed":int(drop.sum()),
                "recolored":int(repaint.sum()),"changedCells":occupancy,
                "occupied":int(np.count_nonzero(dst)),
                "shape":[128,60,283],"pixelRendererUnchanged":True}

def main():
    assert sha(REF.read_bytes())==REF_SHA
    entry=index["poses"][0]
    raw=gzip.decompress((SOURCE/entry["file"]).read_bytes())
    assert sha(raw)==entry["sha256"]
    src=np.frombuffer(raw,np.uint8).reshape(index["shape"])
    records=[]
    for variant in ("A","B"):
        dst,stats=sculpt(src,variant)
        out=DEST/variant/"assets"/"voxels";out.mkdir(parents=True,exist_ok=True)
        b=dst.tobytes()
        (out/"idle.u8.gz").write_bytes(gzip.compress(b,mtime=0))
        idx={**index,"revision":"v5.3-geometry-review-"+variant,
             "parentIndexSHA256":sha((SOURCE/"index.json").read_bytes()),
             "shapeInput":"v5.1 128-layer indexed cells; no GLB",
             "poses":[{**entry,"sha256":sha(b),"occupied":int(np.count_nonzero(dst))}]}
        (out/"index.json").write_text(json.dumps(idx,indent=2)+"\n")
        records.append(stats)
        print(stats,flush=True)
    evidence=DEST/"evidence";evidence.mkdir(parents=True,exist_ok=True)
    (evidence/"cell-diff.json").write_text(json.dumps(records,indent=2)+"\n")

if __name__=="__main__": main()

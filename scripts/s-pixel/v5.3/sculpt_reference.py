"""Canonical-outline constrained *voxel* sculpt, idle gate only.

Measure the saved v5.1 side silhouette against the SHA-locked original PNG.
Trim ONLY the excess ventral torso between ribs and pelvis where the original
art places the belly edge higher. Preserve head, crest, legs, hip and tail.
This is a 128-layer indexed-cell edit; no GLB or conventional 3D renderer.
"""
from pathlib import Path
import gzip, hashlib, json
import numpy as np
from scipy import ndimage as ndi
from PIL import Image

ROOT=Path(__file__).resolve().parents[3]
LAB=ROOT/"public/s-pixel-lab"
SRC=LAB/"v5.1/assets/voxels"
ART=ROOT/"art/s-creature/references/00_s_type_modeling_image_v1.png"
OUT=LAB/"v5.3"
idx=json.loads((SRC/"index.json").read_text())
pose=idx["poses"][0]
def sha(s): return hashlib.sha256(s).hexdigest()

def masks(src):
    ref=np.asarray(Image.open(ART).convert("RGB"),dtype=np.float32)
    x0,x1=240,570; y0,y1=202,342
    yy=np.arange(y0,y1); xx=np.arange(x0,x1)
    rgb=ref[yy[:,None],xx[None,:],:]
    bg=np.median(ref[yy[:,None],np.arange(12,32)[None,:],:],axis=1)
    dist=np.linalg.norm(rgb-bg[:,None,:],axis=2)
    body=(dist>27)&(rgb.mean(axis=2)<246)
    body=ndi.binary_fill_holes(ndi.binary_closing(body,structure=np.ones((5,5))))
    labels,n=ndi.label(body)
    sizes=np.bincount(labels.ravel());sizes[0]=0
    assert n>0
    body=labels==sizes.argmax()
    old=src.any(axis=1)
    iY=np.clip(np.rint((502-yy)/3.625-.5).astype(int),0,127)
    iX=np.clip(np.rint((xx+35)/3-.5).astype(int),0,282)
    silhouette=old[iY[:,None],iX[None,:]]
    return body,silhouette

def sculpt(src,reference,old,version):
    y0,y1=202,342;x0,x1=240,570
    gridY=np.arange(y0,y1)
    bottomRef=np.max(np.where(reference,gridY[:,None],-999),axis=0)
    bottomOld=np.max(np.where(old,gridY[:,None],-999),axis=0)
    # Require both registered silhouettes at every shoulder-to-waist slice.
    assert (bottomRef[130:211]>265).all()
    assert (bottomOld[130:211]>265).all()
    excess=np.clip(bottomOld-bottomRef,0,22)
    excess=ndi.gaussian_filter1d(excess.astype(np.float32),sigma=3)
    # E moves 75% toward drawing; F makes the full local contour correction.
    strength=.75 if version=="E" else 1.0
    ix=np.arange(283,dtype=np.float32)[None,None,:]
    iy=np.arange(128,dtype=np.float32)[:,None,None]
    x=-35+(ix+.5)*3
    y=502-(iy+.5)*3.625
    rxi=np.clip(np.rint(x).astype(int)-x0,0,x1-x0-1)
    target=bottomOld[rxi]-strength*excess[rxi]
    # Feather at longitudinal edges so the cut cannot produce vertical walls.
    u=np.clip((x-367)/79,0,1)
    feather=np.sin(np.pi*u)**2
    target=bottomOld[rxi]-(bottomOld[rxi]-target)*feather
    region=(x>367)&(x<446)&(y>257)&(y<337)
    remove=(src!=0)&region&(y>target+1.0)
    # In an unchanged reference region we must never touch source cells.
    result=src.copy();result[remove]=0
    assert np.array_equal(result[(y[:,0,0]>350),:,:],src[(y[:,0,0]>350),:,:])
    assert np.array_equal(result[(y[:,0,0]<215),:,:],src[(y[:,0,0]<215),:,:])
    assert int(remove.sum())>100, "No meaningful outer torso sculpt"
    return result,{"version":version,"removedVoxelCells":int(remove.sum()),
                  "sourceOccupied":int(np.count_nonzero(src)),
                  "candidateOccupied":int(np.count_nonzero(result)),
                  "trim":"ventral torso x367:446; canonical registered reference",
                  "unchangedCrestTailDistalLegs":True}

def main():
    assert sha(ART.read_bytes())=="93befcfdbe8863abd3140ec6b92d9f06ca2dcbf70bb551334eb063831b9831f6"
    raw=gzip.decompress((SRC/pose["file"]).read_bytes())
    assert sha(raw)==pose["sha256"]
    src=np.frombuffer(raw,np.uint8).reshape(idx["shape"])
    reference,old=masks(src)
    rows=[]
    for version in ("E","F"):
        dst,stat=sculpt(src,reference,old,version)
        raw=dst.tobytes()
        folder=OUT/version/"assets/voxels";folder.mkdir(parents=True,exist_ok=True)
        (folder/"idle.u8.gz").write_bytes(gzip.compress(raw,mtime=0))
        manifest={**idx,"revision":"v5.3-original-outline-"+version,
            "shapeInput":"canonical PNG side mask and saved v5.1 128-layer voxels",
            "poses":[{**pose,"sha256":sha(raw),"occupied":int(np.count_nonzero(dst))}]}
        (folder/"index.json").write_text(json.dumps(manifest,indent=2)+"\n")
        # Strict measurement in the same registered side region.
        here=dst.any(axis=1)
        xx=np.arange(240,570);yy=np.arange(202,342)
        iY=np.clip(np.rint((502-yy)/3.625-.5).astype(int),0,127)
        iX=np.clip(np.rint((xx+35)/3-.5).astype(int),0,282)
        now=here[iY[:,None],iX[None,:]]
        overlap=(reference&now).sum()
        stat["referenceIoU"]=float(overlap/(reference|now).sum())
        stat["referenceOnlyPixels"]=int((reference&~now).sum())
        stat["voxelOnlyPixels"]=int((now&~reference).sum())
        rows.append(stat);print(stat,flush=True)
    evidence=OUT/"evidence";evidence.mkdir(parents=True,exist_ok=True)
    (evidence/"reference-sculpt-report.json").write_text(json.dumps(rows,indent=2)+"\n")

if __name__=="__main__":main()
